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

// Selection of rows by their ids

/** The list with or without the id; a new list only when it changes */
export function withSelected (list, id, isSelected) {
    if (isSelected === true) {
        return list.includes(id) ? list : [...list, id];
    }
    return list.includes(id) ? list.filter(item => item !== id) : list;
}

/** Selection of a table whose rows are selected by their oid, kept in the state "selectedRows" of the component */
export function oidSelection (component) {
    const onSelect = (row, isSelected) => {
        component.setState(({ selectedRows }) => ({ selectedRows: withSelected(selectedRows, row.oid, isSelected) }));
        return true;
    };
    const onSelectAll = (isSelected, rows) => {
        component.setState({ selectedRows: isSelected === true ? rows.map(row => row.oid) : [] });
        return true;
    };
    return {
        selection: () => ({
            isSelected: row => component.state.selectedRows.includes(row.oid),
            onSelect,
            onSelectAll,
        }),
        /** Calls the function with the selected oids, if there are any, and clears the selection */
        deleteSelected: remove => {
            const { selectedRows } = component.state;
            if (selectedRows.length > 0) {
                remove(selectedRows);
                component.setState({ selectedRows: [] });
            }
        },
        clean: () => {
            if (component.state.selectedRows.length > 0) {
                component.setState({ selectedRows: [] });
            }
        },
    };
}
