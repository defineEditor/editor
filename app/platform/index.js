// @ts-check
// The only module tree allowed to import @tauri-apps/*. App code imports from 'platform'.
import { invoke } from '@tauri-apps/api/core';
import { appInfo } from './appInfo.js';
import { setFsBackend } from './fs.js';
import tauriFs from './tauriFs.js';
import { setHost } from './nodePath.js';
import { initStores } from './store.js';
import { installWebviewGuards } from './webviewGuards.js';
import { installCommandKey } from './shortcuts.js';
import { recoverDataFiles } from './restore.js';
import { report } from './report.js';

export { appInfo, os } from './appInfo.js';
export { ipcRenderer, report, flushReports } from './report.js';
export { fs } from './fs.js';
export { path } from './path.js';
export { Store, flushStores, freezeStores } from './store.js';
export { dialog } from './dialog.js';
export { shortcutLabel } from './shortcuts.js';
export {
    writeUserFile, writeStylesheet, openDocumentFile, restartApp, showPreview, exportDocument, showDocument, findOldData, copyOldData,
    loadApiKey, storeApiKey,
} from './native.js';
export { replaceDataFiles } from './restore.js';
export { shell, clipboard } from './system.js';
export { currentWindow, openReviewWindow, takeReviewData } from './window.js';

export async function initPlatform () {
    const info = await invoke('app_info');
    Object.assign(appInfo, info, {
        type: info.label.startsWith('review-') ? 'reviewWindow' : 'main',
        mode: import.meta.env.DEV ? 'DEV' : 'PROD',
    });
    const windows = appInfo.platform === 'win32';
    setHost({ windows, cwd: windows ? 'C:\\' : '/' });
    setFsBackend(tauriFs);
    // before the guards, which look at ctrlKey too
    installCommandKey();
    installWebviewGuards();
    if (appInfo.type === 'main' && (await recoverDataFiles(appInfo.dataDir))) {
        report('Replacing the data was interrupted. The data from before has been restored.');
    }
    await initStores({
        directory: appInfo.dataDir,
        names: ['state', 'stdConstantExtensions'],
        // The review window must never overwrite the main window's state
        readOnly: appInfo.type === 'reviewWindow',
    });
}
