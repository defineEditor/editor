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

#[cfg(target_os = "macos")]
mod delegate {
    use std::ffi::c_void;

    use objc2::{
        define_class, msg_send, rc::Retained, runtime::NSObject, DefinedClass, MainThreadMarker,
        MainThreadOnly,
    };
    use objc2_app_kit::NSPrintOperation;

    use super::Done;

    define_class!(
        /// Is told when the printing is over
        #[unsafe(super(NSObject))]
        #[thread_kind = MainThreadOnly]
        #[name = "DefineEditorPrintDelegate"]
        #[ivars = Done]
        pub struct Delegate;

        impl Delegate {
            #[unsafe(method(printOperationDidRun:success:contextInfo:))]
            fn did_run(&self, _: &NSPrintOperation, success: bool, _: *mut c_void) {
                let result = if success {
                    Ok(())
                } else {
                    Err("macOS could not print the page".to_string())
                };
                let _ = self.ivars().send(result);
                // Balances Retained::into_raw in start()
                let own = unsafe { Retained::from_raw(std::ptr::from_ref(self).cast_mut()) };
                own.map(Retained::autorelease_ptr);
            }
        }
    );

    impl Delegate {
        pub fn new(main: MainThreadMarker, done: Done) -> Retained<Self> {
            let this = Self::alloc(main).set_ivars(done);
            unsafe { msg_send![super(this), init] }
        }
    }
}

#[cfg(target_os = "macos")]
fn start(webview: tauri::webview::PlatformWebview, path: &Path, tx: Done) -> Result<(), String> {
    use objc2::{rc::Retained, runtime::ProtocolObject, sel, MainThreadMarker};
    use objc2_app_kit::{
        NSPaperOrientation, NSPrintInfo, NSPrintJobSavingURL, NSPrintSaveJob, NSWindow,
    };
    use objc2_foundation::{NSCopying, NSSize, NSString, NSURL};
    use objc2_web_kit::WKWebView;

    const MARGIN: f64 = 0.4 * 72.0;

    let main = MainThreadMarker::new().ok_or("not on the main thread")?;
    unsafe {
        let view: &WKWebView = &*webview.inner().cast();
        let window: &NSWindow = &*webview.ns_window().cast();
        // Off by default, which leaves the table headers pale on white
        view.configuration()
            .preferences()
            .setShouldPrintBackgrounds(true);

        let info = NSPrintInfo::new();
        // Portrait dimensions; the orientation turns them
        info.setPaperSize(NSSize::new(612.0, 792.0));
        info.setOrientation(NSPaperOrientation::Landscape);
        info.setTopMargin(MARGIN);
        info.setBottomMargin(MARGIN);
        info.setLeftMargin(MARGIN);
        info.setRightMargin(MARGIN);
        info.setHorizontallyCentered(false);
        info.setVerticallyCentered(false);
        info.setJobDisposition(NSPrintSaveJob);
        let url = NSURL::fileURLWithPath(&NSString::from_str(&path.to_string_lossy()));
        let key: &ProtocolObject<dyn NSCopying> = ProtocolObject::from_ref(NSPrintJobSavingURL);
        info.dictionary().setObject_forKey(&url, key);

        let operation = view.printOperationWithPrintInfo(&info);
        operation.setShowsPrintPanel(false);
        operation.setShowsProgressPanel(false);
        // The view which WebKit prints has no size of its own, and would give no pages
        if let Some(printed) = operation.view() {
            printed.setFrame(view.bounds());
        }
        let delegate = Retained::into_raw(delegate::Delegate::new(main, tx));
        // Runs in the event loop: WebKit cannot lay the pages out while this thread is blocked
        operation.runOperationModalForWindow_delegate_didRunSelector_contextInfo(
            window,
            Some(&*delegate),
            Some(sel!(printOperationDidRun:success:contextInfo:)),
            std::ptr::null_mut(),
        );
    }
    Ok(())
}
