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

// The table of the editor tabs: keyboard navigation, cell editing with custom editors and row
// selection. All rows are in the DOM (find in page and printing need them); rows are memoised, so
// that only the changed ones are rendered again.
import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { clampPosition, nextPosition } from './navigation.js';
import { editorValue, inputKeyAction, isColumnEditable } from './editing.js';
import { headerState } from './selection.js';
import { isSameRow } from './rowEquality.js';
import { minTableWidth, visibleColumns } from './columns.js';

const SELECT_WIDTH = 48;
// Elements in a cell which have their own use for a click or a key
const CONTROLS = 'a, button, input, textarea, select, [role="button"], [role="combobox"]';
const INPUTS = 'input, textarea, select, [role="combobox"], [contenteditable="true"]';

const noop = () => {};

const formatCell = (column, row) => {
    const value = row[column.id];
    if (column.dataFormat === undefined) {
        return typeof value === 'object' && value !== null ? value.toString() : value;
    }
    const content = column.dataFormat(value, row);
    return React.isValidElement(content) ? content : <div>{content}</div>;
};

const Row = React.memo(function Row ({ row, rowKey, columns, className, selected, focusCol, tabCol, editCol, editId, navigable, api }) {
    return (
        <tr className={className} aria-selected={selected}>
            { selected !== undefined && (
                <td className='dataTable-select'>
                    <input type='checkbox' aria-label='Select row' checked={selected} onChange={noop}/>
                </td>
            )}
            { columns.map(column => {
                const focused = focusCol === column.id;
                const tabIndex = navigable ? (tabCol === column.id ? 0 : -1) : undefined;
                if (editCol === column.id) {
                    const { getElement, customEditorParameters } = column.customEditor;
                    return (
                        <td key={column.id} data-col={column.id} tabIndex={tabIndex} className={focused ? 'dataTable-editing dataTable-focus' : 'dataTable-editing'}>
                            { getElement(value => api.complete(editId, value), {
                                row,
                                defaultValue: editorValue(row[column.id]),
                                onKeyDown: event => api.inputKeyDown(editId, event),
                                ...customEditorParameters,
                            }) }
                        </td>
                    );
                }
                return (
                    <td key={column.id} data-col={column.id} tabIndex={tabIndex} style={column.tdStyle} className={focused ? 'dataTable-focus' : undefined}>
                        { formatCell(column, row) }
                    </td>
                );
            })}
        </tr>
    );
}, (previous, next) => (
    // The row which is edited is always rendered, as its editor may use any property of the row
    next.editCol === undefined && previous.editCol === undefined &&
    previous.columns === next.columns &&
    previous.className === next.className &&
    previous.selected === next.selected &&
    previous.focusCol === next.focusCol &&
    previous.tabCol === next.tabCol &&
    previous.navigable === next.navigable &&
    previous.rowKey === next.rowKey &&
    isSameRow(previous.row, next.row, next.api.compare())
));

Row.propTypes = {
    row: PropTypes.object.isRequired,
    rowKey: PropTypes.string.isRequired,
    columns: PropTypes.array.isRequired,
    className: PropTypes.string,
    selected: PropTypes.bool,
    focusCol: PropTypes.string,
    tabCol: PropTypes.string,
    editCol: PropTypes.string,
    editId: PropTypes.number,
    navigable: PropTypes.bool,
    api: PropTypes.object.isRequired,
};

const SelectAll = ({ state, onChange }) => {
    const ref = useRef(null);
    useLayoutEffect(() => {
        ref.current.indeterminate = state === 'indeterminate';
    });
    return <input ref={ref} type='checkbox' aria-label='Select all rows' checked={state !== false} onChange={onChange}/>;
};

SelectAll.propTypes = {
    state: PropTypes.oneOf([true, false, 'indeterminate']).isRequired,
    onChange: PropTypes.func.isRequired,
};

const DataTable = (props) => {
    const { data, selection, keyboardNav, rowClassName, rowKey = 'oid', resetKey } = props;
    const columns = useMemo(() => visibleColumns(props.columns), [props.columns]);
    const colIds = useMemo(() => columns.map(column => column.id), [columns]);
    const [focus, setFocus] = useState({ row: 0, col: undefined });
    const [editing, setEditing] = useState(null);
    const [lastResetKey, setLastResetKey] = useState(resetKey);
    const [lastKeyboardNav, setLastKeyboardNav] = useState(keyboardNav);
    // Another group of rows is shown (e.g. another dataset), or rows are selected instead of navigated
    if (resetKey !== lastResetKey || keyboardNav !== lastKeyboardNav) {
        setLastResetKey(resetKey);
        setLastKeyboardNav(keyboardNav);
        setFocus({ row: 0, col: undefined });
        setEditing(null);
    }

    const tbody = useRef(null);
    const position = clampPosition(focus, data.length, colIds);
    // Values for the event handlers, which are not created anew on each render
    const latest = useRef(null);
    // Why the focused cell should get the DOM focus: 'show' (no scrolling), 'move' or 'restore'
    const pendingFocus = useRef('show');
    const focusWithin = useRef(false);
    const editingRef = useRef(null);
    const editCount = useRef(0);
    useLayoutEffect(() => {
        latest.current = { props, data, columns, colIds, position, rowKey };
        editingRef.current = editing;
    });

    const api = useMemo(() => {
        const startEdit = (index, col) => {
            const { props, data, columns, rowKey } = latest.current;
            const row = data[index];
            if (!props.editable || row === undefined || !isColumnEditable(columns.find(column => column.id === col), rowKey)) {
                return;
            }
            const current = editingRef.current;
            if (current !== null && current.key === row[rowKey] && current.col === col) {
                return;
            }
            window.getSelection().removeAllRanges();
            editCount.current += 1;
            const next = { key: row[rowKey], col, id: editCount.current };
            editingRef.current = next;
            setEditing(next);
        };
        // value null: cancel. Editors may call this more than once: only the first call counts
        const complete = (id, value) => {
            const current = editingRef.current;
            if (current === null || current.id !== id) {
                return;
            }
            editingRef.current = null;
            const { props, data, rowKey } = latest.current;
            const row = data.find(item => item[rowKey] === current.key);
            if (value !== null && row !== undefined) {
                try {
                    props.onBeforeSaveCell(row, current.col, value);
                } catch (error) {
                    // The editor stays open with the value which could not be saved
                    editingRef.current = current;
                    throw error;
                }
            }
            setEditing(null);
            pendingFocus.current = 'restore';
        };
        const inputKeyDown = (id, event) => {
            const action = inputKeyAction(event);
            if (action === 'save') {
                event.preventDefault();
                complete(id, event.currentTarget.value);
            } else if (action === 'cancel') {
                complete(id, null);
            } else if (action === 'leave') {
                // The editor saves on blur; the focus returns to the cell
                event.preventDefault();
                event.currentTarget.blur();
            }
        };
        const compare = () => latest.current.props.compare;
        return { startEdit, complete, inputKeyDown, compare };
    }, []);

    // The cell of an event, unless it comes from outside the table (e.g. a dialog of an editor)
    const locate = event => {
        const cell = event.target.closest('td');
        if (cell === null || !tbody.current.contains(cell)) {
            return null;
        }
        const index = cell.parentElement.sectionRowIndex;
        if (data[index] === undefined) {
            return null;
        }
        const col = cell.dataset.col;
        const isEditing = editing !== null && editing.key === data[index][rowKey] && editing.col === col;
        return { cell, index, col, isEditing };
    };

    const handleClick = event => {
        const at = locate(event);
        if (at === null || (at.isEditing && event.target !== at.cell)) {
            return;
        }
        if (selection !== undefined) {
            const row = data[at.index];
            const control = event.target.closest(CONTROLS);
            if (control === null || control.getAttribute('type') === 'checkbox') {
                selection.onSelect(row, !selection.isSelected(row));
            }
        }
        if (keyboardNav && at.col !== undefined) {
            setFocus({ row: at.index, col: at.col });
            // A click which closes an editor may lose the focus it would have given to the cell
            if (!at.cell.contains(document.activeElement)) {
                at.cell.focus({ preventScroll: true });
            }
        }
    };

    const handleDoubleClick = event => {
        const at = locate(event);
        if (at !== null && !at.isEditing) {
            api.startEdit(at.index, at.col);
        }
    };

    const handleKeyDown = event => {
        if (!keyboardNav || event.altKey || event.metaKey) {
            return;
        }
        const at = locate(event);
        if (at === null || at.isEditing || at.col === undefined) {
            return;
        }
        const { key } = event;
        if (event.target !== at.cell) {
            // A button in a cell keeps Enter and Space
            if (event.target.closest(INPUTS) !== null || key === 'Enter' || key === ' ') {
                return;
            }
        }
        if (key === 'Enter') {
            event.preventDefault();
            setFocus({ row: at.index, col: at.col });
            api.startEdit(at.index, at.col);
        } else if (key === ' ') {
            event.preventDefault();
        } else {
            const next = nextPosition({ row: at.index, col: at.col }, event, data.length, colIds);
            if (next !== null) {
                event.preventDefault();
                pendingFocus.current = 'move';
                setFocus(next);
            } else if (key.startsWith('Arrow')) {
                event.preventDefault();
            }
        }
    };

    // The first cell is focused when the table is shown, so that the arrow keys work at once
    useLayoutEffect(() => {
        pendingFocus.current = 'show';
    }, [resetKey, keyboardNav]);

    useLayoutEffect(() => {
        const cell = () => {
            const current = latest.current;
            const row = tbody.current && tbody.current.rows[current.position.row];
            return row && row.querySelector(`:scope > td[data-col="${current.position.col || current.colIds[0]}"]`);
        };
        // Nothing else has been given the focus
        const focusIsFree = () => document.activeElement === null || document.activeElement === document.body;
        const reason = pendingFocus.current;
        if (!keyboardNav) {
            return;
        }
        if (reason === 'restore') {
            // After the click or key which closed the editor has moved the focus
            pendingFocus.current = null;
            setTimeout(() => {
                if (focusIsFree() && editingRef.current === null) {
                    cell()?.focus({ preventScroll: true });
                }
            }, 0);
        } else if (reason !== null) {
            const target = cell();
            if (target) {
                pendingFocus.current = null;
                target.focus({ preventScroll: reason === 'show' });
            }
        } else if (focusWithin.current && editing === null && focusIsFree()) {
            // The focused row was replaced, e.g. by another page
            cell()?.focus({ preventScroll: true });
        }
    });

    const selectable = selection !== undefined;
    const minWidth = minTableWidth(columns, selectable ? SELECT_WIDTH : 0);
    const tabRow = keyboardNav ? position.row : -1;

    return (
        <div className='dataTable-container'>
            <table className='dataTable' role='grid' aria-multiselectable={selectable || undefined} style={{ minWidth }}>
                <colgroup>
                    { selectable && <col style={{ width: SELECT_WIDTH }}/> }
                    { columns.map(column => <col key={column.id} style={{ width: column.width }}/>) }
                </colgroup>
                <thead>
                    <tr>
                        { selectable && (
                            <th className='dataTable-select' scope='col'>
                                <SelectAll state={headerState(data, selection.isSelected)} onChange={event => selection.onSelectAll(event.target.checked, data)}/>
                            </th>
                        )}
                        { columns.map(column => <th key={column.id} scope='col' title={column.text} style={column.thStyle}>{column.text}</th>) }
                    </tr>
                </thead>
                <tbody
                    ref={tbody}
                    onClick={handleClick}
                    onDoubleClick={handleDoubleClick}
                    onKeyDown={handleKeyDown}
                    onFocus={() => { focusWithin.current = true; }}
                    onBlur={event => {
                        if (event.relatedTarget !== null && !tbody.current.contains(event.relatedTarget)) {
                            focusWithin.current = false;
                        }
                    }}
                >
                    { data.length === 0 && (
                        <tr><td className='dataTable-empty' colSpan={columns.length + (selectable ? 1 : 0)}>There is no data to display</td></tr>
                    )}
                    { data.map((row, index) => {
                        const key = row[rowKey];
                        const focused = index === tabRow;
                        const col = position.col || colIds[0];
                        const isEditing = editing !== null && editing.key === key;
                        return (
                            <Row
                                key={key}
                                rowKey={key}
                                row={row}
                                columns={columns}
                                className={rowClassName && rowClassName(row)}
                                selected={selectable ? selection.isSelected(row) : undefined}
                                focusCol={focused ? col : undefined}
                                tabCol={focused ? col : undefined}
                                editCol={isEditing ? editing.col : undefined}
                                editId={isEditing ? editing.id : undefined}
                                navigable={keyboardNav}
                                api={api}
                            />
                        );
                    })}
                </tbody>
            </table>
        </div>
    );
};

DataTable.propTypes = {
    // { id: { text, width, minWidth, hidden, editable, tdStyle, thStyle, dataFormat(value, row), customEditor } }
    // customEditor: { getElement(onUpdate, { row, defaultValue, onKeyDown, ...parameters }), customEditorParameters }
    columns: PropTypes.object.isRequired,
    data: PropTypes.array.isRequired,
    rowKey: PropTypes.string,
    editable: PropTypes.bool,
    // (row, columnId, value)
    onBeforeSaveCell: PropTypes.func,
    keyboardNav: PropTypes.bool,
    // { isSelected(row), onSelect(row, selected), onSelectAll(selected, rows) }
    selection: PropTypes.object,
    rowClassName: PropTypes.func,
    // See rowEquality.js
    compare: PropTypes.object,
    // Changes when another group of rows is shown
    resetKey: PropTypes.string,
};

export default DataTable;
