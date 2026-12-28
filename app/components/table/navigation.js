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

// Keyboard movement between the cells of a table. A position is { row: index, col: column id }.

// Columns which are not shown are not in colIds. A position in such a column (or a row which is
// gone) is moved to the closest existing one
export function clampPosition (position, rowCount, colIds) {
    if (rowCount === 0 || colIds.length === 0) {
        return position;
    }
    const row = Math.min(Math.max(position.row, 0), rowCount - 1);
    const col = colIds.includes(position.col) ? position.col : colIds[0];
    return row === position.row && col === position.col ? position : { row, col };
}

// The cell a key leads to, or null when there is none (the edge of the table)
export function nextPosition (position, { key, shiftKey }, rowCount, colIds) {
    let { row } = position;
    let col = colIds.indexOf(position.col);
    if (key === 'ArrowUp') {
        row -= 1;
    } else if (key === 'ArrowDown') {
        row += 1;
    } else if (key === 'ArrowLeft' || (key === 'Tab' && shiftKey)) {
        col -= 1;
        if (col < 0) {
            col = colIds.length - 1;
            row -= 1;
        }
    } else if (key === 'ArrowRight' || key === 'Tab') {
        col += 1;
        if (col >= colIds.length) {
            col = 0;
            row += 1;
        }
    } else {
        return null;
    }
    if (row < 0 || row >= rowCount) {
        return null;
    }
    return { row, col: colIds[col] };
}
