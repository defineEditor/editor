// @ts-check
/***********************************************************************************
* This file is part of Visual Define-XML Editor. A program which allows to review  *
* and edit XML files created using the CDISC Define-XML standard.                  *
* Copyright (C) 2018 Dmitry Kolosov                                                *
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
import { appInfo, dialog, fs } from 'platform';
import definePath from './definePath.js';
import { writeGrantedFile } from './grantedFiles.js';

async function getDefineObject (defineId) {
    let zip = new Jszip();
    let data = await fs.readFile(definePath(defineId));

    let result = {};

    await zip.loadAsync(data);
    let files = Object.keys(zip.files);

    await Promise.all(files.map(async (file) => {
        let contents = await /** @type {import('jszip').JSZipObject} */ (zip.file(file)).async('string');
        result[file.replace(/\.json$/, '')] = JSON.parse(contents);
    }));

    return result;
}

const saveStudyToFile = async (data, saveDialogResult) => {
    const { filePath, canceled } = saveDialogResult;
    if (!canceled && filePath !== undefined) {
        let zip = new Jszip();
        zip.file('study.json', JSON.stringify(data.study));
        zip.file('defines.json', JSON.stringify(data.defines));
        // Write technical information
        let info = {
            datetime: new Date().toISOString(),
            appVersion: appInfo.version,
        };
        zip.file('info.json', JSON.stringify(info));
        const content = await zip.generateAsync({ type: 'uint8array', streamFiles: true, compression: 'DEFLATE' });
        return (await writeGrantedFile(filePath, content, { title: 'Export Study' })) !== undefined;
    }
    return false;
};

const exportStudy = async (mainWindow, exportObject) => {
    try {
        await Promise.all(exportObject.study.defineIds.map(async (defineId) => {
            exportObject.defines[defineId].data = await getDefineObject(defineId);
        }));
    } catch (err) {
        // An incomplete study is not exported
        await dialog.showMessageBox({
            type: 'error',
            title: 'Error reading data',
            message: `Failed reading files.\n${err.message || err}`,
        });
        return;
    }

    let result = await dialog.showSaveDialog({
        title: 'Export Study',
        filters: [{ name: 'STGZ files', extensions: ['stgz'] }],
        defaultPath: 'study.stgz',
    });
    if (await saveStudyToFile(exportObject, result)) {
        mainWindow.webContents.send('snackbar', { type: 'success', message: 'The study was exported' });
    }
};

export default exportStudy;
