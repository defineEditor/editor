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

/** The page of a group of rows which is stored in the settings of the tab */
export function currentPage (pagination, groupOid) {
    let page;
    if (Object.prototype.hasOwnProperty.call(pagination, groupOid)) {
        page = pagination[groupOid].page;
    }
    return Number.isInteger(page) ? page : 0;
}

/** The page which is shown: the first one when the rows are not divided into pages */
export function shownPage (enabled, rowsPerPage, pagination, groupOid) {
    return enabled && rowsPerPage !== 'All' ? currentPage(pagination, groupOid) : 0;
}
