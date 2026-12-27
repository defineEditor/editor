//! Prints a webview to a PDF with no dialog: landscape Letter, as Electron's printToPDF did.

use std::{path::Path, sync::mpsc, time::Duration};
use tauri::WebviewWindow;

type Done = mpsc::Sender<Result<(), String>>;

/// Blocks, so call it from a worker thread, never from the main thread.
pub fn export(window: &WebviewWindow, path: &Path) -> Result<(), String> {
    let (tx, rx) = mpsc::channel();
    let path = std::path::absolute(path).map_err(|e| e.to_string())?;
    window
        .with_webview(move |webview| {
            if let Err(error) = start(webview, &path, tx.clone()) {
                let _ = tx.send(Err(error));
            }
        })
        .map_err(|e| e.to_string())?;
    rx.recv_timeout(Duration::from_secs(600))
        .map_err(|_| "printing did not finish".to_string())?
}

#[cfg(target_os = "linux")]
fn start(webview: tauri::webview::PlatformWebview, path: &Path, tx: Done) -> Result<(), String> {
    use webkit2gtk::{PrintOperation, PrintOperationExt};

    let uri = glib::filename_to_uri(path, None).map_err(|e| e.to_string())?;
    let settings = gtk::PrintSettings::new();
    // GTK's file backend is selected by its translated printer name
    settings.set_printer(&glib::dgettext(Some("gtk30"), "Print to File"));
    settings.set(gtk::PRINT_SETTINGS_OUTPUT_URI.as_str(), Some(uri.as_str()));
    settings.set(gtk::PRINT_SETTINGS_OUTPUT_FILE_FORMAT.as_str(), Some("pdf"));

    let setup = gtk::PageSetup::new();
    setup.set_paper_size(&gtk::PaperSize::new(Some("na_letter")));
    setup.set_orientation(gtk::PageOrientation::Landscape);
    for set in [
        gtk::PageSetup::set_top_margin,
        gtk::PageSetup::set_bottom_margin,
        gtk::PageSetup::set_left_margin,
        gtk::PageSetup::set_right_margin,
    ] {
        set(&setup, 0.4, gtk::Unit::Inch);
    }

    let operation = PrintOperation::new(&webview.inner());
    operation.set_print_settings(&settings);
    operation.set_page_setup(&setup);
    let failed = tx.clone();
    operation.connect_failed(move |_, error| {
        let _ = failed.send(Err(error.to_string()));
    });
    // "finished" also follows "failed"; the receiver takes whichever came first
    let keep = std::cell::RefCell::new(Some(operation.clone()));
    operation.connect_finished(move |_| {
        keep.borrow_mut().take();
        let _ = tx.send(Ok(()));
    });
    operation.print();
    Ok(())
}

#[cfg(windows)]
fn start(webview: tauri::webview::PlatformWebview, path: &Path, tx: Done) -> Result<(), String> {
    use webview2_com::{Microsoft::Web::WebView2::Win32::*, PrintToPdfCompletedHandler};
    use windows_core::{Interface, HSTRING};

    let text = |e: windows_core::Error| e.to_string();
    unsafe {
        let core: ICoreWebView2_7 = webview
            .controller()
            .CoreWebView2()
            .map_err(text)?
            .cast()
            .map_err(text)?;
        let environment: ICoreWebView2Environment6 = webview.environment().cast().map_err(text)?;
        let settings = environment.CreatePrintSettings().map_err(text)?;
        settings
            .SetOrientation(COREWEBVIEW2_PRINT_ORIENTATION_LANDSCAPE)
            .map_err(text)?;
        // Portrait dimensions in inches; the orientation turns them
        settings.SetPageWidth(8.5).map_err(text)?;
        settings.SetPageHeight(11.0).map_err(text)?;
        // Off by default, which leaves the table headers pale on white
        settings.SetShouldPrintBackgrounds(true).map_err(text)?;
        for set in [
            ICoreWebView2PrintSettings::SetMarginTop,
            ICoreWebView2PrintSettings::SetMarginBottom,
            ICoreWebView2PrintSettings::SetMarginLeft,
            ICoreWebView2PrintSettings::SetMarginRight,
        ] {
            set(&settings, 0.4).map_err(text)?;
        }
        let handler = PrintToPdfCompletedHandler::create(Box::new(move |status, succeeded| {
            let _ = tx.send(match status {
                Ok(()) if succeeded => Ok(()),
                Ok(()) => Err("PrintToPdf reported failure".into()),
                Err(e) => Err(e.to_string()),
            });
            Ok(())
        }));
        core.PrintToPdf(&HSTRING::from(path), &settings, &handler)
            .map_err(text)
    }
}

#[cfg(not(any(target_os = "linux", windows)))]
fn start(_: tauri::webview::PlatformWebview, _: &Path, _: Done) -> Result<(), String> {
    Err("PDF export is not available on this platform yet".into())
}
