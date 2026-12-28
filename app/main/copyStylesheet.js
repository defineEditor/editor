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

import { report, writeStylesheet } from 'platform';

// Copies the bundled stylesheet next to the written XML. An existing one is not overwritten.
async function copyStylesheet (stylesheetLocation, savePath) {
    try {
        await writeStylesheet(savePath, stylesheetLocation);
    } catch (error) {
        report(`The Define-XML was saved, but the stylesheet was not copied: ${error.message}`, error);
    }
}

export default copyStylesheet;
