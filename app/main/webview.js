// The former Electron main process: the same handlers and channel names, running in the webview.
import {
    appInfo, ipcRenderer, report, flushStores, currentWindow, openReviewWindow, takeReviewData,
} from 'platform';
import loadDefineObject from './loadDefineObject.js';
import writeDefineObject from './writeDefineObject.js';
import deleteDefineObject from './deleteDefineObject.js';
import copySampleStudy from './copySampleStudy.js';
import selectFile from './selectFile.js';
import openDefineXml from './openDefineXml.js';

// Channels of handlers which are not ported yet
export const unportedChannels = [
    'addControlledTerminology', 'autoBackup', 'closeFindInPage', 'deleteFiles', 'deriveXptMetadata',
    'exportReviewComments', 'exportStudy', 'findInPageClear', 'findInPageNext', 'importStudy', 'loadBackup',
    'loadControlledTerminology', 'loadXptMetadata', 'makeBackup', 'openDocument', 'openDroppedFile',
    'openFileInExternalApp', 'openFindInPage', 'openWithStylesheet', 'printCurrentView', 'saveAs',
    'saveCtFromCdiscLibrary', 'saveDefine', 'scanControlledTerminologyFolder',
];

// Replies which release a caller waiting for the unported operation
const unportedReplies = {
    saveAs: ['fileSavedAs', '_cancelled_'],
    saveDefine: ['defineSaved', undefined],
};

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
    unportedChannels.forEach(channel => {
        handle(channel, () => {
            report(`Not available in this version yet (${channel})`);
            if (unportedReplies[channel] !== undefined) {
                ipcRenderer.send(...unportedReplies[channel]);
            }
        });
    });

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
