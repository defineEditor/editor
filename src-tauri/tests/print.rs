//! Prints a page with the webview of the system, as the PDF export does. Needs a display:
//! cargo test --test print [-- <file for the PDF>]

#[path = "../src/pdf.rs"]
mod pdf;

use std::{path::PathBuf, sync::mpsc, time::Duration};

use tauri::{
    http,
    test::{mock_context, noop_assets},
    webview::PageLoadEvent,
    AppHandle, Url, WebviewUrl, WebviewWindowBuilder,
};

const PAGES: usize = 3;
const LINK: &str = "https://example.org/linked";

fn html() -> String {
    let page = format!(
        "<section><h1 style=\"background:#69c\">Page</h1><a href=\"{LINK}\">link</a></section>"
    );
    format!(
        "<!doctype html><title>Print</title><style>section{{break-after:page}}\
         section:last-child{{break-after:auto}}</style>{}",
        page.repeat(PAGES)
    )
}

fn count(data: &[u8], text: &str) -> usize {
    data.windows(text.len())
        .filter(|part| *part == text.as_bytes())
        .count()
}

fn print(app: &AppHandle, target: &std::path::Path) -> Result<(), String> {
    let (tx, rx) = mpsc::channel();
    let origin = if cfg!(windows) {
        "http://print-test.localhost/"
    } else {
        "print-test://localhost/"
    };
    let url = Url::parse(origin).unwrap();
    let window = WebviewWindowBuilder::new(app, "print", WebviewUrl::CustomProtocol(url))
        .visible(false)
        .inner_size(1100.0, 800.0)
        .on_page_load(move |_, payload| {
            if payload.event() == PageLoadEvent::Finished {
                let _ = tx.send(());
            }
        })
        .build()
        .map_err(|e| e.to_string())?;
    rx.recv_timeout(Duration::from_secs(60))
        .map_err(|_| "the page did not load")?;
    pdf::export(&window, target)?;
    let data = std::fs::read(target).map_err(|e| e.to_string())?;
    if !data.starts_with(b"%PDF") {
        return Err("not a PDF file".into());
    }
    let pages = count(&data, "/Type /Page") + count(&data, "/Type/Page")
        - count(&data, "/Type /Pages")
        - count(&data, "/Type/Pages");
    let links = count(&data, LINK);
    println!("{} bytes, {pages} pages, {links} links", data.len());
    // Pages may be in compressed objects, where they cannot be counted
    if pages != 0 && pages != PAGES {
        return Err(format!("{pages} pages instead of {PAGES}"));
    }
    if cfg!(target_os = "macos") && links == 0 {
        return Err("the links are missing".into());
    }
    Ok(())
}

fn main() {
    let target = std::env::args_os().nth(1).map_or_else(
        || PathBuf::from(env!("CARGO_TARGET_TMPDIR")).join("print.pdf"),
        PathBuf::from,
    );
    let _ = std::fs::remove_file(&target);
    if let Some(folder) = target.parent() {
        std::fs::create_dir_all(folder).expect("the folder of the PDF");
    }
    tauri::Builder::default()
        .register_uri_scheme_protocol("print-test", |_, _| {
            http::Response::builder()
                .header("Content-Type", "text/html; charset=utf-8")
                .body(html().into_bytes())
                .unwrap()
        })
        .setup(move |app| {
            let app = app.handle().clone();
            std::thread::spawn(move || {
                let result = print(&app, &target);
                println!("{}: {result:?}", target.display());
                std::process::exit(i32::from(result.is_err()));
            });
            Ok(())
        })
        .run(mock_context(noop_assets()))
        .expect("the test application did not start");
}
