// @ts-check
/***********************************************************************************
* This file is part of Visual Define-XML Editor. A program which allows to review  *
* and edit XML files created using the CDISC Define-XML standard.                  *
* Copyright (C) 2020 Dmitry Kolosov                                                *
*                                                                                  *
* Visual Define-XML Editor is free software: you can redistribute it and/or modify *
* it under the terms of version 3 of the GNU Affero General Public License         *
*                                                                                  *
* Visual Define-XML Editor is distributed in the hope that it will be useful,      *
* but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY   *
* or FITNESS FOR A PARTICULAR PURPOSE. See the GNU Affero General Public License   *
* version 3 (http://www.gnu.org/licenses/agpl-3.0.txt) for more details.           *
***********************************************************************************/

import Jszip from 'jszip';
import {
    appInfo, dialog, fs, path, report, flushStores, freezeStores, replaceDataFiles, restartApp, writeUserFile,
} from 'platform';
import validateState from './validateState.js';
import isSafeFileName from '../utils/safeFileName.js';
import { writeGrantedFile, withGrantedFolder } from './grantedFiles.js';

// Layout of a backup: state.json, stdConstantExtensions.json, studies/* and controlledTerminology/*
const folders = { studies: 'defines', controlledTerminology: 'controlledTerminology' };
const singleFiles = ['state.json', 'stdConstantExtensions.json'];

// Temporary and hidden files are not part of a backup
const isDataFile = name => !name.startsWith('.') && !name.endsWith('.tmp');

const addFolder = async (zip, folder, nameInZip) => {
    if (await fs.exists(folder)) {
        for (const entry of await fs.readdir(folder)) {
            if (entry.isFile && isDataFile(entry.name)) {
                zip.file(`${nameInZip}/${entry.name}`, await fs.readFile(path.join(folder, entry.name)));
            }
        }
    }
};

const createBackup = async ({ backupControlledTerminology }) => {
    // The state on disk has to be the current one
    await flushStores();
    const zip = new Jszip();
    for (const name of singleFiles) {
        const file = path.join(appInfo.dataDir, name);
        if (name === 'state.json' || (await fs.exists(file))) {
            zip.file(name, await fs.readFile(file));
        }
    }
    await addFolder(zip, path.join(appInfo.dataDir, 'defines'), 'studies');
    if (backupControlledTerminology) {
        await addFolder(zip, path.join(appInfo.dataDir, 'controlledTerminology'), 'controlledTerminology');
    }
    return zip.generateAsync({ type: 'uint8array', compression: 'STORE' });
};

// Keep numBackups files backup.0.zip (newest), backup.1.zip and so on
const rotate = async (folder, numBackups) => {
    const id = file => parseInt(file.replace(/^backup\.(\d+)\.zip$/, '$1'));
    const files = (await fs.readdir(folder))
        .map(entry => entry.name)
        .filter(file => /^backup\.\d+\.zip$/.test(file))
        // Sort files in descending order, so during the rename they are not overwritten
        .sort((file1, file2) => id(file2) - id(file1));

    for (const file of files) {
        if (id(file) >= numBackups - 1) {
            await fs.unlink(path.join(folder, file));
        } else {
            await fs.rename(path.join(folder, file), path.join(folder, `backup.${id(file) + 1}.zip`));
        }
    }
};

export const autoBackup = async (mainWindow, backupOptions) => {
    const { backupFolder, numBackups } = backupOptions;
    const missing = () => new Error('Backup folder ' + backupFolder + ' does not exist.');
    if (backupFolder === '') {
        throw missing();
    }

    if (!(await fs.exists(path.join(appInfo.dataDir, 'defines'))) || !(await fs.exists(path.join(appInfo.dataDir, 'state.json')))) {
        // Nothing to backup (e.g. first run)
        return;
    }

    const written = await withGrantedFolder(backupFolder, { title: 'Select Backup Folder' }, async (folder) => {
        if (!(await fs.exists(folder))) {
            throw missing();
        }
        const data = await createBackup(backupOptions);
        // Older backups are only moved once the new one is on disk
        const newFile = path.join(folder, 'backup.new.zip');
        await writeUserFile(newFile, data);
        await rotate(folder, numBackups);
        await fs.rename(newFile, path.join(folder, 'backup.0.zip'));
        return folder;
    });

    if (written === undefined) {
        report('The automatic backup was not made: no access to the backup folder ' + backupFolder);
    } else {
        if (written !== backupFolder) {
            report('The backup was written to ' + written + '. Set this folder in the settings to use it from now on.');
        }
        mainWindow.webContents.send('backupFinished');
    }
};

export const makeBackup = async (mainWindow, backupOptions) => {
    // Request path to backup
    let { filePath, canceled } = await dialog.showSaveDialog({
        title: 'Make Backup',
        filters: [{ name: 'ZIP files', extensions: ['zip'] }],
        defaultPath: 'backup.zip',
    });

    // Save the backup
    try {
        if (!canceled && filePath !== undefined) {
            if (!filePath.toLowerCase().endsWith('.zip')) {
                filePath = filePath + '.zip';
            }
            const written = await writeGrantedFile(filePath, await createBackup(backupOptions), { title: 'Make Backup' });
            if (written !== undefined) {
                mainWindow.webContents.send('snackbar', { type: 'success', message: 'Backup created' });
            }
        }
    } catch (error) {
        mainWindow.webContents.send('snackbar', { type: 'error', message: 'Failed: ' + error.message });
    }
};

// Reads and checks the whole archive: a list of { folder, name, data }
const readBackup = async (data) => {
    const zip = await new Jszip().loadAsync(data, { checkCRC32: true });
    const result = [];
    for (const entry of Object.values(zip.files)) {
        // JSZip removes "../" on loading, so the original name is checked
        const parts = (entry.unsafeOriginalName || entry.name).split('/');
        if (entry.dir && parts.length === 2 && parts[1] === '' && folders.hasOwnProperty(parts[0])) {
            continue;
        }
        const name = parts[parts.length - 1];
        const valid = !entry.dir && isSafeFileName(name) && (
            (parts.length === 1 && singleFiles.includes(name)) ||
            (parts.length === 2 && folders.hasOwnProperty(parts[0]))
        );
        if (!valid) {
            throw new Error('Invalid backup file: unexpected entry ' + (entry.unsafeOriginalName || entry.name));
        }
        if (isDataFile(name)) {
            result.push({ folder: parts.length === 2 ? parts[0] : undefined, name, data: await entry.async('uint8array') });
        }
    }
    if (!result.some(file => file.folder === undefined && file.name === 'state.json')) {
        throw new Error('Invalid backup file');
    }
    return result;
};

// Writes the new files into "staging", validates them and returns what is to be replaced
const prepareRestore = async (staging, files) => {
    const hasCt = files.some(file => file.folder === 'controlledTerminology');
    const names = ['defines'];
    if (hasCt) {
        names.push('controlledTerminology');
    }
    for (const name of names) {
        await fs.mkdir(path.join(staging, name), { recursive: true });
    }
    for (const { folder, name, data } of files) {
        if (folder === undefined) {
            names.push(name);
            await fs.writeFile(path.join(staging, name), data);
        } else {
            await fs.writeFile(path.join(staging, folders[folder], name), data);
        }
    }

    await validateStaged(staging, hasCt);
    return names;
};

// Checks and cleans the staged state against the staged files; hasCt: the terminology is replaced too
export const validateStaged = async (staging, hasCt) => {
    const liveCt = path.join(appInfo.dataDir, 'controlledTerminology');
    const validationResult = await validateState({
        directory: staging,
        definesDir: path.join(staging, 'defines'),
        ctDir: hasCt ? path.join(staging, 'controlledTerminology') : liveCt,
        ctTargetDir: liveCt,
        cleanDefines: true,
        cleanCodeLists: true,
    });
    if (validationResult.passed === false) {
        throw new Error(validationResult.issues.join(' '));
    }
    return validationResult;
};

export const loadBackup = async (mainWindow) => {
    // Ask for a user confirmation
    const confirmation = await dialog.showMessageBox({
        type: 'question',
        title: 'Load Backup',
        buttons: ['OK', 'Cancel'],
        message: 'Loading a backup will permanently remove all current studies.' +
        '\n\nOnce loaded, the application will be restarted.'
    });

    if (confirmation.response !== 0) {
        return;
    }

    // Select backup file
    const { filePaths, canceled } = await dialog.showOpenDialog({
        title: 'Load Backup',
        filters: [{ name: 'ZIP files', extensions: ['zip'] }],
        properties: ['openFile'],
    });

    if (canceled || filePaths[0] === undefined) {
        return;
    }

    let unfreeze;
    try {
        const files = await readBackup(await fs.readFile(filePaths[0]));
        // From here on, the running application must not overwrite the restored state
        await flushStores();
        unfreeze = freezeStores();
        await replaceDataFiles(appInfo.dataDir, staging => prepareRestore(staging, files));
        await restartApp();
    } catch (error) {
        if (unfreeze !== undefined) {
            unfreeze();
        }
        mainWindow.webContents.send('snackbar', { type: 'error', message: error.message });
    }
};
