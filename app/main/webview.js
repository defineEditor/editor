// @ts-check
// The former Electron main process: the same handlers and channel names, running in the webview.
import {
    appInfo, ipcRenderer, report, flushStores, currentWindow, openReviewWindow, takeReviewData, showPreview,
} from 'platform';
import loadDefineObject from './loadDefineObject.js';
import writeDefineObject from './writeDefineObject.js';
import deleteDefineObject from './deleteDefineObject.js';
import copySampleStudy from './copySampleStudy.js';
import selectFile from './selectFile.js';
import openDefineXml from './openDefineXml.js';
import saveDefine from './saveDefine.js';
import saveAs from './saveAs.js';
import exportReviewComments from './exportReviewComments.js';
import exportStudy from './exportStudy.js';
import importStudy from './importStudy.js';
import deleteFiles from './deleteFiles.js';
import { autoBackup, makeBackup, loadBackup } from './backup.js';
import loadControlledTerminology from './loadControlledTerminology.js';
import scanControlledTerminologyFolder from './scanControlledTerminologyFolder.js';
import addControlledTerminology from './addControlledTerminology.js';
import saveCtFromCdiscLibrary from './saveCtFromCdiscLibrary.js';
import loadXptMetadata from './loadXptMetadata.js';
import deriveXptMetadata from './deriveXptMetadata.js';
import openFileInExternalApp from './openFileInExternalApp.js';
import openDocument from './openDocument.js';
import openWithStylesheet from './openWithStylesheet.js';
import FindInPage from './findInPage.js';
import importOldData from './importOldData.js';

// Stands in for the BrowserWindow the handlers were written for
export const mainWindow = {
    webContents: { send: (channel, ...args) => ipcRenderer.send(channel, ...args) },
    setTitle: title => currentWindow.setTitle(title),
};

// Writes, deletes and reads of the define files run in the order they were requested
let fileQueue = Promise.resolve();
const queued = (task) => {
    const result = fileQueue.then(task);
    fileQueue = result.catch(() => {});
    return result;
};

const handle = (channel, handler) => {
    ipcRenderer.on(channel, async (event, ...args) => {
        try {
            await handler(...args);
        } catch (error) {
            report(`${channel} failed: ${error.message || error}`, error);
        }
    });
};

const quit = () => {
    ipcRenderer.send('quit');
};

export async function registerHandlers () {
    const isMain = appInfo.type !== 'reviewWindow';

    handle('loadDefineObject', (defineId, id) => queued(() => loadDefineObject(mainWindow, defineId, id)));
    handle('setTitle', title => mainWindow.setTitle(title));
    handle('loadControlledTerminology', ctToLoad => loadControlledTerminology(mainWindow, ctToLoad));
    const findInPage = new FindInPage();
    handle('openFindInPage', () => findInPage.openFindInPage());
    handle('closeFindInPage', () => findInPage.closeFindInPage());
    handle('findInPageNext', data => findInPage.findInPageNext(data));
    handle('findInPageClear', () => findInPage.findInPageClear());

    if (!isMain) {
        handle('reviewWindowGetData', () => {
            const data = takeReviewData();
            if (data !== undefined) {
                ipcRenderer.send('reviewWindowData', data);
            }
        });
        return;
    }

    handle('openDefineXml', pathToLastFile => openDefineXml(mainWindow, pathToLastFile));
    handle('selectFile', (title, options) => selectFile(mainWindow, title, options));
    handle('copySampleStudy', () => queued(() => copySampleStudy(mainWindow)));
    handle('deleteDefineObject', defineId => queued(() => deleteDefineObject(defineId)));
    handle('openDefineInNewWindow', data => openReviewWindow(data));
    handle('writeDefineObject', async (defineObject, backupFlag) => {
        try {
            await queued(() => writeDefineObject(mainWindow, defineObject, backupFlag));
        } catch (error) {
            // Nobody may treat this or a later write as the confirmation of the failed one
            ipcRenderer.removeAllListeners('writeDefineObjectFinished');
            throw error;
        }
    });
    // Queued: a backup, export or save sees the defines as last written, and quitting waits for it
    const queuedHandlers = {
        saveDefine, saveAs, exportStudy, importStudy, deleteFiles, autoBackup, makeBackup, loadBackup, importOldData,
    };
    Object.entries(queuedHandlers).forEach(([channel, handler]) => {
        handle(channel, (...args) => queued(() => channel === 'deleteFiles' ? handler(...args) : handler(mainWindow, ...args)));
    });
    const handlers = {
        addControlledTerminology,
        openDocument,
        openWithStylesheet,
        deriveXptMetadata,
        exportReviewComments,
        loadXptMetadata,
        openFileInExternalApp,
        saveCtFromCdiscLibrary,
        scanControlledTerminologyFolder,
    };
    Object.entries(handlers).forEach(([channel, handler]) => {
        handle(channel, (...args) => handler(mainWindow, ...args));
    });
    // The content of a file dropped on the window, previewed with the bundled stylesheet
    handle('openDroppedFile', content => showPreview(content));
    handle('printCurrentView', () => window.print());
    handle('appQuit', quit);
    // Sent by the app once it has nothing left to save (or the user discarded the changes)
    handle('quitConfirmed', async () => {
        await fileQueue;
        await flushStores();
        await currentWindow.destroy();
    });
    await currentWindow.onCloseRequested(() => {
        // Without the app's listener (it failed to start) the window just closes
        if (ipcRenderer.listenerCount('quit') === 0) {
            return true;
        }
        quit();
        return false;
    });
}
