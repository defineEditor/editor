/***********************************************************************************
* This file is part of Visual Define-XML Editor. A program which allows to review  *
* and edit XML files created using the CDISC Define-XML standard.                  *
* Copyright (C) 2018-2021 Dmitry Kolosov                                           *
*                                                                                  *
* Visual Define-XML Editor is free software: you can redistribute it and/or modify *
* it under the terms of version 3 of the GNU Affero General Public License         *
*                                                                                  *
* Visual Define-XML Editor is distributed in the hope that it will be useful,      *
* but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY   *
* or FITNESS FOR A PARTICULAR PURPOSE. See the GNU Affero General Public License   *
* version 3 (http://www.gnu.org/licenses/agpl-3.0.txt) for more details.           *
***********************************************************************************/

import fs from 'fs';
import path from 'path';
import { dialog } from 'electron';
import createDefine from '../core/createDefine.js';
import copyStylesheet from '../main/copyStylesheet.js';
import writeDefineObject from '../main/writeDefineObject.js';
import saveUsingStylesheet from '../main/saveUsingStylesheet.js';

const onSaveCallback = (mainWindow, savePath) => () => {
    mainWindow.webContents.send('fileSavedAs', savePath);
};

// Create Define-XML
const saveFile = (mainWindow, data, originalData, options, saveDialogResult) => {
    const { filePath, canceled } = saveDialogResult;
    if (!canceled && filePath !== undefined) {
        if (filePath.endsWith('nogz')) {
            writeDefineObject(mainWindow, originalData, false, filePath, onSaveCallback(mainWindow, filePath));
        } else {
            let defineXml = createDefine(data.odm, data.odm.study.metaDataVersion.defineVersion);
            if (filePath.endsWith('xml')) {
                fs.writeFile(filePath, defineXml, function (err) {
                    let stylesheetLocation = data.odm && data.odm.stylesheetLocation;
                    if (options.addStylesheet === true && stylesheetLocation) {
                        copyStylesheet(stylesheetLocation, filePath);
                    }
                    if (err) {
                        throw err;
                    } else {
                        onSaveCallback(mainWindow, filePath)();
                    }
                });
            } else if (filePath.endsWith('html') || filePath.endsWith('pdf')) {
                saveUsingStylesheet(filePath, data.odm, onSaveCallback(mainWindow, filePath));
            }
        }
    } else {
        mainWindow.webContents.send('fileSavedAs', '_cancelled_');
    }
};

const saveAs = async (mainWindow, data, originalData, options) => {
    const filters = [
        { name: 'XML files', extensions: ['xml'] },
        { name: 'NOGZ files', extensions: ['nogz'] },
        { name: 'HTML files', extensions: ['html'] },
        { name: 'PDF files', extensions: ['pdf'] },
    ];
    let defaultPath;
    if (options.pathToLastFile !== undefined) {
        defaultPath = path.join(options.pathToLastFile, 'define.xml');
    } else {
        defaultPath = 'define.xml';
    }
    let result = await dialog.showSaveDialog(
        mainWindow,
        {
            title: 'Export Define-XML',
            filters,
            defaultPath,
        }
    );
    // In case there is no extension specified in the filename - use xml
    if (result && result.filePath !== undefined && path.extname(result.filePath) === '') {
        result.filePath = result.filePath + '.xml';
    }

    try {
        saveFile(mainWindow, data, originalData, options, result);
    } catch (error) {
        mainWindow.send('snackbar', { type: 'error', message: error.message });
    }
};

module.exports = saveAs;
