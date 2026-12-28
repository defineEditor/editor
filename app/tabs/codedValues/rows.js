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

import getCodeListData from 'utils/getCodeListData.js';
import getCodedValuesAsText from 'utils/getCodedValuesAsText.js';
import { matchingRows } from 'tabs/shared/search.js';

/** The rows of the Coded Values table and the title of the codelist; columns are used by the search */
export function buildCodedValueRows ({ codeList, stdCodeList, defineVersion, searchString, columns }) {
    let filteredOids = new Set();
    if (searchString) {
        const data = getCodedValuesAsText({ codeList, defineVersion, columns });
        filteredOids = new Set(matchingRows(data, searchString).map(row => (row.oid)));
    }
    const { codeListTable, codeListTitle } = /** @type {any} */ (getCodeListData)(codeList, defineVersion);
    const codedValues = codeListTable
        .filter(item => (!searchString || filteredOids.has(item.oid)))
        .map(item => ({ ...item, codeList, stdCodeList }));
    return { codeListTitle, codedValues };
}
