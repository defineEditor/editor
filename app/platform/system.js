// @ts-check
// shell.openExternal and clipboard
import { invoke } from '@tauri-apps/api/core';
import { readText, writeText } from '@tauri-apps/plugin-clipboard-manager';
import { report } from './report.js';

const allowedProtocols = ['http:', 'https:', 'mailto:'];

export const shell = {
    async openExternal (url) {
        try {
            if (!allowedProtocols.includes(new URL(url).protocol)) {
                throw new Error('Only web and e-mail links can be opened');
            }
            await invoke('open_link', { url });
        } catch (error) {
            report(`Could not open ${url}: ${error.message || error}`, error);
        }
    },
};

export const clipboard = {
    async writeText (text) {
        try {
            await writeText(text);
        } catch (error) {
            report(`Could not copy to the clipboard: ${error.message || error}`, error);
        }
    },
    // Asynchronous, unlike Electron's
    async readText () {
        try {
            return await readText();
        } catch (error) {
            report(`Could not read the clipboard: ${error.message || error}`, error);
            return '';
        }
    },
};
