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

import { dialog, openDocumentFile, path, showDocument } from 'platform';
import { withGrantedFolder } from './grantedFiles.js';

const showError = (title, message) => dialog.showMessageBox({ type: 'error', title, message });

// Opens a document linked from the Define-XML: PDF files in the application (at the page or named
// destination of the link), other documents with the system's application.
async function openDocument (mainWindow, defineLocation, pdfLink) {
    if (!path.isAbsolute(defineLocation)) {
        await showError('File not found', 'The location of the Define-XML is not known. Save it or set the path first.');
        return;
    }
    // It is possible that link contains a page number or named destination
    const [, link, fragment = ''] = pdfLink.match(/^(.*\.\w+)#(.*)$/) || [undefined, pdfLink];
    const pathToDoc = path.join(defineLocation, link);
    const relative = path.relative(defineLocation, path.dirname(pathToDoc));
    // A document outside of the folder of the Define-XML needs access to its own folder
    const outside = relative.split(/[\\/]/)[0] === '..' || path.isAbsolute(relative);
    const folder = outside ? path.dirname(pathToDoc) : defineLocation;
    const open = path.extname(pathToDoc).toLowerCase() === '.pdf'
        ? file => showDocument(file, fragment)
        : openDocumentFile;

    try {
        await withGrantedFolder(
            folder,
            { title: 'Allow access to the folder of the document', recursive: true },
            chosen => open(path.join(chosen, path.relative(folder, pathToDoc))),
        );
    } catch (error) {
        if (error.code === 'ENOENT') {
            await showError('File not found', 'File ' + pathToDoc + ' could not be found.');
        } else {
            await showError('File not opened', error.message);
        }
    }
}

export default openDocument;
