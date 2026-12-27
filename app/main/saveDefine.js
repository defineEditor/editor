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
import { path, report } from 'platform';
import copyStylesheet from './copyStylesheet.js';
import { createNogz } from './writeDefineObject.js';
import { writeGrantedFile } from './grantedFiles.js';

// Content per format. HTML and PDF need the stylesheet transformation, which is not ported yet:
// add their writers here (or handle them beside this map) once it is.
const writers = {
    xml: data => createDefine(data.odm, { version: data.odm.study.metaDataVersion.defineVersion }),
    nogz: data => createNogz({ ...data, odm: data.originalOdm }),
};

// Returns false if the user cancelled
const writeDefine = async (data, extension, options, pathToFile) => {
    const written = await writeGrantedFile(pathToFile, await writers[extension](data), { title: 'Save Define-XML' });
    if (written === undefined) {
        return false;
    }
    const stylesheetLocation = data.odm && data.odm.stylesheetLocation;
    if (extension === 'xml' && options.addStylesheet === true && stylesheetLocation) {
        await copyStylesheet(stylesheetLocation, written);
    }
    return true;
};

// Save Define-XML
const saveDefine = async (mainWindow, data, options) => {
    let saved = false;
    try {
        const formats = options.saveDefineXmlFormats;
        if (formats.length > 0 && options.pathToFile !== undefined) {
            const defineDir = path.dirname(options.pathToFile);
            const fileName = path.basename(options.pathToFile).replace(/(.*)\..*/, '$1');
            const unsupported = formats.filter(extension => writers[extension] === undefined);
            let allWritten = true;
            // Iterate through all save formats
            for (const extension of formats.filter(extension => writers[extension] !== undefined)) {
                const pathToFile = path.join(defineDir, fileName + '.' + extension);
                allWritten = await writeDefine(data, extension, options, pathToFile) && allWritten;
            }
            if (unsupported.length > 0) {
                report(`${unsupported.join(', ').toUpperCase()} export is not available in this version yet, these files were not written`);
            }
            saved = allWritten && unsupported.length === 0;
        }
    } finally {
        // Blank Define ID will identify that the file was not saved
        mainWindow.webContents.send('defineSaved', saved ? data.defineId : undefined);
    }
};

export default saveDefine;
