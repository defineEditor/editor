import { afterEach, describe, expect, it } from 'vitest';
import { appInfo } from '../app/platform/appInfo.js';
import { isCommandShortcut, shortcutLabel } from '../app/platform/shortcuts.js';

const press = (key, options = {}) => ({ key, metaKey: true, ctrlKey: false, target: null, ...options });

describe('shortcuts', () => {
    const { platform } = appInfo;
    afterEach(() => { appInfo.platform = platform; });

    it('take Cmd for Ctrl on macOS only', () => {
        appInfo.platform = 'linux';
        expect(isCommandShortcut(press('s'))).toBe(false);
        expect(shortcutLabel('Ctrl + S')).toBe('Ctrl + S');
        appInfo.platform = 'darwin';
        expect(isCommandShortcut(press('s'))).toBe(true);
        expect(isCommandShortcut(press('s', { metaKey: false }))).toBe(false);
        expect(shortcutLabel('Shift + Ctrl + F')).toBe('Shift + Cmd + F');
        expect(shortcutLabel('F11')).toBe('F11');
    });

    it('leave the shortcuts of macOS alone', () => {
        appInfo.platform = 'darwin';
        ['h', 'M', 'q', 'w', '`'].forEach(key => expect(isCommandShortcut(press(key))).toBe(false));
        expect(shortcutLabel('Ctrl + M')).toBe('Ctrl + M');
        expect(shortcutLabel('Ctrl + `')).toBe('Ctrl + `');
    });

    it('leave editing to the rich text editor', () => {
        appInfo.platform = 'darwin';
        const target = { isContentEditable: true };
        expect(isCommandShortcut(press('z', { target }))).toBe(false);
        expect(isCommandShortcut(press('s', { target }))).toBe(true);
        expect(isCommandShortcut(press('z', { target: { isContentEditable: false } }))).toBe(true);
    });
});
