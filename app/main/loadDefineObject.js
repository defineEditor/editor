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
import { fs } from 'platform';
import definePath from './definePath.js';

async function loadDefineObject (windowObj, defineId, id, pathToFile) {
    let file = pathToFile !== undefined ? pathToFile : definePath(defineId);

    let zip = new Jszip();
    let data = await fs.readFile(file);

    let result = {};

    await zip.loadAsync(data);
    let files = Object.keys(zip.files);

    if (['import', 'search'].includes(id) && files.includes('odm.json')) {
        // Load only the ODM
        let contents = await /** @type {import('jszip').JSZipObject} */ (zip.file('odm.json')).async('string');
        result.odm = JSON.parse(contents);
        if (id === 'import') {
            windowObj.webContents.send('loadDefineObjectForImport', result, id);
        } else {
            windowObj.webContents.send('loadDefineObjectForSearch', result, id);
        }
    } else if (id !== 'import') {
        await Promise.all(files.map(async (file) => {
            let contents = await /** @type {import('jszip').JSZipObject} */ (zip.file(file)).async('string');
            result[file.replace(/\.json$/, '')] = JSON.parse(contents);
        }));
        if (pathToFile !== undefined) {
            windowObj.webContents.send('define', result, pathToFile);
        } else {
            windowObj.webContents.send('loadDefineObjectToRender', result, id);
        }
    }

    return undefined;
}

export default loadDefineObject;
