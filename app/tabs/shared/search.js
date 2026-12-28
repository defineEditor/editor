// @ts-check
/***********************************************************************************
* This file is part of Visual Define-XML Editor. A program which allows to review  *
* and edit XML files created using the CDISC Define-XML standard.                  *
* Copyright (C) 2018, 2019 Dmitry Kolosov                                          *
* Copyright (C) 2026 Visual Define-XML Editor contributors                         *
*                                                                                  *
* Visual Define-XML Editor is free software: you can redistribute it and/or modify *
* it under the terms of version 3 of the GNU Affero General Public License         *
*                                                                                  *
* Visual Define-XML Editor is distributed in the hope that it will be useful,      *
* but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY   *
* or FITNESS FOR A PARTICULAR PURPOSE. See the GNU Affero General Public License   *
* version 3 (http://www.gnu.org/licenses/agpl-3.0.txt) for more details.           *
***********************************************************************************/

/**
 * Rows (with text values) in which some value, except of the OIDs, contains the string.
 * The search is case-sensitive only when the string contains capital letters
 */
export function matchingRows (rows, searchString) {
    const caseSensitive = /[A-Z]/.test(searchString);
    return rows.filter(row => Object.keys(row)
        .filter(item => (!item.toUpperCase().includes('OID')))
        .some(item => typeof row[item] === 'string' &&
            (caseSensitive ? row[item] : row[item].toLowerCase()).includes(searchString)));
}
