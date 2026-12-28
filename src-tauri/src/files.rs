//! Access to files which the user has chosen, beyond what the fs plugin offers. Every path is
//! checked against the fs plugin's scope, which holds what was picked in a dialog.

use std::{
    borrow::Cow,
    fs, io,
    io::Write,
    path::{Component, Path, PathBuf},
    time::{SystemTime, UNIX_EPOCH},
};

use tauri::{fs::Pattern, ipc::InvokeBody, AppHandle};
use tauri_plugin_fs::FsExt;

/// The stylesheet which can be copied next to a written Define-XML file
pub const STYLESHEET: &[u8] = include_bytes!("../../app/static/stylesheets/define2-0.xsl");

/// The documents a Define-XML links to. Nothing which a system would execute.
const DOCUMENT_EXTENSIONS: [&str; 9] = [
    "pdf", "xpt", "txt", "log", "lst", "csv", "rtf", "docx", "xlsx",
];

fn forbidden(path: &Path) -> String {
    format!("forbidden path: {}", path.display())
}

fn failed(path: &Path, error: io::Error) -> String {
    format!("{}: {error}", path.display())
}

fn is_symlink(path: &Path) -> bool {
    fs::symlink_metadata(path).is_ok_and(|m| m.file_type().is_symlink())
}

/// The file which a path stands for, with all symbolic links followed. It does not have to exist.
fn real_target(path: &Path) -> io::Result<PathBuf> {
    let mut current = path.to_path_buf();
    for _ in 0..40 {
        if !is_symlink(&current) {
            // Canonicalize the deepest existing ancestor and add the rest
            let mut base = current.as_path();
            let mut rest = Vec::new();
            while !base.exists() {
                match (base.parent(), base.file_name()) {
                    (Some(parent), Some(name)) => {
                        rest.push(name);
                        base = parent;
                    }
                    _ => return Err(io::Error::from(io::ErrorKind::NotFound)),
                }
            }
            let mut result = fs::canonicalize(base)?;
            result.extend(rest.iter().rev());
            return Ok(result);
        }
        let link = fs::read_link(&current)?;
        current = match current.parent() {
            Some(parent) if link.is_relative() => parent.join(link),
            _ => link,
        };
    }
    Err(io::Error::other("too many levels of symbolic links"))
}

/// What the scope has to say about a path. Both the path as given and the file behind it must be allowed.
pub struct Allowed {
    pub real: PathBuf,
}

pub fn check(scope: &tauri::fs::Scope, path: &Path) -> Result<Allowed, String> {
    // The text rather than Path::components(), which drops "." and does not split a \\?\ path at "/"
    let dots = path
        .to_string_lossy()
        .split(['/', '\\'])
        .any(|part| part == "." || part == "..");
    let plain = path.is_absolute() && !dots;
    if !plain {
        return Err(forbidden(path));
    }
    // is_allowed() does not handle relative links, so a link is matched literally
    let requested = if is_symlink(path) {
        let options = glob::MatchOptions {
            require_literal_separator: true,
            ..Default::default()
        };
        let matches = |p: &Pattern| p.matches_path_with(path, options);
        scope.allowed_patterns().iter().any(matches)
            && !scope.forbidden_patterns().iter().any(matches)
    } else {
        scope.is_allowed(path)
    };
    if !requested {
        return Err(forbidden(path));
    }
    let real = real_target(path).map_err(|e| failed(path, e))?;
    if !scope.is_allowed(&real) {
        return Err(forbidden(&real));
    }
    Ok(Allowed { real })
}

/// Writes through a temporary file beside the target, so the target is either replaced completely
/// or not touched. The permissions of an existing file are kept.
fn write_atomic(target: &Path, data: &[u8]) -> io::Result<()> {
    let directory = target
        .parent()
        .ok_or_else(|| io::Error::from(io::ErrorKind::InvalidInput))?;
    fs::create_dir_all(directory)?;
    let existing = match fs::metadata(target) {
        Ok(metadata) if !metadata.is_file() => {
            return Err(io::Error::other("the target is not a file"));
        }
        Ok(metadata) if metadata.permissions().readonly() => {
            return Err(io::Error::from(io::ErrorKind::PermissionDenied));
        }
        Ok(metadata) => Some(metadata.permissions()),
        Err(e) if e.kind() == io::ErrorKind::NotFound => None,
        Err(e) => return Err(e),
    };
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |d| d.as_nanos());
    let temporary = directory.join(format!(".define-editor-{}-{nanos}.tmp", std::process::id()));
    let mut file = fs::OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(&temporary)?;
    let result = (|| {
        if let Some(permissions) = existing {
            file.set_permissions(permissions)?;
        }
        file.write_all(data)?;
        file.sync_all()?;
        drop(file);
        fs::rename(&temporary, target)
    })();
    if result.is_err() {
        let _ = fs::remove_file(&temporary);
    }
    result
}

pub fn write_checked(scope: &tauri::fs::Scope, path: &Path, data: &[u8]) -> Result<(), String> {
    let allowed = check(scope, path)?;
    write_atomic(&allowed.real, data).map_err(|e| failed(path, e))
}

/// Creates the stylesheet at a location relative to the XML file, below its folder. An existing
/// file is left as it is.
fn copy_stylesheet(scope: &tauri::fs::Scope, xml: &Path, location: &str) -> Result<(), String> {
    check(scope, xml)?;
    let invalid = || {
        format!("the stylesheet location \"{location}\" is not a relative path of an .xsl file below the folder of the Define-XML")
    };
    let unified = location.replace('\\', "/");
    let relative = Path::new(&unified);
    let safe = !unified.contains(':')
        && relative
            .components()
            .all(|c| matches!(c, Component::Normal(_) | Component::CurDir))
        && relative
            .extension()
            .is_some_and(|e| e.eq_ignore_ascii_case("xsl") || e.eq_ignore_ascii_case("xslt"));
    if !safe {
        return Err(invalid());
    }
    let base = xml.parent().ok_or_else(invalid)?;
    let target: PathBuf = base.join(relative).components().collect();
    if fs::symlink_metadata(&target).is_ok() {
        return Ok(());
    }
    // A linked subfolder must not lead elsewhere
    let real_base = real_target(base).map_err(|e| failed(base, e))?;
    let real = real_target(&target).map_err(|e| failed(&target, e))?;
    if !real.starts_with(&real_base) {
        return Err(invalid());
    }
    let directory = real.parent().ok_or_else(invalid)?;
    fs::create_dir_all(directory).map_err(|e| failed(directory, e))?;
    let mut file = fs::OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(&real)
        .map_err(|e| failed(&real, e))?;
    file.write_all(STYLESHEET).map_err(|e| {
        let _ = fs::remove_file(&real);
        failed(&real, e)
    })
}

pub fn is_xml(path: &Path) -> bool {
    path.extension()
        .is_some_and(|e| e.eq_ignore_ascii_case("xml"))
}

fn has_document_extension(path: &Path) -> bool {
    path.extension()
        .and_then(|e| e.to_str())
        .is_some_and(|e| DOCUMENT_EXTENSIONS.contains(&e.to_ascii_lowercase().as_str()))
}

/// The content of a file which the user has chosen
pub fn read(scope: &tauri::fs::Scope, path: &Path) -> Result<Vec<u8>, String> {
    let real = check(scope, path)?.real;
    let metadata = fs::metadata(&real).map_err(|e| failed(path, e))?;
    if !metadata.is_file() || metadata.len() > 512 << 20 {
        return Err(format!("{}: not a file which can be read", path.display()));
    }
    fs::read(&real).map_err(|e| failed(path, e))
}

/// The file to hand to the system for opening, if it is a permitted document
pub fn document(scope: &tauri::fs::Scope, path: &Path) -> Result<PathBuf, String> {
    let real = check(scope, path)?.real;
    let metadata = fs::metadata(&real).map_err(|e| failed(path, e))?;
    // A colon in a file name addresses an alternate data stream on Windows
    let stream = cfg!(windows)
        && real
            .file_name()
            .is_some_and(|n| n.to_string_lossy().contains(':'));
    if !metadata.is_file()
        || stream
        || !has_document_extension(path)
        || !has_document_extension(&real)
    {
        return Err(format!(
            "{}: this type of file is not opened",
            path.display()
        ));
    }
    Ok(dunce::simplified(&real).to_path_buf())
}

/// A percent encoded header of a command whose body is raw data
pub fn header(request: &tauri::ipc::Request<'_>, name: &str) -> Result<String, String> {
    let value = request
        .headers()
        .get(name)
        .ok_or_else(|| format!("missing {name}"))?
        .as_bytes();
    percent_encoding::percent_decode(value)
        .decode_utf8()
        .map(std::borrow::Cow::into_owned)
        .map_err(|e| e.to_string())
}

pub fn body<'a>(request: &'a tauri::ipc::Request<'_>) -> Result<Cow<'a, [u8]>, String> {
    Ok(match request.body() {
        InvokeBody::Raw(data) => Cow::Borrowed(data.as_slice()),
        // Used when the webview cannot send a binary body
        InvokeBody::Json(value) => {
            Cow::Owned(serde_json::from_value::<Vec<u8>>(value.clone()).map_err(|e| e.to_string())?)
        }
    })
}

/// The file content is the raw request body, the percent encoded path is in the "path" header
#[tauri::command]
pub async fn write_user_file(
    app: AppHandle,
    request: tauri::ipc::Request<'_>,
) -> Result<(), String> {
    let path = header(&request, "path")?;
    let data = body(&request)?;
    write_checked(&app.fs_scope(), Path::new(&path), &data)
}

#[tauri::command]
pub async fn write_stylesheet(
    app: AppHandle,
    xml_path: String,
    location: String,
) -> Result<(), String> {
    copy_stylesheet(&app.fs_scope(), Path::new(&xml_path), &location)
}

#[tauri::command]
pub async fn open_document(app: AppHandle, path: String) -> Result<(), String> {
    let file = document(&app.fs_scope(), Path::new(&path))?;
    tauri_plugin_opener::open_path(file, None::<&str>).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn restart_app(app: AppHandle) {
    app.restart();
}

#[cfg(test)]
mod tests {
    use super::*;
    use tauri::utils::config::FsScope;

    struct Folder(PathBuf);

    impl Folder {
        fn new(name: &str) -> Self {
            let path =
                std::env::temp_dir().join(format!("define-files-{name}-{}", std::process::id()));
            let _ = fs::remove_dir_all(&path);
            fs::create_dir_all(&path).unwrap();
            Self(fs::canonicalize(path).unwrap())
        }

        fn path(&self, name: &str) -> PathBuf {
            self.0.join(name)
        }

        fn names(&self) -> Vec<String> {
            let mut names: Vec<String> = fs::read_dir(&self.0)
                .unwrap()
                .map(|e| e.unwrap().file_name().to_string_lossy().into_owned())
                .collect();
            names.sort();
            names
        }
    }

    impl Drop for Folder {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }

    fn scope() -> (tauri::App<tauri::test::MockRuntime>, tauri::fs::Scope) {
        let app = tauri::test::mock_app();
        let scope = tauri::fs::Scope::new(
            &app,
            &FsScope::Scope {
                allow: Vec::new(),
                deny: Vec::new(),
                require_literal_leading_dot: None,
            },
        )
        .unwrap();
        (app, scope)
    }

    #[test]
    fn writes_only_what_was_chosen() {
        let folder = Folder::new("chosen");
        let (_app, scope) = scope();
        let target = folder.path("define [1].xml");
        assert!(write_checked(&scope, &target, b"a")
            .unwrap_err()
            .starts_with("forbidden path"));
        scope.allow_file(&target).unwrap();
        write_checked(&scope, &target, b"first").unwrap();
        write_checked(&scope, &target, b"second").unwrap();
        assert_eq!(fs::read(&target).unwrap(), b"second");
        assert!(write_checked(&scope, &folder.path("other.xml"), b"a").is_err());
        // Not joined: that would resolve the dots of a \\?\ path
        for dots in ["x/../define [1].xml", "./define [1].xml"] {
            let raw = format!("{}/{dots}", folder.0.display());
            assert!(write_checked(&scope, Path::new(&raw), b"a")
                .unwrap_err()
                .starts_with("forbidden path"));
        }
        assert!(write_checked(&scope, Path::new("define.xml"), b"a").is_err());
        assert_eq!(folder.names(), ["define [1].xml"]);
    }

    #[test]
    fn a_failed_write_leaves_the_original() {
        let folder = Folder::new("failure");
        let (_app, scope) = scope();
        let target = folder.path("define.xml");
        fs::write(&target, b"original").unwrap();
        fs::create_dir(folder.path("directory.xml")).unwrap();
        scope.allow_file(&target).unwrap();
        scope.allow_file(folder.path("directory.xml")).unwrap();
        assert!(write_checked(&scope, &folder.path("directory.xml"), b"a").is_err());
        let mut permissions = fs::metadata(&target).unwrap().permissions();
        permissions.set_readonly(true);
        fs::set_permissions(&target, permissions).unwrap();
        assert!(write_checked(&scope, &target, b"new").is_err());
        assert_eq!(fs::read(&target).unwrap(), b"original");
        assert_eq!(folder.names(), ["define.xml", "directory.xml"]);
    }

    #[cfg(unix)]
    #[test]
    fn keeps_permissions_and_follows_links_within_the_scope() {
        use std::os::unix::fs::{symlink, PermissionsExt};

        let folder = Folder::new("links");
        let outside = Folder::new("outside");
        let (_app, scope) = scope();
        let real = folder.path("real.xml");
        fs::write(&real, b"old").unwrap();
        fs::set_permissions(&real, fs::Permissions::from_mode(0o640)).unwrap();
        let link = folder.path("link.xml");
        symlink("real.xml", &link).unwrap();
        // Only the link was chosen: its target is not covered
        scope.allow_file(folder.path("unrelated")).unwrap();
        assert!(write_checked(&scope, &link, b"new").is_err());
        scope.allow_directory(&folder.0, false).unwrap();
        write_checked(&scope, &link, b"new").unwrap();
        assert!(is_symlink(&link));
        assert_eq!(fs::read(&real).unwrap(), b"new");
        assert_eq!(
            fs::metadata(&real).unwrap().permissions().mode() & 0o777,
            0o640
        );

        let escaping = folder.path("escaping.xml");
        symlink(outside.path("victim.xml"), &escaping).unwrap();
        assert!(write_checked(&scope, &escaping, b"new").is_err());
        assert!(!outside.path("victim.xml").exists());
    }

    #[test]
    fn copies_the_stylesheet_below_the_xml_folder_only() {
        let folder = Folder::new("stylesheet");
        let (_app, scope) = scope();
        let xml = folder.path("define.xml");
        fs::write(&xml, b"x").unwrap();
        assert!(copy_stylesheet(&scope, &xml, "a.xsl").is_err());
        scope.allow_file(&xml).unwrap();
        copy_stylesheet(&scope, &xml, "./stylesheet/define2-0-0.xsl").unwrap();
        let copy = folder.path("stylesheet").join("define2-0-0.xsl");
        assert_eq!(fs::read(&copy).unwrap(), STYLESHEET);
        fs::write(&copy, b"own").unwrap();
        copy_stylesheet(&scope, &xml, "stylesheet\\define2-0-0.xsl").unwrap();
        assert_eq!(fs::read(&copy).unwrap(), b"own");
        for location in [
            "../up.xsl",
            "/tmp/a.xsl",
            "C:\\a.xsl",
            "http://host/a.xsl",
            "run.sh",
            "",
        ] {
            assert!(
                copy_stylesheet(&scope, &xml, location).is_err(),
                "{location}"
            );
        }
    }

    #[test]
    fn opens_documents_only() {
        let folder = Folder::new("documents");
        let (_app, scope) = scope();
        for name in ["a.PDF", "run.sh", "run.exe", "noextension"] {
            fs::write(folder.path(name), b"x").unwrap();
        }
        assert!(document(&scope, &folder.path("a.PDF")).is_err());
        scope.allow_directory(&folder.0, true).unwrap();
        assert!(document(&scope, &folder.path("a.PDF")).is_ok());
        for name in ["run.sh", "run.exe", "noextension", "missing.pdf"] {
            assert!(document(&scope, &folder.path(name)).is_err(), "{name}");
        }
        #[cfg(unix)]
        {
            std::os::unix::fs::symlink("run.sh", folder.path("script.pdf")).unwrap();
            assert!(document(&scope, &folder.path("script.pdf")).is_err());
        }
    }
}
