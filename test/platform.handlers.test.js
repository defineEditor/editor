import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { appInfo } from 'platform/appInfo.js';
import { setFsBackend } from 'platform/fs.js';
import { ipcRenderer } from 'platform/report.js';
import { initStores, Store } from 'platform/store.js';
import { currentWindow } from 'platform/window.js';
import { registerHandlers } from '../app/main/webview.js';
import { decrypt, encrypt } from 'utils/encryptDecrypt.js';
import { loadSyntheticOdm } from './helpers/define.js';
import { createMemoryFs } from './helpers/memoryFs.js';

vi.mock('platform/window.js', () => ({
    currentWindow: { setTitle: vi.fn(), destroy: vi.fn(), onCloseRequested: vi.fn() },
    openReviewWindow: vi.fn(),
    takeReviewData: vi.fn(),
}));

const next = channel => new Promise(resolve => ipcRenderer.once(channel, (event, ...args) => resolve(args)));
const settled = () => new Promise(resolve => setTimeout(resolve, 20));

describe('handlers running in the webview', () => {
    let memory, odm, snackbars, shouldClose;

    beforeAll(async () => {
        odm = await loadSyntheticOdm();
        appInfo.dataDir = '/data';
        appInfo.version = '9.9.9-test';
        appInfo.userName = 'tester';
        ipcRenderer.on('snackbar', (event, data) => snackbars.push(data));
        await registerHandlers();
        [[shouldClose]] = vi.mocked(currentWindow.onCloseRequested).mock.calls;
    });

    beforeEach(async () => {
        snackbars = [];
        vi.mocked(currentWindow.destroy).mockClear();
        memory = createMemoryFs();
        setFsBackend(memory.backend);
        await initStores({ directory: '/data', names: ['state'] });
    });

    const defineObject = () => ({ defineId: 'D1', odm, tabs: { currentTab: 2 }, studyId: 'S1' });

    it('writes a nogz file and loads the same content', async () => {
        const written = next('writeDefineObjectFinished');
        ipcRenderer.send('writeDefineObject', defineObject());
        expect(await written).toEqual(['D1']);
        expect([...memory.files.keys()]).toEqual(['/data/defines/D1.nogz']);

        const loaded = next('loadDefineObjectToRender');
        ipcRenderer.send('loadDefineObject', 'D1', 'initialLoad');
        const [data, id] = await loaded;
        expect(id).toBe('initialLoad');
        expect(data.odm).toEqual(JSON.parse(JSON.stringify(odm)));
        expect(data.tabs).toEqual({ currentTab: 2 });
        expect(data.info).toMatchObject({ appVersion: '9.9.9-test', userName: 'tester', defineId: 'D1', studyId: 'S1' });
    });

    it('does not confirm a failed write and keeps the previous file', async () => {
        const written = next('writeDefineObjectFinished');
        ipcRenderer.send('writeDefineObject', defineObject());
        await written;
        const before = memory.files.get('/data/defines/D1.nogz');

        memory.failures.rename = 'disk full';
        const confirmed = vi.fn();
        ipcRenderer.once('writeDefineObjectFinished', confirmed);
        ipcRenderer.send('writeDefineObject', defineObject());
        await vi.waitFor(() => expect(snackbars).toHaveLength(1));
        expect(snackbars[0]).toMatchObject({ type: 'error', message: expect.stringContaining('disk full') });
        expect(confirmed).not.toHaveBeenCalled();
        expect(ipcRenderer.listenerCount('writeDefineObjectFinished')).toBe(0);
        expect([...memory.files.values()]).toEqual([before]);
    });

    it('asks the app before closing and closes only after confirmation', async () => {
        // No app to ask
        expect(shouldClose()).toBe(true);
        const quit = vi.fn();
        ipcRenderer.on('quit', quit);
        expect(shouldClose()).toBe(false);
        ipcRenderer.send('appQuit');
        await vi.waitFor(() => expect(quit).toHaveBeenCalledTimes(2));
        expect(currentWindow.destroy).not.toHaveBeenCalled();
        ipcRenderer.send('quitConfirmed');
        await vi.waitFor(() => expect(currentWindow.destroy).toHaveBeenCalledTimes(1));
        ipcRenderer.removeListener('quit', quit);
    });

    it('stays open when the state cannot be saved', async () => {
        memory.failures.writeTextFile = 'disk full';
        new Store({ name: 'state' }).set({ a: 1 });
        ipcRenderer.send('quitConfirmed');
        await settled();
        expect(currentWindow.destroy).not.toHaveBeenCalled();
        expect(snackbars.map(snackbar => snackbar.message).join()).toContain('quitConfirmed failed');
    });

    it('has a handler for every channel the app sends to', () => {
        const app = fileURLToPath(new URL('../app/', import.meta.url));
        const directories = ['actions', 'components', 'core', 'editors', 'formatters', 'tabs', 'utils'];
        const channels = directories
            .flatMap(directory => readdirSync(app + directory, { recursive: true }).map(file => `${app}${directory}/${file}`))
            .filter(file => file.endsWith('.js'))
            .flatMap(file => [...readFileSync(file, 'utf8').matchAll(/ipcRenderer\.send\('(\w+)'/g)].map(match => match[1]));
        expect(channels.length).toBeGreaterThan(20);
        // reviewWindowGetData is only registered in review windows
        const missing = [...new Set(channels)].filter(channel => channel !== 'reviewWindowGetData' && ipcRenderer.listenerCount(channel) === 0);
        expect(missing).toEqual([]);
    });

    it('runs no handler which needs Electron', () => {
        const main = fileURLToPath(new URL('../app/main/', import.meta.url));
        const imports = file => [...readFileSync(main + file, 'utf8').matchAll(/^import [^;]*?from '([^']+)';/gm)].map(match => match[1]);
        const handlers = imports('webview.js').filter(name => name.startsWith('./')).map(name => name.slice(2));
        expect(handlers).toContain('findInPage.js');
        expect(['webview.js', ...handlers].filter(file => imports(file).includes('electron'))).toEqual([]);
    });

    it('keeps credentials for the session only', () => {
        const token = encrypt('secret');
        expect(token).not.toContain('secret');
        expect(decrypt(token)).toBe('secret');
        expect(encrypt('')).toBe('');
        // Ciphertext stored by earlier versions
        expect(decrypt('0123456789abcdef0123456789abcdef:0123456789abcdef')).toBe('');
        expect(decrypt(undefined)).toBe('');
    });
});
