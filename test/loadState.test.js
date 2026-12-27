import { describe, expect, it, vi } from 'vitest';
import loadState from 'utils/loadState.js';

// electron-store reads JSON files from the user data directory
const stored = vi.hoisted(() => ({ state: {} }));
vi.mock('electron-store', () => ({
    default: class {
        constructor ({ name }) { this.name = name; }
        get () { return this.name === 'state' ? JSON.parse(JSON.stringify(stored.state)) : {}; }
    },
}));

// The build (babel-plugin-add-module-exports) exposes the default export's keys as named imports
vi.mock('constants/initialValues.js', async importOriginal => {
    const { default: initialValues } = await importOriginal();
    return { ...initialValues, default: initialValues };
});

describe('loadState', () => {
    it('loads a state saved with the removed in-app update settings', () => {
        stored.state = {
            settings: { general: { checkForUpdates: false, userName: 'tester' } },
            ui: {
                main: { currentPage: 'settings', updateInfo: { version: '9.9.9', releaseNotes: 'notes' } },
                modal: { type: ['UPDATE_APPLICATION'], props: {} },
            },
        };

        const state = loadState();

        expect(state.settings.general.userName).toBe('tester');
        expect(state.settings.general.disableAnimations).toBe(false);
        // A saved update dialog must not be restored, its component no longer exists
        expect(state.ui.modal.type).toEqual([]);
    });
});
