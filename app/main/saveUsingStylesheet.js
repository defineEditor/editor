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
import { appInfo, dialog, exportDocument } from 'platform';

export const stylesheetFormats = ['html', 'pdf'];

// WebKitGTK writes no links into a PDF
export const lacksLinks = filePath => appInfo.platform === 'linux' && filePath.toLowerCase().endsWith('pdf');

export const noLinksMessage = 'PDF files created on Linux do not contain links.';

// Writes the Define-XML as HTML or PDF (by the extension of savePath), using the stylesheet it refers
// to if that exists beside the file, otherwise the bundled one. Returns where the file was written,
// or undefined if the user cancelled.
/**
 * @param {string} savePath
 * @param {any} odm
 * @param {import('./grantedFiles.js').GrantOptions} [options]
 */
const saveUsingStylesheet = async (savePath, odm, { title, filters } = {}) => {
    const xml = createDefine(odm, { version: odm.study.metaDataVersion.defineVersion });
    let filePath = savePath;
    try {
        await exportDocument(filePath, xml, odm.stylesheetLocation);
    } catch (error) {
        if (error.code !== 'EFORBIDDEN') {
            throw error;
        }
        const result = await dialog.showSaveDialog({ title, filters, defaultPath: savePath });
        if (result.canceled) {
            return undefined;
        }
        filePath = result.filePath;
        await exportDocument(filePath, xml, odm.stylesheetLocation);
    }
    return filePath;
};

export default saveUsingStylesheet;
