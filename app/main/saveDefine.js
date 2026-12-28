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
import { path, report } from 'platform';
import copyStylesheet from './copyStylesheet.js';
import { createNogz } from './writeDefineObject.js';
import { writeGrantedFile } from './grantedFiles.js';
import saveUsingStylesheet, { lacksLinks, noLinksMessage, stylesheetFormats } from './saveUsingStylesheet.js';

// Content per format. HTML and PDF are made from the XML with the stylesheet (saveUsingStylesheet.js).
const writers = {
    xml: data => createDefine(data.odm, { version: data.odm.study.metaDataVersion.defineVersion }),
    nogz: data => createNogz({ ...data, odm: data.originalOdm }),
};

// Returns false if the user cancelled
const writeDefine = async (data, extension, options, pathToFile) => {
    if (stylesheetFormats.includes(extension)) {
        return (await saveUsingStylesheet(pathToFile, data.odm, { title: 'Save Define-XML' })) !== undefined;
    }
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
    let withoutLinks = false;
    try {
        const formats = options.saveDefineXmlFormats;
        if (formats.length > 0 && options.pathToFile !== undefined) {
            const defineDir = path.dirname(options.pathToFile);
            const fileName = path.basename(options.pathToFile).replace(/(.*)\..*/, '$1');
            const supported = extension => writers[extension] !== undefined || stylesheetFormats.includes(extension);
            const unsupported = formats.filter(extension => !supported(extension));
            let allWritten = true;
            // Iterate through all save formats
            for (const extension of formats.filter(supported)) {
                const pathToFile = path.join(defineDir, fileName + '.' + extension);
                allWritten = (await writeDefine(data, extension, options, pathToFile)) && allWritten;
            }
            if (unsupported.length > 0) {
                report(`${unsupported.join(', ').toUpperCase()} export is not available, these files were not written`);
            }
            saved = allWritten && unsupported.length === 0;
            withoutLinks = saved && formats.some(extension => lacksLinks(`.${extension}`));
        }
    } finally {
        // Blank Define ID will identify that the file was not saved
        mainWindow.webContents.send('defineSaved', saved ? data.defineId : undefined);
        // There is one snackbar: this follows, and repeats, the message of a successful save
        if (withoutLinks) {
            mainWindow.webContents.send('snackbar', { type: 'info', message: `File and state were saved. ${noLinksMessage}` });
        }
    }
};

export default saveDefine;
