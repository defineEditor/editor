#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod credentials;
mod documents;
#[cfg(target_os = "linux")]
mod dropped;
mod export;
mod files;
mod library;
mod links;
#[cfg(target_os = "macos")]
mod macos;
mod old_data;
mod pdf;
mod preview;

use std::{ffi::OsString, path::PathBuf};

use tauri::{Manager, WebviewWindow, WebviewWindowBuilder, WindowEvent};
use tauri_plugin_dialog::{DialogExt, MessageDialogKind};

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct AppInfo {
    version: String,
    name: String,
    platform: &'static str,
    user_name: String,
    data_dir: std::path::PathBuf,
    label: String,
}

/// What the Electron app received as process arguments, platform and environment.
#[tauri::command]
fn app_info(window: WebviewWindow) -> Result<AppInfo, String> {
    Ok(AppInfo {
        version: window.package_info().version.to_string(),
        name: window.package_info().name.clone(),
        platform: match std::env::consts::OS {
            "windows" => "win32",
            "macos" => "darwin",
            other => other,
        },
        user_name: std::env::var("USERNAME")
            .or_else(|_| std::env::var("USER"))
            .unwrap_or_default(),
        data_dir: window.path().app_data_dir().map_err(|e| e.to_string())?,
        label: window.label().to_string(),
    })
}

/// What a window may load. The application's windows only ever show the bundled app, a preview
/// and a document viewer their own protocol; external links are opened in the system browser.
fn may_load(window: &tauri::Webview, url: &tauri::Url) -> bool {
    let label = window.label();
    if label.starts_with("preview-") || label.starts_with("export-") {
        preview::navigation(window.app_handle(), label, url)
    } else if label.starts_with("doc-") {
        documents::navigation(url)
    } else {
        is_app_url(url)
    }
}

fn is_app_url(url: &tauri::Url) -> bool {
    matches!(
        (url.scheme(), url.host_str()),
        ("tauri", _) | ("http" | "https", Some("tauri.localhost"))
    ) || (cfg!(debug_assertions) && url.host_str() == Some("localhost") && url.port() == Some(1420))
}

/// The XML file the application was started with, to be previewed
fn xml_argument(arguments: impl Iterator<Item = OsString>) -> Option<PathBuf> {
    arguments
        .skip(1)
        .map(PathBuf::from)
        .find(|path| files::is_xml(path))
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        // Keeps what the user has chosen in dialogs accessible after a restart (must follow fs)
        .plugin(tauri_plugin_persisted_scope::init())
        .plugin(
            tauri_plugin_opener::Builder::new()
                .open_js_links_on_click(false)
                .build(),
        )
        .plugin(
            tauri::plugin::Builder::<tauri::Wry, ()>::new("navigation-guard")
                .on_navigation(may_load)
                .build(),
        )
        .plugin(
            tauri::plugin::Builder::<tauri::Wry, ()>::new("dropped-files")
                .on_webview_ready(|_webview| {
                    #[cfg(target_os = "linux")]
                    dropped::watch(_webview)
                })
                .build(),
        )
        .manage(preview::Pages::default())
        .manage(documents::Documents::default())
        .manage(library::Library::default())
        .register_uri_scheme_protocol(preview::SCHEME, |context, request| {
            preview::protocol(
                context.app_handle(),
                context.webview_label(),
                request.uri().path(),
            )
        })
        .register_uri_scheme_protocol(documents::SCHEME, |context, request| {
            documents::protocol(
                context.app_handle(),
                context.webview_label(),
                request.uri().path(),
            )
        })
        .on_window_event(|window, event| {
            if let WindowEvent::Destroyed = event {
                preview::closed(window.app_handle(), window.label());
                documents::closed(window.app_handle(), window.label());
                #[cfg(target_os = "macos")]
                macos::window_closed(window.app_handle(), window.label());
            }
        })
        .setup(|app| {
            #[cfg(target_os = "macos")]
            if let Err(error) = macos::close_windows_on_quit(app.handle()) {
                eprintln!("Quit does not ask about unsaved changes: {error}");
            }
            // With an XML file only its preview is shown
            let mut failure = None;
            if let Some(path) = xml_argument(std::env::args_os()) {
                match preview::open_argument(app.handle(), path) {
                    Ok(()) => return Ok(()),
                    Err(error) => failure = Some(error),
                }
            }
            let config = app.config().app.windows.first().ok_or("no window")?.clone();
            let window = WebviewWindowBuilder::from_config(app.handle(), &config)?.build()?;
            if let Some(error) = failure {
                app.dialog()
                    .message(error)
                    .title("The file cannot be opened")
                    .kind(MessageDialogKind::Error)
                    .parent(&window)
                    .show(|_| {});
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            app_info,
            files::write_user_file,
            files::write_stylesheet,
            files::open_document,
            preview::show_preview,
            export::export_document,
            documents::show_document,
            library::library_request,
            credentials::load_api_key,
            credentials::store_api_key,
            old_data::find_old_data,
            old_data::copy_old_data,
            files::restart_app
        ])
        .build(tauri::generate_context!())
        .expect("error while starting the application")
        .run(|_app, _event| {
            #[cfg(target_os = "macos")]
            if let tauri::RunEvent::Opened { urls } = &_event {
                macos::opened(_app, urls);
            }
        });
}
