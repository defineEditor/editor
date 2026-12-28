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

import { fs, path } from 'platform';
import { importCtFiles } from './ctStorage.js';
import { withGrantedFolder } from './grantedFiles.js';

// All XML files in the folder and its subfolders
export const listXmlFiles = async (pathToDir) => {
    const result = [];
    for (const entry of await fs.readdir(pathToDir)) {
        const file = path.join(pathToDir, entry.name);
        if (/\.xml$/i.test(entry.name) && !entry.isDirectory) {
            result.push(file);
        } else if (entry.isDirectory && !entry.name.startsWith('.')) {
            result.push(...(await listXmlFiles(file)));
        }
    }
    return result;
};

const scanControlledTerminologyFolder = async (mainWindow, controlledTerminologyLocation) => {
    let result = {};
    let started = false;
    try {
        const files = await withGrantedFolder(
            controlledTerminologyLocation,
            { title: 'Select Controlled Terminology Folder', recursive: true },
            listXmlFiles,
        );
        if (files === undefined) {
            return;
        }
        mainWindow.webContents.send('scanCtFolderStarted', files.length);
        started = true;
        result = await importCtFiles(mainWindow, files, (file, error) => 'Could not parse file ' + path.basename(file) + '. ' + (error.message || error));
    } catch (error) {
        const msg = 'Could not read the controlled terminology folder: ' + controlledTerminologyLocation + '. Error: ' + error.message;
        mainWindow.webContents.send('ctFolderError', msg);
        if (!started) {
            return;
        }
    }
    mainWindow.webContents.send('controlledTerminologyData', result);
};

export default scanControlledTerminologyFolder;
