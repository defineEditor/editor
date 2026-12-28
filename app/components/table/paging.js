/***********************************************************************************
* This file is part of Visual Define-XML Editor. A program which allows to review  *
* and edit XML files created using the CDISC Define-XML standard.                  *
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

// The rows of one page. perPage: a number or 'All'. Rows for which isChild is true (value levels)
// belong to the row before them and do not count
export function pageRows (rows, page, perPage, isChild = () => false) {
    if (perPage === 'All') {
        return rows;
    }
    let group = -1;
    return rows.filter(row => {
        // A child may come first when a filter hides its parent
        if (group === -1 || !isChild(row)) {
            group += 1;
        }
        return group >= page * perPage && group < (page + 1) * perPage;
    });
}
