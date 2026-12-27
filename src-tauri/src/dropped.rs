//! XML files dropped on an application window. WebKitGTK gives the page a drop event without the
//! files, so on Linux they are taken from the GTK signals; elsewhere the page reads them itself.

use std::{fs, io::Read, path::PathBuf, sync::Mutex};

use gtk::{glib, prelude::*};
use tauri::{Manager, Webview, Wry};

use crate::preview;

/// The first file of the list, if it is an XML file of this computer
fn xml_file<'a>(uris: impl IntoIterator<Item = &'a str>) -> Option<PathBuf> {
    let (path, host) = glib::filename_from_uri(uris.into_iter().next()?).ok()?;
    let local = host.is_none_or(|host| host == "localhost");
    let xml = path
        .extension()
        .is_some_and(|e| e.eq_ignore_ascii_case("xml"));
    (local && xml).then_some(path)
}

/// Only for the windows of the application itself
pub fn watch(webview: Webview<Wry>) {
    let label = webview.label();
    if label != "main" && !label.starts_with("review-") {
        return;
    }
    let app = webview.app_handle().clone();
    let result = webview.with_webview(move |platform| {
        let widget = platform.inner();
        let hovering = std::rc::Rc::new(Mutex::new(None));
        let received = hovering.clone();
        widget.connect_drag_data_received(move |_, context, _, _, data, _, _| {
            // A drag which a page of the application started could name any file
            let file = match context.drag_get_source_widget() {
                Some(_) => None,
                None => {
                    let uris = data.uris();
                    if uris.is_empty() {
                        return;
                    }
                    xml_file(uris.iter().map(|uri| uri.as_str()))
                }
            };
            *received.lock().unwrap() = file;
        });
        widget.connect_drag_drop(move |_, context, _, _, _| {
            let file = hovering.lock().unwrap().take();
            if let (None, Some(path)) = (context.drag_get_source_widget(), file) {
                let app = app.clone();
                std::thread::spawn(move || {
                    let mut xml = Vec::new();
                    // One byte more than the transformation accepts, which then says so
                    let limit = define_xslt::Limits::default().input as u64 + 1;
                    let result = fs::File::open(&path)
                        .and_then(|file| file.take(limit).read_to_end(&mut xml))
                        .map_err(|e| e.to_string())
                        .and_then(|_| preview::show_content(&app, xml, None));
                    if let Err(error) = result {
                        eprintln!("{}: {error}", path.display());
                    }
                });
            }
            // WebKit completes the drop
            false
        });
    });
    if let Err(error) = result {
        eprintln!("dropped files are not available: {error}");
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn takes_local_xml_files_only() {
        assert_eq!(
            xml_file(["file:///tmp/a%20b.XML", "file:///tmp/c.xml"]),
            Some(PathBuf::from("/tmp/a b.XML"))
        );
        for uri in [
            "file:///etc/passwd",
            "file://elsewhere/a.xml",
            "http://example.org/a.xml",
            "a.xml",
        ] {
            assert_eq!(xml_file([uri]), None, "{uri}");
        }
    }
}
