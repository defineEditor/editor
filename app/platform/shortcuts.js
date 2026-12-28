// @ts-check
// The application's shortcuts use Ctrl. On macOS Cmd does the same, except where the system has its
// own use for it: hide, minimise, quit, close and the next window. Ctrl works there as well
import { appInfo } from './appInfo.js';

const SYSTEM_KEYS = ['h', 'm', 'q', 'w', '`'];
// The rich text editor handles these itself, and tells Cmd from Ctrl
const EDITING_KEYS = ['a', 'c', 'v', 'x', 'y', 'z', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'backspace', 'delete'];

/** @param {KeyboardEvent} event */
export function isCommandShortcut (event) {
    if (appInfo.platform !== 'darwin' || !event.metaKey || event.ctrlKey) {
        return false;
    }
    const key = event.key.toLowerCase();
    const target = /** @type {HTMLElement | null} */ (event.target);
    return !SYSTEM_KEYS.includes(key) && !(EDITING_KEYS.includes(key) && target !== null && target.isContentEditable === true);
}

/** Lets the handlers, which look at event.ctrlKey, see Cmd as Ctrl */
export function installCommandKey () {
    if (appInfo.platform !== 'darwin') {
        return;
    }
    window.addEventListener('keydown', event => {
        if (isCommandShortcut(event)) {
            Object.defineProperty(event, 'ctrlKey', { value: true });
        }
    }, true);
}

/**
 * A shortcut as it is shown: "Ctrl + S" is "Cmd + S" on macOS
 * @param {string} text
 */
export function shortcutLabel (text) {
    const key = text.split('+').pop() || '';
    return appInfo.platform !== 'darwin' || SYSTEM_KEYS.includes(key.trim().toLowerCase())
        ? text
        : text.replace('Ctrl', 'Cmd');
}
