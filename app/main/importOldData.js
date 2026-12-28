// @ts-check
// Copies the data of the previous (Electron) version over the current data, like loading a backup
import {
    appInfo,
    copyOldData,
    dialog,
    fs,
    path,
    flushStores,
    freezeStores,
    replaceDataFiles,
    restartApp,
} from 'platform';
import { validateStaged } from './backup.js';

// The staged state, without the CDISC Library credentials (the old encrypted values cannot be read)
// and not on a page of a document which may not be there
const adaptState = async file => {
    let state;
    try {
        state = JSON.parse(await fs.readFile(file, 'utf8'));
    } catch (error) {
        throw new Error('The old state.json cannot be read: ' + error.message, { cause: error });
    }
    const library = state.settings && state.settings.cdiscLibrary;
    if (library) {
        delete library.username;
        delete library.password;
        delete library.apiKey;
    }
    const main = state.ui && state.ui.main;
    state.ui = {
        ...state.ui,
        main: { ...main, currentPage: 'studies', currentDefineId: '', currentStudyId: '', oldDataAnswered: true },
    };
    await fs.writeFile(file, JSON.stringify(state, null, 4));
};

const count = (number, noun) => `${number} ${noun}${number === 1 ? '' : 's'}`;

const importOldData = async mainWindow => {
    let unfreeze;
    let missing;
    try {
        // From here on, the running application must not overwrite the new state
        await flushStores();
        unfreeze = freezeStores();
        await replaceDataFiles(appInfo.dataDir, async staging => {
            const names = await copyOldData();
            await adaptState(path.join(staging, 'state.json'));
            ({ missing } = await validateStaged(staging, names.includes('controlledTerminology')));
            return names;
        });
    } catch (error) {
        if (unfreeze !== undefined) {
            unfreeze();
        }
        mainWindow.webContents.send('importOldDataFailed');
        await dialog.showMessageBox({
            type: 'error',
            title: 'The data was not copied',
            message: `${error.message}\n\nNothing was changed.`,
        });
        return;
    }

    if (missing.defines.length > 0 || missing.ct.length > 0) {
        await dialog.showMessageBox({
            title: 'Some files were missing',
            message:
                `${count(missing.defines.length, 'Define-XML document')} and ` +
                `${count(missing.ct.length, 'terminology package')} of the old data could not be found and were left out.` +
                '\n\nThe application will be restarted.',
        });
    }
    await restartApp();
};

export default importOldData;
