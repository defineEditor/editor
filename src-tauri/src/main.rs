#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod files;

use tauri::{Manager, WebviewWindow};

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

/// The windows only ever show the bundled app; external links are opened in the system browser.
fn is_app_url(url: &tauri::Url) -> bool {
    matches!(
        (url.scheme(), url.host_str()),
        ("tauri", _) | ("http" | "https", Some("tauri.localhost"))
    ) || (cfg!(debug_assertions) && url.host_str() == Some("localhost") && url.port() == Some(1420))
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
                .on_navigation(|_window, url| is_app_url(url))
                .build(),
        )
        .invoke_handler(tauri::generate_handler![
            app_info,
            files::write_user_file,
            files::write_stylesheet,
            files::open_document,
            files::restart_app
        ])
        .run(tauri::generate_context!())
        .expect("error while running the application");
}
