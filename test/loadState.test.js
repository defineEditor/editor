import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import loadState from 'utils/loadState.js';
import { initStores } from 'platform/store.js';

describe('loadState', () => {
    it('replaces the removed PDFium viewer of old settings', async () => {
        const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'define-state-'));
        const stored = { settings: { general: { pdfViewer: 'PDFium', userName: 'tester' } } };
        fs.writeFileSync(path.join(directory, 'state.json'), JSON.stringify(stored));
        await initStores({ directory, names: ['state', 'stdConstantExtensions'] });

        const state = loadState();
        fs.rmSync(directory, { recursive: true, force: true });

        expect(state.settings.general.pdfViewer).toBe('PDF.js');
        expect(state.settings.general.userName).toBe('tester');
    });

    it('loads a state saved with the removed in-app update settings', async () => {
        const stored = {
            settings: { general: { checkForUpdates: false, userName: 'tester' } },
            ui: {
                main: { currentPage: 'settings', updateInfo: { version: '9.9.9', releaseNotes: 'notes' } },
                modal: { type: ['UPDATE_APPLICATION'], props: {} },
            },
        };
        const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'define-state-'));
        fs.writeFileSync(path.join(directory, 'state.json'), JSON.stringify(stored));
        await initStores({ directory, names: ['state', 'stdConstantExtensions'] });

        const state = loadState();
        fs.rmSync(directory, { recursive: true, force: true });

        expect(state.settings.general.userName).toBe('tester');
        expect(state.settings.general.disableAnimations).toBe(false);
        expect(state.settings.general.appearance).toBe('system');
        // A saved update dialog must not be restored, its component no longer exists
        expect(state.ui.modal.type).toEqual([]);
    });
});
