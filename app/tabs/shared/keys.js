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

import { currentPage, stepPage } from './paging.js';

/**
 * Shortcuts of a table: Ctrl+[ and Ctrl+] change the page, Ctrl+N adds, Ctrl+F searches
 * @param {KeyboardEvent} event
 * @param {{ paging?: { pagination: object, groupOid?: string, rowCount: () => number, rowsPerPage: number | 'All',
 *         onChange: (page: number) => void },
 *     onAdd?: () => void, searchField?: { current: any } }} actions those which the table has
 */
export function handleTableKeys (event, { paging, onAdd, searchField }) {
    if (paging !== undefined && event.ctrlKey && (event.keyCode === 219 || event.keyCode === 221)) {
        const page = currentPage(paging.pagination, paging.groupOid);
        const next = stepPage(page, event.keyCode === 219 ? -1 : 1, paging.rowCount(), paging.rowsPerPage);
        if (next !== page) {
            paging.onChange(next);
        }
    }
    if (onAdd !== undefined && event.ctrlKey && event.keyCode === 78) {
        onAdd();
    } else if (searchField !== undefined && event.ctrlKey && (event.keyCode === 70)) {
        searchField.current.focus();
    }
}
