// @ts-check
/***********************************************************************************
 * This file is part of Visual Define-XML Editor. A program which allows to review  *
 * and edit XML files created using the CDISC Define-XML standard.                  *
 * Copyright (C) 2019 Dmitry Kolosov                                                *
 *                                                                                  *
 * Visual Define-XML Editor is free software: you can redistribute it and/or modify *
 * it under the terms of version 3 of the GNU Affero General Public License         *
 *                                                                                  *
 * Visual Define-XML Editor is distributed in the hope that it will be useful,      *
 * but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY   *
 * or FITNESS FOR A PARTICULAR PURPOSE. See the GNU Affero General Public License   *
 * version 3 (http://www.gnu.org/licenses/agpl-3.0.txt) for more details.           *
 ***********************************************************************************/

import { dialog } from 'platform';
import { importCtFiles } from './ctStorage.js';

const addControlledTerminology = async (mainWindow) => {
    const { filePaths, canceled } = await dialog.showOpenDialog({
        title: 'Add Controlled Terminology',
        filters: [{ name: 'XML', extensions: ['xml'] }],
        properties: ['openFile', 'multiSelections']
    });
    if (!canceled && filePaths !== undefined && filePaths.length > 0) {
        mainWindow.webContents.send('scanCtFolderStarted', filePaths.length);
        let stdCodeLists = {};
        try {
            stdCodeLists = await importCtFiles(mainWindow, filePaths, (file, error) => 'Could not parse CT file. Error: ' + error);
        } finally {
            // Also ends the progress indication
            mainWindow.webContents.send('controlledTerminologyData', stdCodeLists);
        }
    }
};

export default addControlledTerminology;
