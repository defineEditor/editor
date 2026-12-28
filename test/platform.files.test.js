/* global Response */
// Handlers which read and write files, over the in-memory fs. All data here is synthetic.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import Jszip from 'jszip';
import xlsx from 'xlsx-populate';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { appInfo } from 'platform/appInfo.js';
import { setFsBackend } from 'platform/fs.js';
import { createReadStream } from 'platform/xportFs.js';
import { ipcRenderer } from 'platform/report.js';
import { initStores, Store } from 'platform/store.js';
import { recoverDataFiles } from 'platform/restore.js';
import { dialog } from 'platform/dialog.js';
import {
    copyOldData, exportDocument, openDocumentFile, restartApp, showDocument, showPreview, writeStylesheet, writeUserFile,
} from 'platform/native.js';
import { registerHandlers } from '../app/main/webview.js';
import { loadSyntheticOdm } from './helpers/define.js';
import { createMemoryFs } from './helpers/memoryFs.js';
import { buildXpt } from './helpers/xpt.js';

vi.mock('platform/window.js', () => ({
    currentWindow: { setTitle: vi.fn(), destroy: vi.fn(), onCloseRequested: vi.fn() },
    openReviewWindow: vi.fn(),
    takeReviewData: vi.fn(),
}));
vi.mock('platform/dialog.js', () => ({
    dialog: { showOpenDialog: vi.fn(), showSaveDialog: vi.fn(), showMessageBox: vi.fn() },
}));
vi.mock('platform/native.js', () => ({
    writeUserFile: vi.fn(),
    writeStylesheet: vi.fn(),
    openDocumentFile: vi.fn(),
    restartApp: vi.fn(),
    showPreview: vi.fn(),
    exportDocument: vi.fn(),
    showDocument: vi.fn(),
    findOldData: vi.fn(),
    copyOldData: vi.fn(),
}));

const next = channel => new Promise(resolve => ipcRenderer.once(channel, (event, ...args) => resolve(args)));
const settled = () => new Promise(resolve => setTimeout(resolve, 30));
const send = async (channel, reply, ...args) => {
    const result = next(reply);
    ipcRenderer.send(channel, ...args);
    return result;
};
const encode = text => new TextEncoder().encode(text);
const zipOf = async entries => {
    const zip = new Jszip();
    Object.entries(entries).forEach(([name, content]) => zip.file(name, content));
    return zip.generateAsync({ type: 'uint8array' });
};
const unzip = async data => {
    const zip = await new Jszip().loadAsync(data);
    const result = {};
    for (const file of Object.values(zip.files).filter(entry => !entry.dir)) {
        result[file.name] = await file.async('string');
    }
    return result;
};
const saveTo = filePath => dialog.showSaveDialog.mockResolvedValueOnce({ canceled: false, filePath });
const open = (...filePaths) => dialog.showOpenDialog.mockResolvedValueOnce({ canceled: false, filePaths });
const forbiddenError = () => Object.assign(new Error('forbidden path'), { code: 'EFORBIDDEN' });

let memory, odm, snackbars;

beforeAll(async () => {
    odm = await loadSyntheticOdm();
    appInfo.dataDir = '/data';
    appInfo.version = '9.9.9-test';
    ipcRenderer.on('snackbar', (event, data) => snackbars.push(data));
    await registerHandlers();
});

beforeEach(async () => {
    await settled();
    snackbars = [];
    vi.resetAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    dialog.showSaveDialog.mockResolvedValue({ canceled: true });
    dialog.showOpenDialog.mockResolvedValue({ canceled: true, filePaths: [] });
    dialog.showMessageBox.mockResolvedValue({ response: 0 });
    memory = createMemoryFs();
    setFsBackend(memory.backend);
    // The command writes atomically: a failure leaves no trace
    writeUserFile.mockImplementation(async (file, data) => {
        if (memory.access.forbidden(file)) {
            throw forbiddenError();
        }
        if (memory.failures.userWrite) {
            throw new Error(memory.failures.userWrite);
        }
        memory.files.set(file, typeof data === 'string' ? encode(data) : new Uint8Array(data));
    });
    await initStores({ directory: '/data', names: ['state'] });
});

describe('saving Define-XML', () => {
    const data = () => ({ defineId: 'D1', odm: { ...odm, stylesheetLocation: './define2-0.xsl' }, originalOdm: odm });
    const options = formats => ({ pathToFile: '/user/define.xml', saveDefineXmlFormats: formats, addStylesheet: true });

    it('writes all formats and only then marks the define saved', async () => {
        expect(await send('saveDefine', 'defineSaved', data(), options(['xml', 'nogz']))).toEqual(['D1']);
        expect(memory.text('/user/define.xml')).toContain('<?xml-stylesheet type="text/xsl" href="./define2-0.xsl"?>');
        expect(JSON.parse((await unzip(memory.files.get('/user/define.nogz')))['info.json']).appVersion).toBe('9.9.9-test');
        expect(writeStylesheet).toHaveBeenCalledWith('/user/define.xml', './define2-0.xsl');
        expect(dialog.showSaveDialog).not.toHaveBeenCalled();
    });

    it('does not mark it saved when writing fails', async () => {
        memory.failures.userWrite = 'disk full';
        expect(await send('saveDefine', 'defineSaved', data(), options(['xml']))).toEqual([undefined]);
        await settled();
        expect(snackbars.map(s => s.message).join()).toContain('disk full');
        expect(memory.files.size).toBe(0);
        expect(writeStylesheet).not.toHaveBeenCalled();
    });

    it('asks for a path without access, and does not mark it saved when cancelled', async () => {
        memory.access.forbidden = file => file.startsWith('/user/');
        expect(await send('saveDefine', 'defineSaved', data(), options(['xml']))).toEqual([undefined]);
        expect(dialog.showSaveDialog).toHaveBeenCalledWith(expect.objectContaining({ defaultPath: '/user/define.xml' }));

        saveTo('/granted/define.xml');
        expect(await send('saveDefine', 'defineSaved', data(), options(['xml']))).toEqual(['D1']);
        expect([...memory.files.keys()]).toEqual(['/granted/define.xml']);
    });

    it('writes HTML and PDF through the stylesheet, and reports a saved define only if all were written', async () => {
        appInfo.platform = 'linux';
        expect(await send('saveDefine', 'defineSaved', data(), options(['xml', 'html', 'pdf']))).toEqual(['D1']);
        expect(exportDocument.mock.calls.map(call => call[0])).toEqual(['/user/define.html', '/user/define.pdf']);
        expect(exportDocument.mock.calls[0][1]).toContain('<ODM');
        expect(exportDocument.mock.calls[0][2]).toBe('./define2-0.xsl');
        await settled();
        expect(snackbars.map(snackbar => snackbar.message)).toEqual(['File and state were saved. PDF files created on Linux do not contain links.']);

        exportDocument.mockRejectedValueOnce(new Error('printing failed'));
        expect(await send('saveDefine', 'defineSaved', data(), options(['html', 'xml']))).toEqual([undefined]);

        exportDocument.mockRejectedValueOnce(forbiddenError());
        expect(await send('saveDefine', 'defineSaved', data(), options(['pdf']))).toEqual([undefined]);
        saveTo('/granted/define.pdf');
        exportDocument.mockRejectedValueOnce(forbiddenError());
        expect(await send('saveDefine', 'defineSaved', data(), options(['pdf']))).toEqual(['D1']);
        expect(exportDocument.mock.calls.at(-1)[0]).toBe('/granted/define.pdf');
    });

    it('releases the caller when there is nothing to save', async () => {
        expect(await send('saveDefine', 'defineSaved', data(), options([]))).toEqual([undefined]);
    });

    it('keeps the saved file when only the stylesheet fails', async () => {
        writeStylesheet.mockRejectedValue(new Error('bad location'));
        expect(await send('saveDefine', 'defineSaved', data(), options(['xml']))).toEqual(['D1']);
        await settled();
        expect(snackbars[0].message).toContain('stylesheet was not copied');
    });

    it('saves as HTML', async () => {
        saveTo('/user/define.html');
        expect(await saveAs()).toEqual(['/user/define.html']);
        expect(exportDocument).toHaveBeenCalledWith('/user/define.html', expect.stringContaining('<ODM'), './define2-0.xsl');
    });

    const saveAs = () => send('saveAs', 'fileSavedAs', { ...data(), studyId: 'S1' }, { odm, defineId: 'D1', studyId: 'S1' }, { pathToLastFile: '/user' });

    it('saves as XML or NOGZ', async () => {
        saveTo('/user/other');
        expect(await saveAs()).toEqual(['/user/other.xml']);
        const [{ filters, defaultPath }] = dialog.showSaveDialog.mock.calls[0];
        expect(filters.map(filter => filter.extensions[0])).toEqual(['xml', 'html', 'pdf', 'nogz']);
        expect(defaultPath).toBe('/user/define.xml');
        expect(memory.text('/user/other.xml')).toContain('<ODM');

        saveTo('/user/copy.nogz');
        expect(await saveAs()).toEqual(['/user/copy.nogz']);
        expect(JSON.parse((await unzip(memory.files.get('/user/copy.nogz')))['info.json']).studyId).toBe('S1');
    });

    it('says after Save As that a PDF made on Linux has no links', async () => {
        appInfo.platform = 'linux';
        saveTo('/user/define.pdf');
        expect(await saveAs()).toEqual(['/user/define.pdf']);
        await settled();
        expect(snackbars.map(snackbar => snackbar.message)).toEqual(['File saved to /user/define.pdf. PDF files created on Linux do not contain links.']);
    });

    it('replies with cancelled after a cancelled or failed Save As', async () => {
        expect(await saveAs()).toEqual(['_cancelled_']);
        memory.failures.userWrite = 'disk full';
        saveTo('/user/define.xml');
        expect(await saveAs()).toEqual(['_cancelled_']);
        exportDocument.mockRejectedValueOnce(new Error('malformed'));
        saveTo('/user/define.html');
        expect(await saveAs()).toEqual(['_cancelled_']);
        expect(memory.files.size).toBe(0);
    });
});

describe('review comments', () => {
    const panel = data => ({ panelStats: { count: data.length, resolvedCount: 0 }, data });
    const exportData = () => ({
        standards: panel([{ sourceParts: ['ST'], author: 'synthetic', text: 'A comment', resolvedFlag: 'No' }]),
        itemGroups: panel([]),
        itemDefs: panel([]),
        codeLists: panel([]),
        resultDisplays: panel([]),
        analysisResults: panel([]),
        allComments: { data: [{ id: 'C1', author: 'synthetic', text: 'A comment', reviewCommentOids: [], sources: {} }] },
    });
    const template = () => vi.stubGlobal('fetch', vi.fn(async () =>
        new Response(readFileSync(new URL('../app/static/templates/reviewCommentsTemplate.xlsx', import.meta.url)))));

    it('fills the template and adds the extension', async () => {
        template();
        saveTo('/user/comments');
        ipcRenderer.send('exportReviewComments', exportData());
        await vi.waitFor(() => expect(memory.files.has('/user/comments.xlsx')).toBe(true), { timeout: 10000 });
        const workbook = await xlsx.fromDataAsync(Buffer.from(memory.files.get('/user/comments.xlsx')));
        expect(workbook.sheet('Standards').cell('A2').value()).toBe('ST');
        expect(workbook.sheet('All Comments').cell('A2').value()).toBe('C1');
        vi.unstubAllGlobals();
    });

    it('writes nothing when cancelled and reports a failure', async () => {
        template();
        ipcRenderer.send('exportReviewComments', exportData());
        await settled();
        expect(memory.files.size).toBe(0);
        memory.failures.userWrite = 'disk full';
        saveTo('/user/comments.xlsx');
        ipcRenderer.send('exportReviewComments', exportData());
        await vi.waitFor(() => expect(snackbars.map(s => s.message).join()).toContain('disk full'), { timeout: 10000 });
        vi.unstubAllGlobals();
    });
});

describe('study export and import', () => {
    const study = { id: 'S1', name: 'Synthetic', defineIds: ['D1'] };
    const exportObject = () => ({ study: { ...study }, defines: { D1: { id: 'D1' } } });
    const addDefine = async () => memory.files.set('/data/defines/D1.nogz', await zipOf({ 'odm.json': '{"defineId":"D1"}' }));
    const importStudy = (defineIds = []) => send('importStudy', 'importedStudyData', { studyId: 'S2', defineIds });

    it('exports and imports a study, renaming used IDs', async () => {
        await addDefine();
        saveTo('/user/study.stgz');
        ipcRenderer.send('exportStudy', exportObject());
        await vi.waitFor(() => expect(memory.files.has('/user/study.stgz')).toBe(true));

        open('/user/study.stgz');
        const [data, error] = await importStudy(['D1']);
        expect(error).toBeUndefined();
        const [newId] = data.study.defineIds;
        expect(newId).not.toBe('D1');
        expect(data.study.id).toBe('S2');
        expect(data.defines[newId]).toEqual({ id: newId });
        expect(JSON.parse((await unzip(memory.files.get(`/data/defines/${newId}.nogz`)))['odm.json']).defineId).toBe(newId);
    });

    it('does not export an incomplete study', async () => {
        saveTo('/user/study.stgz');
        ipcRenderer.send('exportStudy', exportObject());
        await vi.waitFor(() => expect(dialog.showMessageBox).toHaveBeenCalled());
        await settled();
        expect(dialog.showSaveDialog).not.toHaveBeenCalled();
    });

    it('releases the caller on cancel', async () => {
        expect(await importStudy()).toEqual([]);
    });

    it.each(['../../escape', '..\\..\\escape', '/etc/passwd', 'C:evil', 'CON'])('rejects the define ID %s', async (id) => {
        memory.files.set('/user/bad.stgz', await zipOf({
            'study.json': JSON.stringify({ id: 'S1', defineIds: ['D1', id] }),
            'defines.json': JSON.stringify({ D1: { data: { odm: {} } }, [id]: { data: { odm: {} } } }),
        }));
        open('/user/bad.stgz');
        const [data, error] = await importStudy();
        expect(data).toEqual({});
        expect(error).toContain('Invalid Define ID');
        expect([...memory.files.keys()]).toEqual(['/user/bad.stgz']);
    });

    it('removes the already written defines when a write fails', async () => {
        memory.files.set('/user/two.stgz', await zipOf({
            'study.json': JSON.stringify({ id: 'S1', defineIds: ['D1', 'D2'] }),
            'defines.json': JSON.stringify({ D1: { data: { odm: {} } }, D2: { data: { odm: {} } } }),
        }));
        memory.failures.rename = from => from.includes('D2') && 'disk full';
        open('/user/two.stgz');
        const [, error] = await importStudy();
        expect(error).toContain('disk full');
        expect([...memory.files.keys()]).toEqual(['/user/two.stgz']);
    });
});

describe('deleting files', () => {
    it('removes stored terminology only', async () => {
        memory.files.set('/data/controlledTerminology/a.zip', encode('a'));
        memory.files.set('/data/state.json', encode('{}'));
        memory.files.set('/user/b.zip', encode('b'));
        ipcRenderer.send('deleteFiles', ['/data/controlledTerminology/a.zip', '/data/controlledTerminology/../state.json', '/user/b.zip']);
        await vi.waitFor(() => expect(snackbars).toHaveLength(1));
        expect([...memory.files.keys()].sort()).toEqual(['/data/state.json', '/user/b.zip']);
    });
});

describe('backups', () => {
    const settings = { backupFolder: '/backup', numBackups: 3, backupControlledTerminology: true };
    const electronBackup = new Uint8Array(readFileSync(new URL('./fixtures/synthetic-electron-backup.zip', import.meta.url)));
    const state = {
        studies: { allIds: ['S9'], byId: { S9: { id: 'S9', defineIds: ['D9'] } } },
        defines: { allIds: ['D9'], byId: { D9: { id: 'D9' } } },
        controlledTerminology: { allIds: [], byId: {} },
    };
    const current = () => {
        memory.files.set('/data/state.json', encode(JSON.stringify(state)));
        memory.files.set('/data/defines/D9.nogz', encode('current define'));
        memory.files.set('/data/controlledTerminology/old.zip', encode('current ct'));
    };
    const snapshot = () => Object.fromEntries([...memory.files]
        .filter(([name]) => name.startsWith('/data/') && !name.startsWith('/data/restore-'))
        .map(([name]) => [name, memory.text(name)])
        .sort(([a], [b]) => a.localeCompare(b)));
    const load = async (content) => {
        memory.files.set('/user/backup.zip', content);
        open('/user/backup.zip');
        ipcRenderer.send('loadBackup', settings);
        await vi.waitFor(() => expect(restartApp.mock.calls.length + snackbars.length).toBeGreaterThan(0));
    };

    it('makes a backup in the old layout and restores it', async () => {
        current();
        memory.files.set('/data/defines/D9.nogz.abc.tmp', encode('leftover'));
        saveTo('/user/full');
        ipcRenderer.send('makeBackup', settings);
        await vi.waitFor(() => expect(snackbars[0]).toMatchObject({ type: 'success' }));
        const backup = memory.files.get('/user/full.zip');
        expect(Object.keys(await unzip(backup)).sort()).toEqual(['controlledTerminology/old.zip', 'state.json', 'studies/D9.nogz']);

        snackbars = [];
        memory.files.delete('/data/defines/D9.nogz.abc.tmp');
        const before = snapshot();
        memory.files.set('/data/defines/D9.nogz', encode('changed'));
        await load(backup);
        expect(snackbars).toEqual([]);
        expect(restartApp).toHaveBeenCalledTimes(1);
        expect(snapshot()).toEqual(before);
        expect([...memory.files.keys()].filter(name => name.includes('restore'))).toEqual([]);
    });

    it('does not report a failed or cancelled backup as made', async () => {
        current();
        ipcRenderer.send('makeBackup', settings);
        await settled();
        expect(snackbars).toEqual([]);
        memory.failures.userWrite = 'disk full';
        saveTo('/user/full.zip');
        ipcRenderer.send('makeBackup', settings);
        await vi.waitFor(() => expect(snackbars).toHaveLength(1));
        expect(snackbars[0]).toMatchObject({ type: 'error', message: expect.stringContaining('disk full') });
    });

    it('loads a backup made by the Electron app', async () => {
        current();
        await load(electronBackup);
        expect(snackbars).toEqual([]);
        expect(restartApp).toHaveBeenCalled();
        const files = snapshot();
        expect(Object.keys(files)).toEqual([
            '/data/controlledTerminology/ct1.zip', '/data/defines/D1.nogz', '/data/state.json', '/data/stdConstantExtensions.json',
        ]);
        const restored = JSON.parse(files['/data/state.json']);
        expect(restored.controlledTerminology.byId.CT1.pathToFile).toBe('/data/controlledTerminology/ct1.zip');
        expect(restored.studies.byId.S1.defineIds).toEqual(['D1']);
    });

    it('stops later writes of the running application once restored', async () => {
        current();
        await load(electronBackup);
        new Store({ name: 'state' }).set({ stale: true });
        await settled();
        expect(memory.text('/data/state.json')).not.toContain('stale');
    });

    it.each([
        '../evil', 'studies/../state.json', 'studies/../../evil', '/etc/passwd', 'studies/a/b',
        'studies\\..\\evil', 'studies/..\\evil', 'studies/C:evil', 'other.json',
    ])('rejects an archive with the entry %s without touching anything', async (name) => {
        current();
        const before = snapshot();
        await load(await zipOf({ 'state.json': JSON.stringify(state), [name]: 'x' }));
        expect(snackbars[0].message).toContain('Invalid backup file');
        expect(snapshot()).toEqual(before);
        expect(restartApp).not.toHaveBeenCalled();
    });

    it.each([
        ['not a zip', async () => encode('garbage')],
        ['no state', () => zipOf({ 'studies/D1.nogz': 'x' })],
        ['a damaged state', () => zipOf({ 'state.json': '{' })],
        ['an incomplete state', () => zipOf({ 'state.json': '{}' })],
    ])('rejects an archive with %s', async (_, content) => {
        current();
        const before = snapshot();
        await load(await content());
        expect(snackbars[0].type).toBe('error');
        expect(snapshot()).toEqual(before);
        expect(restartApp).not.toHaveBeenCalled();
    });

    it('puts the current data back when replacing fails midway, and writes again', async () => {
        current();
        const before = snapshot();
        memory.failures.rename = (from) => from === '/data/restore-new/state.json' && 'disk full';
        await load(electronBackup);
        expect(snackbars[0].message).toContain('disk full');
        expect(snapshot()).toEqual(before);
        expect(restartApp).not.toHaveBeenCalled();
        new Store({ name: 'state' }).set({ kept: true });
        await vi.waitFor(() => expect(memory.text('/data/state.json')).toContain('kept'));
    });

    it('recovers a replacement which was interrupted', async () => {
        current();
        const before = snapshot();
        // As left by a crash after the defines were replaced and the old state moved aside
        const journal = [{ name: 'defines', existed: true }, { name: 'state.json', existed: true }, { name: 'stdConstantExtensions.json', existed: false }];
        memory.files.set('/data/restore-journal.json', encode(JSON.stringify(journal)));
        const aside = async (from, to) => memory.backend.rename(from, to);
        await aside('/data/defines', '/data/restore-previous/defines');
        memory.files.set('/data/defines/D1.nogz', encode('new'));
        await aside('/data/state.json', '/data/restore-previous/state.json');
        memory.files.set('/data/restore-new/state.json', encode('new'));
        memory.files.set('/data/stdConstantExtensions.json', encode('new'));
        expect(await recoverDataFiles('/data')).toBe(true);
        expect(snapshot()).toEqual(before);
        expect(await recoverDataFiles('/data')).toBe(false);
    });

    describe('copying the data of the previous version', () => {
        const oldCt = 'C:\\Users\\Ž\\AppData\\Roaming\\Visual Define-XML Editor\\controlledTerminology\\ct1.zip';
        const oldState = {
            studies: { allIds: ['S1'], byId: { S1: { id: 'S1', defineIds: ['D1', 'D2'] } } },
            defines: { allIds: ['D1', 'D2'], byId: { D1: { id: 'D1' }, D2: { id: 'D2' } } },
            controlledTerminology: { allIds: ['CT1'], byId: { CT1: { id: 'CT1', pathToFile: oldCt } } },
            settings: {
                cdiscLibrary: { enableCdiscLibrary: true, username: 'u', password: 'p', apiKey: 'k', baseUrl: 'b' },
                general: { controlledTerminologyLocation: '/user/CT' },
            },
            ui: { main: { currentPage: 'editor', currentDefineId: 'D2', sampleStudyCopied: true } },
        };
        // Stands in for the command which copies into the staging folder
        const copied = (files) => copyOldData.mockImplementation(async () => {
            Object.entries(files).forEach(([name, content]) => memory.files.set('/data/restore-new/' + name, encode(content)));
            return [...new Set(['defines', ...Object.keys(files).map(name => name.split('/')[0])])];
        });
        const run = async () => {
            ipcRenderer.send('importOldData');
            await vi.waitFor(() => expect(restartApp.mock.calls.length + dialog.showMessageBox.mock.calls.length).toBeGreaterThan(0));
            await settled();
        };

        it('replaces the data, without credentials, and tells what is missing', async () => {
            current();
            copied({ 'state.json': JSON.stringify(oldState), 'defines/D1.nogz': 'old', 'controlledTerminology/ct1.zip': 'ct' });
            await run();
            expect(dialog.showMessageBox.mock.calls[0][0].message).toContain('1 Define-XML document and 0 terminology packages');
            expect(restartApp).toHaveBeenCalledTimes(1);
            const files = snapshot();
            expect(Object.keys(files)).toEqual([
                '/data/controlledTerminology/ct1.zip', '/data/defines/D1.nogz', '/data/state.json',
            ]);
            const state = JSON.parse(files['/data/state.json']);
            expect(state.settings.cdiscLibrary).toEqual({ enableCdiscLibrary: true, baseUrl: 'b' });
            expect(state.settings.general.controlledTerminologyLocation).toBe('/user/CT');
            expect(state.controlledTerminology.byId.CT1.pathToFile).toBe('/data/controlledTerminology/ct1.zip');
            expect(state.studies.byId.S1.defineIds).toEqual(['D1']);
            expect(state.ui.main).toEqual({
                currentPage: 'studies', currentDefineId: '', currentStudyId: '', sampleStudyCopied: true, oldDataAnswered: true,
            });
            new Store({ name: 'state' }).set({ stale: true });
            await settled();
            expect(memory.text('/data/state.json')).not.toContain('stale');
        });

        it.each([
            ['the state is damaged', () => copied({ 'state.json': '{' })],
            ['the state is incomplete', () => copied({ 'state.json': '{}' })],
            ['copying fails', () => copyOldData.mockRejectedValue(new Error('there is not enough free disk space'))],
            ['replacing fails', () => {
                copied({ 'state.json': JSON.stringify(oldState) });
                memory.failures.rename = from => from === '/data/restore-new/state.json' && 'disk full';
            }],
        ])('changes nothing when %s', async (_, arrange) => {
            current();
            const before = snapshot();
            arrange();
            await run();
            expect(dialog.showMessageBox.mock.calls[0][0]).toMatchObject({
                type: 'error', message: expect.stringContaining('Nothing was changed'),
            });
            expect(restartApp).not.toHaveBeenCalled();
            expect(snapshot()).toEqual(before);
            expect([...memory.files.keys()].filter(name => name.includes('restore'))).toEqual([]);
            new Store({ name: 'state' }).set({ kept: true });
            await vi.waitFor(() => expect(memory.text('/data/state.json')).toContain('kept'));
        });
    });

    it('does nothing when the user does not confirm', async () => {
        dialog.showMessageBox.mockResolvedValue({ response: 1 });
        ipcRenderer.send('loadBackup', settings);
        await settled();
        expect(dialog.showOpenDialog).not.toHaveBeenCalled();
    });

    it('rotates automatic backups', async () => {
        current();
        memory.directories.add('/backup');
        for (let i = 0; i < 4; i++) {
            memory.files.set('/data/defines/D9.nogz', encode('version ' + i));
            await send('autoBackup', 'backupFinished', settings);
        }
        const backups = [...memory.files.keys()].filter(name => name.startsWith('/backup/')).sort();
        expect(backups).toEqual(['/backup/backup.0.zip', '/backup/backup.1.zip', '/backup/backup.2.zip']);
        expect((await unzip(memory.files.get('/backup/backup.0.zip')))['studies/D9.nogz']).toBe('version 3');
        expect((await unzip(memory.files.get('/backup/backup.2.zip')))['studies/D9.nogz']).toBe('version 1');
    });

    it('keeps the old backups when the new one cannot be written', async () => {
        current();
        memory.directories.add('/backup');
        memory.files.set('/backup/backup.0.zip', encode('previous'));
        memory.failures.userWrite = 'disk full';
        const finished = vi.fn();
        ipcRenderer.once('backupFinished', finished);
        ipcRenderer.send('autoBackup', settings);
        await vi.waitFor(() => expect(snackbars).toHaveLength(1));
        expect(finished).not.toHaveBeenCalled();
        expect(memory.text('/backup/backup.0.zip')).toBe('previous');
        ipcRenderer.removeListener('backupFinished', finished);
    });

    it('asks for a backup folder without access', async () => {
        current();
        memory.access.forbidden = file => file.startsWith('/backup');
        const finished = vi.fn();
        ipcRenderer.once('backupFinished', finished);
        ipcRenderer.send('autoBackup', settings);
        await vi.waitFor(() => expect(snackbars).toHaveLength(1));
        expect(dialog.showOpenDialog).toHaveBeenCalledWith(expect.objectContaining({ defaultPath: '/backup' }));
        expect(finished).not.toHaveBeenCalled();
        ipcRenderer.removeListener('backupFinished', finished);
    });
});

const ctXml = (oid, name = 'SYNTHETIC SDTM Terminology') => `<?xml version="1.0" encoding="UTF-8"?>
<ODM xmlns="http://www.cdisc.org/ns/odm/v1.3" xmlns:nciodm="http://ncicb.nci.nih.gov/xml/odm/EVS/CDISC" FileType="Snapshot"
 FileOID="${oid}" CreationDateTime="2026-01-01T00:00:00" ODMVersion="1.3.2" SourceSystem="NCI Thesaurus" SourceSystemVersion="2026-01-01" nciodm:Context="SDTM">
<Study OID="S"><GlobalVariables><StudyName>${name}</StudyName><StudyDescription>Synthetic</StudyDescription><ProtocolName>Synthetic</ProtocolName></GlobalVariables>
<MetaDataVersion OID="MDV" Name="Synthetic" Description="Synthetic">
<CodeList OID="CL.C1.SYN" Name="Synthetic list" DataType="text" nciodm:ExtCodeID="C1" nciodm:CodeListExtensible="No">
<Description><TranslatedText xml:lang="en">Synthetic codelist</TranslatedText></Description>
<EnumeratedItem CodedValue="A" nciodm:ExtCodeID="C2"><nciodm:CDISCSynonym>Synthetic synonym</nciodm:CDISCSynonym><nciodm:CDISCDefinition>Synthetic term</nciodm:CDISCDefinition><nciodm:PreferredTerm>Synthetic preferred</nciodm:PreferredTerm></EnumeratedItem>
</CodeList></MetaDataVersion></Study></ODM>`;

describe('controlled terminology', () => {
    const collect = () => {
        const events = [];
        const channels = ['scanCtFolderStarted', 'scanCtFolderFinishedFile', 'scanCtFolderError', 'ctFolderError', 'controlledTerminologyData'];
        const listeners = channels.map(channel => {
            const listener = (event, ...args) => events.push([channel, ...args]);
            ipcRenderer.on(channel, listener);
            return [channel, listener];
        });
        return {
            done: () => vi.waitFor(() => expect(events.map(e => e[0])).toContain('controlledTerminologyData')),
            events,
            stop: () => listeners.forEach(([channel, listener]) => ipcRenderer.removeListener(channel, listener)),
        };
    };

    it('scans a folder with subfolders, stores the packages and loads them', async () => {
        memory.files.set('/ct/a.xml', encode(ctXml('CDISC_CT.SYN.A')));
        memory.files.set('/ct/sub/b.xml', encode(ctXml('CUSTOM:B')));
        memory.files.set('/ct/sub/evil.xml', encode(ctXml('../../B')));
        memory.files.set('/ct/sub/broken.xml', encode('<ODM>'));
        memory.files.set('/ct/readme.txt', encode('no'));
        const ct = collect();
        ipcRenderer.send('scanControlledTerminologyFolder', '/ct');
        await ct.done();
        ct.stop();
        expect(ct.events[0]).toEqual(['scanCtFolderStarted', 4]);
        expect(ct.events.filter(e => e[0] === 'scanCtFolderError')).toEqual([
            ['scanCtFolderError', expect.stringContaining('Invalid file OID')],
            ['scanCtFolderError', expect.stringContaining('broken.xml')],
        ]);
        const lists = ct.events.find(e => e[0] === 'controlledTerminologyData')[1];
        expect(lists['CDISC_CT.SYN.A']).toEqual({
            id: 'CDISC_CT.SYN.A',
            version: '2026-01-01',
            name: 'SYNTHETIC SDTM Terminology',
            pathToFile: '/data/controlledTerminology/cdisc_ct.syn.a.zip',
            codeListCount: 1,
            isCdiscNci: true,
            publishingSet: undefined,
            type: undefined,
        });
        // The ID cannot lead out of the folder
        expect(lists['CUSTOM:B'].pathToFile).toBe('/data/controlledTerminology/custom_b.zip');
        expect([...memory.files.keys()].filter(name => !name.startsWith('/ct/') && !name.startsWith('/data/controlledTerminology/'))
            .filter(name => name.endsWith('.zip'))).toEqual([]);

        const [loaded] = await send('loadControlledTerminology', 'loadControlledTerminologyToRender', {
            A: { pathToFile: lists['CDISC_CT.SYN.A'].pathToFile, loadedForReview: true },
            missing: { pathToFile: '/data/controlledTerminology/none.zip' },
        });
        expect(loaded.A.loadedForReview).toBe(true);
        expect(Object.keys(loaded.A.study.metaDataVersion.codeLists)).toHaveLength(1);
        expect(loaded.missing).toContain('Error while reading the file');
    });

    it('adds chosen files and sends nothing on cancel', async () => {
        const ct = collect();
        ipcRenderer.send('addControlledTerminology');
        await settled();
        expect(ct.events).toEqual([]);
        memory.files.set('/ct/a.xml', encode(ctXml('CDISC_CT.SYN.A')));
        open('/ct/a.xml');
        ipcRenderer.send('addControlledTerminology');
        await ct.done();
        ct.stop();
        expect(ct.events.map(e => e[0])).toEqual(['scanCtFolderStarted', 'scanCtFolderFinishedFile', 'controlledTerminologyData']);
    });

    it('reports a failed write and lists nothing', async () => {
        memory.files.set('/ct/a.xml', encode(ctXml('CDISC_CT.SYN.A')));
        memory.failures.writeFile = 'disk full';
        const ct = collect();
        open('/ct/a.xml');
        ipcRenderer.send('addControlledTerminology');
        await ct.done();
        ct.stop();
        expect(ct.events).toContainEqual(['scanCtFolderError', expect.stringContaining('disk full')]);
        expect(ct.events.at(-1)).toEqual(['controlledTerminologyData', {}]);
    });

    it('asks for a folder without access and ends the scan if cancelled or unreadable', async () => {
        memory.access.forbidden = file => file.startsWith('/ct');
        const ct = collect();
        ipcRenderer.send('scanControlledTerminologyFolder', '/ct');
        await settled();
        expect(dialog.showOpenDialog).toHaveBeenCalledWith(expect.objectContaining({ defaultPath: '/ct', recursive: true }));
        expect(ct.events).toEqual([]);
        ipcRenderer.send('scanControlledTerminologyFolder', '/nowhere');
        await vi.waitFor(() => expect(ct.events.map(e => e[0])).toEqual(['ctFolderError']));
        ct.stop();
    });

    it('stores a package from the CDISC Library', async () => {
        const library = {
            label: 'DEFINE-XML Controlled Terminology Package 1',
            name: 'Synthetic',
            version: '2026-01-01',
            id: 'synct-2026-01-01',
            codelists: {},
        };
        const [lists] = await send('saveCtFromCdiscLibrary', 'controlledTerminologyData', library);
        const [entry] = Object.values(lists);
        expect(entry.type).toBe('Def-XML');
        expect(memory.files.has(entry.pathToFile)).toBe(true);
    });
});

describe('XPT metadata', () => {
    const fsModule = createRequire(import.meta.url)('fs');
    const xpt = () => buildXpt({
        name: 'DM',
        label: 'Demographics',
        variables: [{ name: 'SEX', label: 'Sex', type: 'char', length: 8 }, { name: 'AGE', label: 'Age', type: 'num', length: 8 }],
        rows: [['F', 30], ['M', 4.25], ['F', 101], ['', 1], ['M', 2]],
    });
    let spy;
    // xport-js reads through the shim, as in the application
    beforeEach(() => {
        spy = vi.spyOn(fsModule, 'createReadStream').mockImplementation(createReadStream);
    });
    afterAll(() => spy.mockRestore());

    it('loads the variables of a file', async () => {
        memory.files.set('/user/dm.xpt', xpt());
        memory.files.set('/user/bad.xpt', encode('bad'));
        open('/user/dm.xpt', '/user/bad.xpt');
        const [metadata] = await send('loadXptMetadata', 'xptMetadata', { multiSelections: true });
        expect(metadata.DM.dsMetadata).toEqual({ name: 'DM', label: 'Demographics', fileName: 'dm.xpt' });
        expect(metadata.DM.varMetadata.map(v => v.name)).toEqual(['SEX', 'AGE']);
        expect(metadata['BAD.XPT']).toEqual({ loadFailed: true });
        expect(memory.operations.filter(([name]) => name === 'close')).toHaveLength(2);
    });

    const derive = () => send('deriveXptMetadata', 'derivedXptMetadata', {
        filePaths: { DM: '/user/dm.xpt' },
        options: { deriveNumericType: true, addCodedValues: true, maxNumFractionDigits: 5, minNumLength: 8 },
        numericVariables: { DM: ['AGE'] },
        codeListVariables: { DM: ['SEX'] },
    });

    it('derives lengths and coded values', async () => {
        memory.files.set('/user/dm.xpt', xpt());
        const [result] = await derive();
        expect(result).toEqual({
            uniqueValues: { DM: { SEX: ['F', 'M'] } },
            numAttrs: { DM: { AGE: { integerPart: 3, fractionDigits: 2, length: 8 } } },
        });
    });

    it('takes neither missing numbers nor the padding of the file for values', async () => {
        const deriveNumbers = async (rows, type = 'num') => {
            memory.files.set('/user/dm.xpt', buildXpt({
                name: 'DM', label: '', variables: [{ name: 'VISIT', type, length: 8 }], rows: rows.map(value => [value]),
            }));
            const [result] = await send('deriveXptMetadata', 'derivedXptMetadata', {
                filePaths: { DM: '/user/dm.xpt' },
                options: { deriveNumericType: true, addCodedValues: true, maxNumFractionDigits: 5, minNumLength: 1 },
                numericVariables: { DM: type === 'num' ? ['VISIT'] : [] },
                codeListVariables: { DM: ['VISIT'] },
            });
            return result;
        };
        // 1 is 0x41 0x10 0x00..., close to the code of .A
        expect(await deriveNumbers([1, '.', 2.5, '._', '.A', '.Z'])).toEqual({
            uniqueValues: { DM: { VISIT: [1, 2.5] } },
            numAttrs: { DM: { VISIT: { integerPart: 1, fractionDigits: 1, length: 2 } } },
        });
        expect((await deriveNumbers([0, '.', -3])).uniqueValues.DM.VISIT).toEqual([0, -3]);
        expect((await deriveNumbers(['A', '', 'B'], 'char')).uniqueValues.DM.VISIT).toEqual(['A', 'B']);
    });

    it('releases the dialog when reading fails', async () => {
        const [result] = await derive();
        expect(result).toEqual({ uniqueValues: {}, numAttrs: {} });
        await settled();
        expect(snackbars[0].message).toContain('deriveXptMetadata failed');
    });
});

describe('opening linked files', () => {
    const openLink = async (link, location = '/user/define') => {
        ipcRenderer.send('openFileInExternalApp', location, link);
        await settled();
    };

    it('opens documents below the folder of the define', async () => {
        await openLink('docs/acrf.pdf');
        expect(openDocumentFile).toHaveBeenCalledWith('/user/define/docs/acrf.pdf');
        expect(dialog.showMessageBox).not.toHaveBeenCalled();
    });

    it.each(['../secret.pdf', 'docs/../../secret.pdf', '/etc/passwd', 'http://host/x.pdf', 'file:///etc/passwd'])('refuses %s', async (link) => {
        await openLink(link);
        expect(openDocumentFile).not.toHaveBeenCalled();
        expect(dialog.showMessageBox).toHaveBeenCalledWith(expect.objectContaining({ title: 'File not opened' }));
    });

    it('asks for access to the folder, and says when a file is missing', async () => {
        openDocumentFile.mockRejectedValueOnce(forbiddenError()).mockRejectedValueOnce(Object.assign(new Error('os error 2'), { code: 'ENOENT' }));
        open('/user/define');
        await openLink('a.pdf');
        expect(dialog.showOpenDialog).toHaveBeenCalledWith(expect.objectContaining({ defaultPath: '/user/define', recursive: true }));
        expect(dialog.showMessageBox).toHaveBeenCalledWith(expect.objectContaining({ title: 'File not found' }));
    });

    it('needs the location of the define', async () => {
        await openLink('a.pdf', '.');
        expect(openDocumentFile).not.toHaveBeenCalled();
    });
});

describe('previews and linked PDF documents', () => {
    const emit = async (channel, ...args) => {
        ipcRenderer.send(channel, ...args);
        await settled();
    };

    it('previews the edited define with the bundled stylesheet', async () => {
        await emit('openWithStylesheet', { ...odm, stylesheetLocation: 'own.xsl' }, '/user/define/define.xml');
        expect(showPreview).toHaveBeenCalledWith(expect.stringContaining('href="define2-0.xsl"'), '/user/define');
        await emit('openWithStylesheet', odm, '');
        expect(showPreview.mock.calls[1][1]).toBeUndefined();
    });

    it('previews the content of a dropped file', async () => {
        await emit('openDroppedFile', encode('<ODM/>'));
        expect(showPreview).toHaveBeenCalledWith(encode('<ODM/>'));
    });

    it.each([
        ['acrf.pdf#page=3', '/user/define/acrf.pdf', 'page=3'],
        ['docs/guide.PDF#nameddest=a.b', '/user/define/docs/guide.PDF', 'nameddest=a.b'],
        ['../other/a.pdf', '/user/other/a.pdf', ''],
    ])('shows %s in the viewer', async (link, file, fragment) => {
        await emit('openDocument', '/user/define', link, { pdfViewer: 'PDFium' });
        expect(showDocument).toHaveBeenCalledWith(file, fragment);
        expect(openDocumentFile).not.toHaveBeenCalled();
    });

    it('hands other documents to the system and asks for access when needed', async () => {
        await emit('openDocument', '/user/define', 'notes.txt');
        expect(openDocumentFile).toHaveBeenCalledWith('/user/define/notes.txt');
        showDocument.mockRejectedValueOnce(forbiddenError());
        open('/user/define');
        await emit('openDocument', '/user/define', 'a.pdf#page=2');
        expect(showDocument).toHaveBeenCalledTimes(2);
        await emit('openDocument', '.', 'a.pdf');
        expect(dialog.showMessageBox).toHaveBeenCalledWith(expect.objectContaining({ title: 'File not found' }));
    });
});
