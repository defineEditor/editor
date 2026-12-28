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

/** Hides what is not applicable to the codelist and divides the width; changes the columns given */
export function applyCodedValueColumnRules (columns, codeList) {
    if (codeList.codeListType !== 'decoded') {
        columns.decode.hidden = true;
    }
    if (codeList.standardOid === undefined) {
        columns.ccode.hidden = true;
    }
    /** @type {Record<string, number>} */
    const widths = {
        decode: columns.decode.hidden !== true ? 50 : 0,
        rank: columns.rank.hidden !== true ? 10 : 0,
        ccode: columns.ccode.hidden !== true ? 10 : 0,
    };
    widths.value = 99 - widths.decode - widths.rank - widths.ccode;
    Object.keys(columns).forEach(columnName => {
        if (Object.keys(widths).includes(columnName)) {
            columns[columnName].width = widths[columnName].toString() + '%';
        }
    });
}
