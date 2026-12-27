// A page reload loses unsaved changes: block the reload keys (WebView2) and, outside text fields
// and selections, the engine's context menu which offers "Reload".
export function installWebviewGuards () {
    window.addEventListener('keydown', event => {
        if (event.key === 'F5' || (event.ctrlKey && event.key.toLowerCase() === 'r')) {
            event.preventDefault();
        }
    }, true);
    window.addEventListener('contextmenu', event => {
        const editable = event.target.closest && event.target.closest('input, textarea, [contenteditable="true"]');
        if (!editable && String(window.getSelection()) === '') {
            event.preventDefault();
        }
    });
}
