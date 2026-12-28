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

/** The key under which the page of the Codelists table is stored; other tables use the oid of their group */
export const codeListsPage = 'codeLists';

/** The page of a group of rows which is stored in the settings of the tab */
export function currentPage (pagination, groupOid) {
    let page;
    if (Object.prototype.hasOwnProperty.call(pagination, groupOid)) {
        page = pagination[groupOid].page;
    }
    return Number.isInteger(page) ? page : 0;
}

const lastPage = (rowCount, rowsPerPage) => (rowsPerPage === 'All' ? 0 : Math.max(Math.ceil(rowCount / rowsPerPage) - 1, 0));

/**
 * The page which is shown: the first one when the rows are not divided into pages, and the last one when rows were
 * deleted or filtered and the stored page does not exist any more
 */
export function shownPage (enabled, rowsPerPage, pagination, groupOid, rowCount) {
    return enabled ? Math.min(currentPage(pagination, groupOid), lastPage(rowCount, rowsPerPage)) : 0;
}

/** The page which Ctrl+[ (step -1) or Ctrl+] (step 1) leads to, within the pages which there are */
export function stepPage (page, step, rowCount, rowsPerPage) {
    const last = lastPage(rowCount, rowsPerPage);
    return Math.min(Math.max(Math.min(page, last) + step, 0), last);
}
