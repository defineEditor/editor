//! Define-XML saved as HTML or PDF through its stylesheet.

use std::{
    fs,
    path::{Path, PathBuf},
    time::Duration,
};

use tauri::{webview::PageLoadEvent, AppHandle, Manager};
use tauri_plugin_fs::FsExt;

use crate::{files, links, pdf, preview};

/// Prints a page in a hidden window without capabilities
fn print(app: &AppHandle, html: Vec<u8>, encoding: &str) -> Result<Vec<u8>, String> {
    let label = preview::next_label("export");
    let cache = app.path().app_cache_dir().map_err(|e| e.to_string())?;
    fs::create_dir_all(&cache).map_err(|e| e.to_string())?;
    let temporary: PathBuf = cache.join(format!("print-{}-{label}.pdf", std::process::id()));
    preview::register(app, &label, Some(html), encoding);
    let loaded = preview::notify_loaded(app, &label);
    let result = (|| {
        let window = preview::window(app, &label)
            .visible(false)
            .focused(false)
            .skip_taskbar(true)
            .on_page_load(|window, payload| {
                if payload.event() == PageLoadEvent::Finished {
                    preview::page_loaded(&window, payload.url());
                }
            })
            .build()
            .map_err(|e| e.to_string())?;
        let result = window
            .navigate(preview::url("/view"))
            .map_err(|e| e.to_string())
            .and_then(|()| {
                loaded
                    .recv_timeout(Duration::from_secs(600))
                    .map_err(|_| "the page to print did not load".to_string())
            })
            .and_then(|()| pdf::export(&window, &temporary))
            .and_then(|()| fs::read(&temporary).map_err(|e| e.to_string()));
        let _ = window.destroy();
        result
    })();
    let _ = fs::remove_file(&temporary);
    preview::closed(app, &label);
    result
}

fn export(app: &AppHandle, xml: &[u8], path: &Path, location: &str) -> Result<(), String> {
    let extension = path
        .extension()
        .and_then(|e| e.to_str())
        .map(str::to_ascii_lowercase);
    let extension = extension.as_deref();
    if !matches!(extension, Some("html" | "pdf")) {
        return Err(format!("{}: not an HTML or PDF file", path.display()));
    }
    // Refused before the work is done, so that the user can choose the file again
    files::check(&app.fs_scope(), path)?;
    let stylesheet = path
        .parent()
        .and_then(|folder| preview::read_stylesheet(app, folder, location));
    let (output, _) = preview::transform(xml, stylesheet.as_deref()).map_err(|e| e.to_string())?;
    let data = if extension == Some("html") {
        links::for_html(&output.data)
    } else {
        let mut data = print(app, links::for_printing(&output.data), &output.encoding)?;
        links::clean_pdf(&mut data, links::PREVIEW_ORIGIN);
        data
    };
    files::write_checked(&app.fs_scope(), path, &data)
}

/// The XML is the raw request body. Headers: "path" of the file to write and "stylesheet", the
/// location the Define-XML refers to; it is used if it exists beside the file and is accessible.
#[tauri::command]
pub async fn export_document(
    app: AppHandle,
    request: tauri::ipc::Request<'_>,
) -> Result<(), String> {
    let xml = files::body(&request)?.into_owned();
    let path = PathBuf::from(files::header(&request, "path")?);
    let location = files::header(&request, "stylesheet").unwrap_or_default();
    tauri::async_runtime::spawn_blocking(move || export(&app, &xml, &path, &location))
        .await
        .map_err(|e| e.to_string())?
}
