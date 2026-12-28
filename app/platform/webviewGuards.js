// @ts-check
// A page reload loses unsaved changes: block the reload keys (WebView2) and, outside text fields
// and selections, the engine's context menu which offers "Reload".
export function installWebviewGuards () {
    window.addEventListener('keydown', event => {
        if (event.key === 'F5' || (event.ctrlKey && event.key.toLowerCase() === 'r')) {
            event.preventDefault();
        }
        // The app has its own find bar: keep the engine's one closed (the app still gets the key)
        if (event.ctrlKey && event.key.toLowerCase() === 'f') {
            event.preventDefault();
        }
    }, true);
    window.addEventListener('contextmenu', event => {
        const target = /** @type {Element} */ (event.target);
        const editable = target.closest && target.closest('input, textarea, [contenteditable="true"]');
        if (!editable && String(window.getSelection()) === '') {
            event.preventDefault();
        }
    });
}
