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

import createDefine from '../core/createDefine.js';
import { path, showPreview } from 'platform';

// The bundled stylesheet is applied, whatever location the Define-XML refers to
const openWithStylesheet = async (mainWindow, odm, pathToDefine) => {
    const xml = createDefine(
        { ...odm, stylesheetLocation: 'define2-0.xsl' },
        { version: odm.study.metaDataVersion.defineVersion },
    );
    // Linked documents are relative to the folder of the Define-XML
    const folder = pathToDefine && path.isAbsolute(pathToDefine) ? path.dirname(pathToDefine) : undefined;
    await showPreview(xml, folder);
};

export default openWithStylesheet;
