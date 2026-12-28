//! Define-XML shown through a stylesheet. The result is served from memory by its own protocol to
//! a window without any capability, with a policy which keeps it off the network but lets the
//! stylesheet's inline scripts run.

use std::{
    collections::{hash_map::RandomState, HashMap, HashSet},
    fs,
    hash::{BuildHasher, Hasher},
    path::{Component, Path, PathBuf},
    sync::{
        atomic::{AtomicUsize, Ordering},
        mpsc, Arc, Mutex,
    },
};

use tauri::{
    http, webview::NewWindowResponse, AppHandle, Manager, Url, WebviewUrl, WebviewWindow,
    WebviewWindowBuilder, Wry,
};
use tauri_plugin_dialog::{DialogExt, MessageDialogKind};
use tauri_plugin_fs::FsExt;

use crate::{documents, files, links};

pub const SCHEME: &str = "define-preview";

const CSP: &str = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; \
    img-src data:; font-src data:; frame-src 'none'; base-uri 'none'; form-action 'none'";

const LOADING: &str = "<!doctype html><meta charset=\"utf-8\"><title>Preparing the preview</title>\
    <style>body{font-family:sans-serif;display:flex;flex-direction:column;align-items:center;\
    margin-top:30vh;color:#555}i{width:40px;height:40px;border:5px solid #ddd;border-top-color:\
    #6699cc;border-radius:50%;animation:t 1s linear infinite}@keyframes t{to{transform:\
    rotate(360deg)}}</style><i></i><p>Preparing the preview&#8230;</p>";

/// Find bar and link handling, added to the preview page by the webview itself
fn page_script(token: &str) -> String {
    let find = include_str!("../../app/utils/find.js").replace("export function", "function");
    let page = include_str!("preview.js").replace("__TOKEN__", token);
    format!("(() => {{\n{find}\n{page}\n}})();")
}

#[derive(Clone, Default)]
struct Page {
    /// None while the transformation runs
    html: Option<Arc<Vec<u8>>>,
    encoding: String,
    /// The folder of the Define-XML, if it is known
    base: Option<PathBuf>,
    token: String,
    targets: Arc<HashSet<String>>,
}

#[derive(Default)]
pub struct Pages {
    pages: Mutex<HashMap<String, Page>>,
    loaded: Mutex<HashMap<String, mpsc::Sender<()>>>,
}

static COUNTER: AtomicUsize = AtomicUsize::new(0);

pub fn next_label(prefix: &str) -> String {
    format!("{prefix}-{}", COUNTER.fetch_add(1, Ordering::Relaxed))
}

fn token() -> String {
    (0..2)
        .map(|_| format!("{:016x}", RandomState::new().build_hasher().finish()))
        .collect()
}

pub fn url(path: &str) -> Url {
    Url::parse(&format!("{}{path}", links::PREVIEW_ORIGIN)).expect("static URL")
}

fn is_own(target: &Url) -> bool {
    let own = url("/");
    target.scheme() == own.scheme() && target.host_str() == own.host_str()
}

/// Answers the protocol: only the window a page was made for can read it
fn response(pages: &HashMap<String, Page>, label: &str, path: &str) -> http::Response<Vec<u8>> {
    let page = pages.get(label);
    let (status, encoding, body) = match (page, path) {
        (Some(_), "/") => (200, "utf-8", LOADING.as_bytes().to_vec()),
        (Some(page), "/view") => match &page.html {
            Some(html) => (200, page.encoding.as_str(), html.to_vec()),
            None => (404, "utf-8", Vec::new()),
        },
        (None, _) => (403, "utf-8", Vec::new()),
        _ => (404, "utf-8", Vec::new()),
    };
    http::Response::builder()
        .status(status)
        .header("Content-Type", format!("text/html; charset={encoding}"))
        .header("Content-Security-Policy", CSP)
        .header("X-Content-Type-Options", "nosniff")
        .body(body)
        .unwrap_or_default()
}

pub fn protocol(app: &AppHandle, label: &str, path: &str) -> http::Response<Vec<u8>> {
    let pages = app.state::<Pages>();
    let pages = pages.pages.lock().unwrap();
    response(&pages, label, path)
}

/// The target of a link which was clicked in a preview, if the request is genuine
fn clicked(target: &Url, token: &str, targets: &HashSet<String>) -> Option<String> {
    let encoded = target.path().strip_prefix("/open/")?.strip_prefix(token)?;
    let href = percent_encoding::percent_decode_str(encoded.strip_prefix('/')?)
        .decode_utf8()
        .ok()?
        .into_owned();
    (!token.is_empty() && targets.contains(&href)).then_some(href)
}

/// Whether a preview window may load an address. A clicked link is handled here instead.
pub fn navigation(app: &AppHandle, label: &str, target: &Url) -> bool {
    if !is_own(target) {
        return false;
    }
    if matches!(target.path(), "/" | "/view") {
        return true;
    }
    let page = app
        .state::<Pages>()
        .pages
        .lock()
        .unwrap()
        .get(label)
        .cloned();
    if let Some(page) = page {
        if let Some(href) = clicked(target, &page.token, &page.targets) {
            let (app, label) = (app.clone(), label.to_string());
            std::thread::spawn(move || follow(&app, &label, page.base.as_deref(), &href));
        }
    }
    false
}

/// A path without "." and "..", or None if it cannot be resolved
pub fn resolve(base: &Path, relative: &str) -> Option<PathBuf> {
    let mut result = base.to_path_buf();
    for component in Path::new(relative).components() {
        match component {
            Component::Normal(name) => result.push(name),
            Component::ParentDir => {
                if !result.pop() {
                    return None;
                }
            }
            Component::CurDir => {}
            Component::RootDir | Component::Prefix(_) => return None,
        }
    }
    Some(result)
}

/// The file and the place in it which a relative link stands for
fn linked_file(base: &Path, href: &str) -> Option<(PathBuf, String)> {
    if !links::is_relative(href) {
        return None;
    }
    let (path, fragment) = match href.split_once('#') {
        Some((path, fragment)) => (path, fragment),
        None => (href, ""),
    };
    let path = percent_encoding::percent_decode_str(path)
        .decode_utf8()
        .ok()?;
    Some((resolve(base, &path)?, fragment.to_string()))
}

pub fn message(app: &AppHandle, label: &str, title: &str, text: &str) {
    let mut dialog = app
        .dialog()
        .message(text)
        .title(title)
        .kind(MessageDialogKind::Info);
    if let Some(window) = app.get_webview_window(label) {
        dialog = dialog.parent(&window);
    }
    dialog.show(|_| {});
}

fn follow(app: &AppHandle, label: &str, base: Option<&Path>, href: &str) {
    if links::is_web(href) {
        if let Err(error) = tauri_plugin_opener::open_url(href, None::<&str>) {
            message(app, label, "Link not opened", &error.to_string());
        }
        return;
    }
    let Some(base) = base else {
        let text = "The folder of this file is not known, so linked documents cannot be opened.";
        return message(app, label, "Document not opened", text);
    };
    let Some((file, fragment)) = linked_file(base, href) else {
        let text = format!("Only web links and documents are opened: {href}");
        return message(app, label, "Document not opened", &text);
    };
    let mut result = documents::open(app, &file, &fragment);
    if result
        .as_ref()
        .is_err_and(|e| e.starts_with("forbidden path"))
    {
        let folder = app
            .dialog()
            .file()
            .set_title("Allow access to the folder of the Define-XML")
            .set_directory(base)
            .blocking_pick_folder()
            .and_then(|folder| folder.into_path().ok());
        match folder {
            Some(folder) if app.fs_scope().allow_directory(&folder, true).is_ok() => {
                result = documents::open(app, &file, &fragment);
            }
            _ => return,
        }
    }
    if let Err(error) = result {
        message(app, label, "Document not opened", &error);
    }
}

/// The href of the first xml-stylesheet instruction before the root element
pub fn stylesheet_reference(xml: &[u8]) -> Option<String> {
    let mut rest = std::str::from_utf8(&xml[..xml.len().min(1 << 16)])
        .unwrap_or_else(|e| std::str::from_utf8(&xml[..e.valid_up_to()]).unwrap_or_default())
        .trim_start_matches('\u{feff}');
    loop {
        rest = rest.trim_start();
        if let Some(comment) = rest.strip_prefix("<!--") {
            rest = comment.split_once("-->")?.1;
        } else {
            let (content, after) = rest.strip_prefix("<?")?.split_once("?>")?;
            if let Some(attributes) = content.strip_prefix("xml-stylesheet") {
                let value = attributes.split_once("href")?.1.trim_start();
                let value = value.strip_prefix('=')?.trim_start();
                let quote = value.chars().next().filter(|c| matches!(c, '"' | '\''))?;
                let href = value[1..].split_once(quote)?.0;
                return Some(href.replace("&amp;", "&")).filter(|h| !h.is_empty());
            }
            rest = after;
        }
    }
}

/// The stylesheet at a location relative to a folder, if it exists and access to it is granted
pub fn read_stylesheet(app: &AppHandle, folder: &Path, location: &str) -> Option<Vec<u8>> {
    if !links::is_relative(location) {
        return None;
    }
    let path = resolve(folder, &location.replace('\\', "/"))?;
    files::read(&app.fs_scope(), &path).ok()
}

struct Source {
    xml: Vec<u8>,
    stylesheet: Option<Vec<u8>>,
    base: Option<PathBuf>,
    /// Shown once the page is there
    notice: Option<&'static str>,
}

const NO_STYLESHEET: &str = "The stylesheet file referenced in the Define-XML file could not be \
    found or accessed. Using a standard stylesheet.";
const BAD_STYLESHEET: &str = "The stylesheet file referenced in the Define-XML file could not be \
    used. Using a standard stylesheet.";

/// Gives the same output as files::STYLESHEET in a fraction of the time
const FAST_STYLESHEET: &[u8] = include_bytes!("../stylesheets/define2-0.fast.xsl");

/// Applies the bundled stylesheet
fn transform_bundled(xml: &[u8]) -> Result<define_xslt::Output, define_xslt::Error> {
    match define_xslt::transform(xml, FAST_STYLESHEET) {
        Err(define_xslt::Error::MalformedXml(detail)) => {
            Err(define_xslt::Error::MalformedXml(detail))
        }
        Err(_) => define_xslt::transform(xml, files::STYLESHEET),
        output => output,
    }
}

/// Whether it is the bundled stylesheet, as copied beside a Define-XML (line ends may differ)
fn is_bundled(stylesheet: &[u8]) -> bool {
    let is_text = |byte: &&u8| **byte != b'\r';
    let bundled = files::STYLESHEET.iter().filter(is_text);
    stylesheet.iter().filter(is_text).eq(bundled)
}

/// Applies the referenced stylesheet, if there is a usable one, or the bundled one
pub fn transform(
    xml: &[u8],
    stylesheet: Option<&[u8]>,
) -> Result<(define_xslt::Output, bool), define_xslt::Error> {
    if let Some(stylesheet) = stylesheet {
        if is_bundled(stylesheet) {
            return transform_bundled(xml).map(|output| (output, false));
        }
        match define_xslt::transform(xml, stylesheet) {
            Ok(output) => return Ok((output, false)),
            Err(define_xslt::Error::MalformedXml(detail)) => {
                return Err(define_xslt::Error::MalformedXml(detail))
            }
            Err(_) => {}
        }
    }
    transform_bundled(xml).map(|output| (output, stylesheet.is_some()))
}

fn error_page(text: &str) -> Vec<u8> {
    let escaped = text
        .replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;");
    format!(
        "<!doctype html><meta charset=\"utf-8\"><title>Preview failed</title>\
         <body style=\"font-family:sans-serif;margin:3em\"><h2>The preview cannot be shown</h2>\
         <p style=\"white-space:pre-wrap\">{escaped}</p>"
    )
    .into_bytes()
}

/// A window without capabilities which can only show pages of the preview protocol
pub fn window<'a>(app: &'a AppHandle, label: &str) -> WebviewWindowBuilder<'a, Wry, AppHandle> {
    WebviewWindowBuilder::new(app, label, WebviewUrl::CustomProtocol(url("/")))
        .title("Preview")
        .inner_size(1100.0, 800.0)
        .disable_drag_drop_handler()
        .on_new_window(|_, _| NewWindowResponse::Deny)
}

pub fn register(app: &AppHandle, label: &str, html: Option<Vec<u8>>, encoding: &str) {
    let page = Page {
        targets: Arc::new(html.as_deref().map(links::targets).unwrap_or_default()),
        html: html.map(Arc::new),
        encoding: encoding.to_string(),
        ..Page::default()
    };
    let pages = app.state::<Pages>();
    pages.pages.lock().unwrap().insert(label.to_string(), page);
}

pub fn closed(app: &AppHandle, label: &str) {
    if let Some(pages) = app.try_state::<Pages>() {
        pages.pages.lock().unwrap().remove(label);
        pages.loaded.lock().unwrap().remove(label);
    }
}

/// Reports when the page at "/view" of a window has been loaded
pub fn notify_loaded(app: &AppHandle, label: &str) -> mpsc::Receiver<()> {
    let (tx, rx) = mpsc::channel();
    let pages = app.state::<Pages>();
    pages.loaded.lock().unwrap().insert(label.to_string(), tx);
    rx
}

pub fn page_loaded(window: &WebviewWindow, target: &Url) {
    if target.path() == "/view" {
        let pages = window.state::<Pages>();
        let waiting = pages.loaded.lock().unwrap().remove(window.label());
        if let Some(tx) = waiting {
            let _ = tx.send(());
        }
    }
}

/// Opens the window at once, with a progress indicator, and fills it when the page is ready
fn show(app: &AppHandle, source: Source) -> Result<(), String> {
    let label = next_label("preview");
    register(app, &label, None, "utf-8");
    let token = token();
    let created = window(app, &label)
        .maximized(true)
        .initialization_script(page_script(&token))
        .on_document_title_changed(|window, title| {
            let _ = window.set_title(&title);
        })
        .build();
    let window = created.map_err(|e| {
        closed(app, &label);
        e.to_string()
    })?;

    let result = transform(&source.xml, source.stylesheet.as_deref());
    let (html, encoding, notice, failure) = match result {
        Ok((output, fallback)) => {
            let notice = if fallback {
                Some(BAD_STYLESHEET)
            } else {
                source.notice
            };
            (output.data, output.encoding, notice, None)
        }
        Err(error) => {
            let text = error.to_string();
            (error_page(&text), "utf-8".to_string(), None, Some(text))
        }
    };
    {
        let pages = app.state::<Pages>();
        let mut pages = pages.pages.lock().unwrap();
        // The window may have been closed in the meantime
        let Some(page) = pages.get_mut(&label) else {
            return Ok(());
        };
        page.targets = Arc::new(links::targets(&html));
        page.html = Some(Arc::new(html));
        page.encoding = encoding;
        page.base = source.base;
        page.token = token;
    }
    window.navigate(url("/view")).map_err(|e| e.to_string())?;
    if let Some(notice) = notice {
        message(app, &label, "Stylesheet missing", notice);
    }
    failure.map_or(Ok(()), Err)
}

/// Preview of a file given to the application: its own stylesheet is used if it is accessible
pub fn show_file(app: &AppHandle, path: &Path) -> Result<(), String> {
    let xml = files::read(&app.fs_scope(), path)?;
    let base = path.parent().map(Path::to_path_buf);
    let stylesheet = stylesheet_reference(&xml)
        .and_then(|location| read_stylesheet(app, base.as_deref()?, &location));
    let notice = stylesheet.is_none().then_some(NO_STYLESHEET);
    show(
        app,
        Source {
            xml,
            stylesheet,
            base,
            notice,
        },
    )
}

/// Previews XML with the bundled stylesheet. base: the folder of the Define-XML, if it is known.
pub fn show_content(app: &AppHandle, xml: Vec<u8>, base: Option<PathBuf>) -> Result<(), String> {
    show(
        app,
        Source {
            xml,
            stylesheet: None,
            base,
            notice: None,
        },
    )
}

/// The XML is the raw request body; the optional "base" header holds the folder of the Define-XML.
/// The bundled stylesheet is used.
#[tauri::command]
pub async fn show_preview(app: AppHandle, request: tauri::ipc::Request<'_>) -> Result<(), String> {
    let xml = files::body(&request)?.into_owned();
    let base = files::header(&request, "base")
        .ok()
        .map(PathBuf::from)
        .filter(|p| p.is_absolute());
    tauri::async_runtime::spawn_blocking(move || show_content(&app, xml, base))
        .await
        .map_err(|e| e.to_string())?
}

/// Reads an XML file named on the command line. Only that file becomes accessible.
pub fn open_argument(app: &AppHandle, path: PathBuf) -> Result<(), String> {
    let path = std::path::absolute(&path).map_err(|e| e.to_string())?;
    if !fs::metadata(&path).is_ok_and(|m| m.is_file()) {
        return Err(format!("{}: the file does not exist", path.display()));
    }
    app.fs_scope()
        .allow_file(&path)
        .map_err(|e| e.to_string())?;
    let app = app.clone();
    std::thread::spawn(move || {
        if let Err(error) = show_file(&app, &path) {
            eprintln!("{error}");
        }
    });
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn serves_a_page_to_its_own_window_only() {
        let mut pages = HashMap::new();
        pages.insert("preview-1".to_string(), Page::default());
        let status = |pages: &HashMap<String, Page>, label, path| {
            response(pages, label, path).status().as_u16()
        };
        assert_eq!(status(&pages, "preview-1", "/"), 200);
        assert_eq!(status(&pages, "preview-1", "/view"), 404);
        pages.get_mut("preview-1").unwrap().html = Some(Arc::new(b"<p>".to_vec()));
        let answer = response(&pages, "preview-1", "/view");
        assert_eq!(answer.body().as_slice(), b"<p>");
        assert_eq!(answer.headers()["Content-Security-Policy"], CSP);
        for label in ["main", "preview-2"] {
            assert_eq!(status(&pages, label, "/view"), 403);
            assert_eq!(status(&pages, label, "/"), 403);
        }
        for path in ["/view/x", "/etc/passwd", "/../view2"] {
            assert_eq!(status(&pages, "preview-1", path), 404);
        }
    }

    #[test]
    fn follows_only_links_of_the_page_which_were_clicked() {
        let targets = HashSet::from(["docs/a b.pdf#page=2".to_string()]);
        let address = |token: &str, href: &str| {
            let href =
                percent_encoding::utf8_percent_encode(href, percent_encoding::NON_ALPHANUMERIC);
            url(&format!("/open/{token}/{href}"))
        };
        assert_eq!(
            clicked(&address("t1", "docs/a b.pdf#page=2"), "t1", &targets).as_deref(),
            Some("docs/a b.pdf#page=2")
        );
        assert!(clicked(&address("t2", "docs/a b.pdf#page=2"), "t1", &targets).is_none());
        assert!(clicked(&address("t1", "http://evil.example/"), "t1", &targets).is_none());
        assert!(clicked(&address("", "docs/a b.pdf#page=2"), "", &targets).is_none());
    }

    #[test]
    fn resolves_linked_files() {
        let base = Path::new("/study/define");
        assert_eq!(
            linked_file(base, "../docs/a%20b.pdf#page=3"),
            Some((PathBuf::from("/study/docs/a b.pdf"), "page=3".into()))
        );
        assert_eq!(
            linked_file(base, "./adsl.xpt"),
            Some((PathBuf::from("/study/define/adsl.xpt"), String::new()))
        );
        for href in ["/etc/passwd", "file:///etc/passwd", "%2Fetc%2Fpasswd", "#a"] {
            assert!(linked_file(base, href).is_none(), "{href}");
        }
        assert!(resolve(Path::new("/"), "../x").is_none());
    }

    #[test]
    fn reads_the_stylesheet_reference() {
        let reference = |xml: &str| stylesheet_reference(xml.as_bytes());
        assert_eq!(
            reference("\u{feff}<?xml version=\"1.0\"?>\n<!-- <?xml-stylesheet href=\"no\"?> -->\n<?xml-stylesheet type=\"text/xsl\" href='s/a.xsl'?><ODM/>").as_deref(),
            Some("s/a.xsl")
        );
        assert_eq!(reference("<ODM><?xml-stylesheet href=\"a\"?></ODM>"), None);
        assert_eq!(reference("<?xml version=\"1.0\"?><ODM/>"), None);
    }

    #[test]
    fn recognises_the_bundled_stylesheet() {
        let text = String::from_utf8(files::STYLESHEET.to_vec()).unwrap();
        let unix = text.replace("\r\n", "\n");
        assert!(is_bundled(text.as_bytes()));
        assert!(is_bundled(unix.as_bytes()));
        assert!(is_bundled(unix.replace('\n', "\r\n").as_bytes()));
        assert!(!is_bundled(&files::STYLESHEET[1..]));
        assert!(!is_bundled(unix.replace("Define", "define").as_bytes()));
    }
}
