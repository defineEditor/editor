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

import { dialog, openDocumentFile, path } from 'platform';
import { withGrantedFolder } from './grantedFiles.js';

const showError = (title, message) => dialog.showMessageBox({ type: 'error', title, message });

// Opens a document linked from the Define-XML. Only documents below its folder are opened; the
// permitted file types are enforced by the command itself (src-tauri/src/files.rs).
async function openFileInExternalApp (mainWindow, defineLocation, fileLink) {
    if (!path.isAbsolute(defineLocation)) {
        await showError('File not found', 'The location of the Define-XML is not known. Save it or set the path first.');
        return;
    }
    const pathToFile = path.join(defineLocation, fileLink);
    const relative = path.relative(defineLocation, pathToFile);
    if (/^[a-z][a-z0-9+.-]*:/i.test(fileLink) || path.isAbsolute(fileLink) || path.isAbsolute(relative) || relative.split(/[\\/]/)[0] === '..') {
        await showError('File not opened', 'Only files below the folder of the Define-XML are opened: ' + fileLink);
        return;
    }

    try {
        // Asks for the folder of the Define-XML if it has not been chosen yet
        await withGrantedFolder(
            defineLocation,
            { title: 'Allow access to the folder of the Define-XML', recursive: true },
            folder => openDocumentFile(path.join(folder, relative)),
        );
    } catch (error) {
        if (error.code === 'ENOENT') {
            await showError('File not found', 'File ' + pathToFile + ' could not be found.');
        } else {
            await showError('File not opened', error.message);
        }
    }
}

export default openFileInExternalApp;
