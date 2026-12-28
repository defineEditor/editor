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

// Rules of cell editing

export function isColumnEditable (column, rowKey) {
    return column !== undefined && column.id !== rowKey && column.editable !== false && column.customEditor !== undefined;
}

// What an editor gets as its initial value
export const editorValue = value => (value === null || value === undefined ? '' : value);

// Keys of the text input editors, which pass their key events on
export function inputKeyAction ({ key }) {
    if (key === 'Enter') {
        return 'save';
    }
    if (key === 'Escape') {
        return 'cancel';
    }
    if (key === 'Tab') {
        return 'leave';
    }
    return null;
}
