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

/* global fetch */
import { appInfo, fs, path } from 'platform';
import sampleFile from '../static/sampleStudy/NG.DEF.SAMPLE.SDTM.nogz?url';

async function copySampleStudy (mainWindow) {
    let pathToDefines = path.join(appInfo.dataDir, 'defines');
    let destinationFile = path.join(pathToDefines, 'NG.DEF.SAMPLE.SDTM.nogz');

    await fs.mkdir(pathToDefines, { recursive: true });
    // File already exists
    if (await fs.exists(destinationFile)) {
        return;
    }
    let response = await fetch(sampleFile);
    if (!response.ok) {
        throw new Error('Failed reading the sample study');
    }
    await fs.writeFile(destinationFile, new Uint8Array(await response.arrayBuffer()));
    mainWindow.webContents.send('sampleStudyCopied');
}

export default copySampleStudy;
