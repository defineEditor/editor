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

const percent = width => (typeof width === 'string' && width.endsWith('%') ? parseFloat(width) / 100 : undefined);

export const visibleColumns = columns => Object.keys(columns)
    .filter(id => columns[id].hidden !== true)
    .map(id => ({ ...columns[id], id }));

// The width below which the table is scrolled horizontally instead of being shrunk: columns with a
// width in pixels keep it, the others (percentages) need their minWidth
export function minTableWidth (columns, extra = 0) {
    let total = extra;
    let shares = 0;
    columns.forEach(column => {
        const share = percent(column.width);
        if (share === undefined && column.width !== undefined) {
            total += parseFloat(column.width);
        } else {
            total += column.minWidth || 0;
            // A column with a percentage gets that share of the whole table
            if (share > 0 && column.minWidth !== undefined) {
                shares = Math.max(shares, column.minWidth / share);
            }
        }
    });
    return Math.round(Math.max(total, shares));
}
