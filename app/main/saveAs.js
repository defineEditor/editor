// @ts-check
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

import createDefine from '../core/createDefine.js';
import { dialog, path } from 'platform';
import copyStylesheet from './copyStylesheet.js';
import { createNogz } from './writeDefineObject.js';
import { writeGrantedFile } from './grantedFiles.js';
import saveUsingStylesheet, { lacksLinks, noLinksMessage, stylesheetFormats } from './saveUsingStylesheet.js';

const filters = [
    { name: 'XML files', extensions: ['xml'] },
    { name: 'HTML files', extensions: ['html'] },
    { name: 'PDF files', extensions: ['pdf'] },
    { name: 'NOGZ files', extensions: ['nogz'] },
];

// Create Define-XML. Returns the path written, or undefined if cancelled.
const saveFile = async (data, originalData, options, filePath) => {
    const title = 'Export Define-XML';
    if (filePath.endsWith('nogz')) {
        return writeGrantedFile(filePath, await createNogz(originalData), { title, filters });
    } else if (filePath.endsWith('xml')) {
        const defineXml = createDefine(data.odm, { version: data.odm.study.metaDataVersion.defineVersion });
        const written = await writeGrantedFile(filePath, defineXml, { title, filters });
        const stylesheetLocation = data.odm && data.odm.stylesheetLocation;
        if (written !== undefined && options.addStylesheet === true && stylesheetLocation) {
            await copyStylesheet(stylesheetLocation, written);
        }
        return written;
    } else if (stylesheetFormats.includes(path.extname(filePath).slice(1).toLowerCase())) {
        return saveUsingStylesheet(filePath, data.odm, { title, filters });
    }
    throw new Error('Only XML, HTML, PDF and NOGZ files can be written: ' + filePath);
};

const saveAs = async (mainWindow, data, originalData, options) => {
    let savedPath = '_cancelled_';
    try {
        let defaultPath;
        if (options.pathToLastFile !== undefined) {
            defaultPath = path.join(options.pathToLastFile, 'define.xml');
        } else {
            defaultPath = 'define.xml';
        }
        let { canceled, filePath } = await dialog.showSaveDialog({ title: 'Export Define-XML', filters, defaultPath });
        if (!canceled && filePath !== undefined) {
            // In case there is no extension specified in the filename - use xml
            if (path.extname(filePath) === '') {
                filePath = filePath + '.xml';
            }
            savedPath = (await saveFile(data, originalData, options, filePath)) || savedPath;
        }
    } finally {
        mainWindow.webContents.send('fileSavedAs', savedPath);
        // There is one snackbar: this follows, and repeats, the message about the saved file
        if (lacksLinks(savedPath)) {
            mainWindow.webContents.send('snackbar', { type: 'info', message: `File saved to ${savedPath}. ${noLinksMessage}` });
        }
    }
};

export default saveAs;
