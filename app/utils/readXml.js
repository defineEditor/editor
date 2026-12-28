/***********************************************************************************
* This file is part of Visual Define-XML Editor. A program which allows to review  *
* and edit XML files created using the CDISC Define-XML standard.                  *
* Copyright (C) 2018, 2019 Dmitry Kolosov                                          *
*                                                                                  *
* Visual Define-XML Editor is free software: you can redistribute it and/or modify *
* it under the terms of version 3 of the GNU Affero General Public License         *
*                                                                                  *
* Visual Define-XML Editor is distributed in the hope that it will be useful,      *
* but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY   *
* or FITNESS FOR A PARTICULAR PURPOSE. See the GNU Affero General Public License   *
* version 3 (http://www.gnu.org/licenses/agpl-3.0.txt) for more details.           *
***********************************************************************************/

// @ts-check
import { fs } from 'platform';
import xmlToObject from './xmlToObject.js';

const entities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: '\'' };

// It is in the header, which the parsed object does not keep
/** @param {string} xml */
export const getStylesheetLocation = xml => {
    const [, attributes = ''] = xml.match(/<\?xml-stylesheet(\s[^]*?)\?>/) || [];
    const [, , location] = attributes.match(/\shref\s*=\s*(['"])([^]*?)\1/) || [];
    return location && location.replace(/&(amp|lt|gt|quot|apos);/g, (entity, name) => entities[/** @type {keyof typeof entities} */ (name)]);
};

/** @param {string} pathToXml */
function readXml (pathToXml) {
    return fs.readFile(pathToXml, 'utf8').then(xmlData => {
        return { data: xmlToObject(xmlData), stylesheetLocation: getStylesheetLocation(xmlData) };
    });
}

export default readXml;
