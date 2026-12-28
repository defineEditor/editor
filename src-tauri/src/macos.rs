//! What macOS does differently: the application is quit as a whole, and files are given to it by
//! events instead of arguments.

use std::sync::{
    atomic::{AtomicBool, Ordering},
    OnceLock,
};

use objc2::{
    ffi::class_addMethod,
    runtime::{AnyObject, Imp, Sel},
    sel, MainThreadMarker,
};
use objc2_app_kit::{NSApplication, NSApplicationTerminateReply};
use tauri::{AppHandle, Manager, Url};

use crate::{files, preview};

static APP: OnceLock<AppHandle> = OnceLock::new();
static QUITTING: AtomicBool = AtomicBool::new(false);

/// Quit in the menu or the Dock, and logging out. The main window asks about unsaved changes and
/// saves the state when it is closed, so the windows are closed instead of ending the process;
/// the application ends with its last window.
extern "C-unwind" fn should_terminate(
    _: &AnyObject,
    _: Sel,
    _: &NSApplication,
) -> NSApplicationTerminateReply {
    let Some(app) = APP.get() else {
        return NSApplicationTerminateReply::TerminateNow;
    };
    if app.webview_windows().is_empty() {
        return NSApplicationTerminateReply::TerminateNow;
    }
    QUITTING.store(true, Ordering::Relaxed);
    match app.get_webview_window("main") {
        // The others follow when it has been closed: the user may cancel
        Some(main) => {
            let _ = main.unminimize();
            let _ = main.set_focus();
            let _ = main.close();
        }
        None => close_all(app),
    }
    NSApplicationTerminateReply::TerminateCancel
}

fn close_all(app: &AppHandle) {
    for window in app.webview_windows().values() {
        let _ = window.close();
    }
}

pub fn window_closed(app: &AppHandle, label: &str) {
    if label == "main" && QUITTING.load(Ordering::Relaxed) {
        close_all(app);
    }
}

/// The application delegate of Tauri does not handle applicationShouldTerminate, without which
/// Quit would lose unsaved changes
pub fn close_windows_on_quit(app: &AppHandle) -> Result<(), &'static str> {
    let main = MainThreadMarker::new().ok_or("not on the main thread")?;
    let application = NSApplication::sharedApplication(main);
    let delegate = application.delegate().ok_or("no application delegate")?;
    let _ = APP.set(app.clone());
    let object: &AnyObject = (*delegate).as_ref();
    type Handler =
        extern "C-unwind" fn(&AnyObject, Sel, &NSApplication) -> NSApplicationTerminateReply;
    // Returns an NSUInteger; the arguments are the object, the selector and an object
    let added = unsafe {
        class_addMethod(
            std::ptr::from_ref(object.class()).cast_mut(),
            sel!(applicationShouldTerminate:),
            std::mem::transmute::<Handler, Imp>(should_terminate),
            c"Q@:@".as_ptr(),
        )
    };
    if !added.as_bool() {
        return Err("applicationShouldTerminate is already handled");
    }
    // AppKit looks up what a delegate handles when it is set
    application.setDelegate(None);
    application.setDelegate(Some(&delegate));
    Ok(())
}

/// Files opened with the application in Finder or dropped on its icon
pub fn opened(app: &AppHandle, urls: &[Url]) {
    let paths = urls.iter().filter_map(|url| url.to_file_path().ok());
    for path in paths.filter(|path| files::is_xml(path)) {
        if let Err(error) = preview::open_argument(app, path) {
            preview::message(app, "main", "The file cannot be opened", &error);
        }
    }
}
