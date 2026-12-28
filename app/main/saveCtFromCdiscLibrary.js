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

import { fs } from 'platform';
import parseCdiscCodeLists from '../parsers/parseCdiscCodelists.js';
import { describeCodeLists, zipCodeLists } from './ctContent.js';
import { ctEntry, ctFolder, ctInfo, storeCt } from './ctStorage.js';

const saveCtFromCdiscLibrary = async (mainWindow, controlledTerminology) => {
    try {
        await fs.mkdir(ctFolder(), { recursive: true });
    } catch (error) {
        let msg = 'Failed creating a folder for Controlled Terminology storage: ' + ctFolder() + '. Error: ' + error;
        mainWindow.webContents.send('ctFolderError', msg);
        return;
    }

    let stdCodeLists = {};

    try {
        let stdCodeListOdm = parseCdiscCodeLists(controlledTerminology);
        const pathToCt = await storeCt(stdCodeListOdm.fileOid, await zipCodeLists(stdCodeListOdm, ctInfo()));

        let terminologyType = controlledTerminology.label.replace(/^\s*(\S+).*/, '$1');
        if (terminologyType.toLowerCase() === 'protocol') {
            terminologyType = 'Protocol';
        } else if (terminologyType.toLowerCase() === 'define-xml') {
            terminologyType = 'Def-XML';
        } else if (/glossary|glosarry/i.test(controlledTerminology.label)) {
            terminologyType = 'Glossary';
        }
        stdCodeLists[stdCodeListOdm.fileOid] = ctEntry(describeCodeLists(stdCodeListOdm), pathToCt, terminologyType);
    } catch (error) {
        let msg = 'Could not parse CDISC Controlled Terminology. Error: ' + error;
        mainWindow.webContents.send('saveCtFromCdiscLibraryError', msg);
    }

    mainWindow.webContents.send('controlledTerminologyData', stdCodeLists);
};

export default saveCtFromCdiscLibrary;
