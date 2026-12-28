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
import { readGrantedFile } from './grantedFiles.js';

const loadControlledTerminology = async (mainWindow, ctToLoad) => {
    let stdCodeLists = {};

    // One by one, as a missing access is asked about in a dialog
    for (const ctId of Object.keys(ctToLoad)) {
        try {
            let zip = new Jszip();
            let data = await readGrantedFile(ctToLoad[ctId].pathToFile, { title: 'Load Controlled Terminology' });
            await zip.loadAsync(data);
            if (!Object.keys(zip.files).includes('ct.json')) {
                throw new Error('Not a Controlled Terminology package');
            }
            const stdCodeListOdm = JSON.parse(await /** @type {import('jszip').JSZipObject} */ (zip.file('ct.json')).async('string'));
            if (ctToLoad[ctId].loadedForReview === true) {
                stdCodeListOdm.loadedForReview = true;
            }
            stdCodeLists[ctId] = stdCodeListOdm;
        } catch (error) {
            stdCodeLists[ctId] = 'Error while reading the file. ' + error;
        }
    }

    mainWindow.webContents.send('loadControlledTerminologyToRender', stdCodeLists);
};

export default loadControlledTerminology;
