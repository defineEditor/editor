fn main() {
    // Listing the commands here makes each one need a capability
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(
        tauri_build::AppManifest::new().commands(&[
            "app_info",
            "write_user_file",
            "write_stylesheet",
            "open_document",
            "open_link",
            "show_preview",
            "export_document",
            "show_document",
            "library_request",
            "load_api_key",
            "store_api_key",
            "restart_app",
            "find_old_data",
            "copy_old_data",
        ]),
    ))
    .expect("tauri build failed");
}
