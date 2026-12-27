//! Linked documents. PDF files are shown by the bundled PDF.js in a window without any capability;
//! its protocol serves the viewer and the one document of that window. Other documents are opened
//! by the system (files::open).

use std::{
    collections::HashMap,
    path::{Path, PathBuf},
    sync::Mutex,
};

use tauri::{
    http, webview::NewWindowResponse, AppHandle, Manager, Url, WebviewUrl, WebviewWindowBuilder,
};
use tauri_plugin_fs::FsExt;

use crate::{files, links, preview};

pub const SCHEME: &str = "define-doc";

const ORIGIN: &str = if cfg!(windows) {
    "http://define-doc.localhost"
} else {
    "define-doc://localhost"
};

const CSP: &str = "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; \
    style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data: blob:; \
    connect-src 'self' data: blob:; base-uri 'none'; form-action 'none'";

const VIEWER: &str = "/pdfjs/web/viewer.html";

/// Scripts in PDF files are not run
const SETTINGS: &str = "document.addEventListener('webviewerloaded', () => {
    window.PDFViewerApplicationOptions.set('enableScripting', false);
});";

#[derive(Default)]
pub struct Documents(Mutex<HashMap<String, PathBuf>>);

fn is_pdf(path: &Path) -> bool {
    path.extension()
        .is_some_and(|e| e.eq_ignore_ascii_case("pdf"))
}

fn viewer_url(fragment: &str) -> Result<Url, String> {
    let mut url = Url::parse(&format!("{ORIGIN}{VIEWER}")).map_err(|e| e.to_string())?;
    url.set_query(Some("file=%2Fdocument.pdf"));
    // Without a place PDF.js would return to the page last seen in whatever document
    url.set_fragment(Some(if fragment.is_empty() {
        "page=1"
    } else {
        fragment
    }));
    Ok(url)
}

/// The file of a viewer asset, if the request path names one
fn asset_path(path: &str) -> Option<String> {
    let decoded = percent_encoding::percent_decode_str(path)
        .decode_utf8()
        .ok()?;
    let relative = decoded.strip_prefix('/')?;
    let plain = relative.starts_with("pdfjs/")
        && !relative.contains(['\\', ':'])
        && relative
            .split('/')
            .all(|part| !part.is_empty() && part != "." && part != "..");
    plain.then(|| relative.to_string())
}

fn mime_type(path: &str) -> &'static str {
    match path.rsplit_once('.').map_or("", |(_, extension)| extension) {
        "html" => "text/html; charset=utf-8",
        "mjs" | "js" => "text/javascript",
        "css" => "text/css",
        "json" => "application/json",
        "wasm" => "application/wasm",
        "svg" => "image/svg+xml",
        "png" => "image/png",
        "gif" => "image/gif",
        "ftl" => "text/plain; charset=utf-8",
        _ => "application/octet-stream",
    }
}

fn answer(status: u16, mime: &str, body: Vec<u8>) -> http::Response<Vec<u8>> {
    http::Response::builder()
        .status(status)
        .header("Content-Type", mime)
        .header("Content-Security-Policy", CSP)
        .header("X-Content-Type-Options", "nosniff")
        .body(body)
        .unwrap_or_default()
}

pub fn protocol(app: &AppHandle, label: &str, path: &str) -> http::Response<Vec<u8>> {
    let document = app
        .state::<Documents>()
        .0
        .lock()
        .unwrap()
        .get(label)
        .cloned();
    let Some(document) = document else {
        return answer(403, "text/plain", Vec::new());
    };
    if path == "/document.pdf" {
        return match files::read(&app.fs_scope(), &document) {
            Ok(data) => answer(200, "application/pdf", data),
            Err(_) => answer(404, "text/plain", Vec::new()),
        };
    }
    let Some(asset) = asset_path(path) else {
        return answer(404, "text/plain", Vec::new());
    };
    let assets = app.asset_resolver();
    // The resolver answers unknown paths with the application's index.html
    let index = assets.get("index.html".into()).map(|index| index.bytes);
    match assets.get(asset.clone()) {
        Some(found) if Some(&found.bytes) != index.as_ref() => {
            answer(200, mime_type(&asset), found.bytes)
        }
        _ => answer(404, "text/plain", Vec::new()),
    }
}

/// Whether a viewer window may load an address. Web links go to the system browser.
pub fn navigation(target: &Url) -> bool {
    let viewer = Url::parse(&format!("{ORIGIN}{VIEWER}")).expect("static URL");
    if target.scheme() == viewer.scheme() && target.host_str() == viewer.host_str() {
        return target.path() == VIEWER;
    }
    if links::is_web(target.as_str()) {
        let address = target.to_string();
        std::thread::spawn(move || tauri_plugin_opener::open_url(address, None::<&str>));
    }
    false
}

pub fn closed(app: &AppHandle, label: &str) {
    if let Some(documents) = app.try_state::<Documents>() {
        documents.0.lock().unwrap().remove(label);
    }
}

/// Opens a PDF file in the viewer at a page or named destination, and other documents with the
/// system's application. Blocks while the window is created: not for the main thread.
pub fn open(app: &AppHandle, path: &Path, fragment: &str) -> Result<(), String> {
    let file = files::document(&app.fs_scope(), path)?;
    if !is_pdf(&file) {
        return tauri_plugin_opener::open_path(file, None::<&str>).map_err(|e| e.to_string());
    }
    let label = preview::next_label("doc");
    let documents = app.state::<Documents>();
    documents
        .0
        .lock()
        .unwrap()
        .insert(label.clone(), path.to_path_buf());
    let name = path.file_name().unwrap_or_default().to_string_lossy();
    WebviewWindowBuilder::new(
        app,
        &label,
        WebviewUrl::CustomProtocol(viewer_url(fragment)?),
    )
    .title(name)
    .inner_size(1024.0, 728.0)
    .disable_drag_drop_handler()
    .initialization_script(SETTINGS)
    .on_new_window(|target, _| {
        navigation(&target);
        NewWindowResponse::Deny
    })
    .build()
    .map(drop)
    .map_err(|e| {
        closed(app, &label);
        e.to_string()
    })
}

#[tauri::command]
pub async fn show_document(app: AppHandle, path: String, fragment: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || open(&app, Path::new(&path), &fragment))
        .await
        .map_err(|e| e.to_string())?
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn serves_viewer_files_only() {
        assert_eq!(
            asset_path("/pdfjs/web/viewer.html").as_deref(),
            Some("pdfjs/web/viewer.html")
        );
        for path in [
            "/index.html",
            "/pdfjs/../index.html",
            "/pdfjs/%2e%2e/index.html",
            "/pdfjs//x",
            "/pdfjs/a%5C..%5Cb",
            "pdfjs/web/viewer.html",
            "/document.pdf",
        ] {
            assert!(asset_path(path).is_none(), "{path}");
        }
    }

    #[test]
    fn keeps_the_place_in_the_document() {
        let url = viewer_url("nameddest=Chapter 1").unwrap();
        assert_eq!(url.query(), Some("file=%2Fdocument.pdf"));
        assert_eq!(url.fragment(), Some("nameddest=Chapter%201"));
        assert_eq!(viewer_url("").unwrap().fragment(), Some("page=1"));
        assert!(navigation(&viewer_url("page=2").unwrap()));
        assert!(!navigation(&Url::parse("file:///etc/passwd").unwrap()));
    }
}
