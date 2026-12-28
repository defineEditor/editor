import { describe, expect, it } from 'vitest';
import { clampPosition, nextPosition } from 'components/table/navigation.js';
import { editorValue, inputKeyAction, isColumnEditable } from 'components/table/editing.js';
import { headerState } from 'components/table/selection.js';
import { pageRows } from 'components/table/paging.js';
import { isSameRow } from 'components/table/rowEquality.js';
import { minTableWidth, visibleColumns } from 'components/table/columns.js';
import compareRows from 'components/table/variableRows.js';
import memoLast from 'utils/memoLast.js';
import columnSettings from 'constants/columns.js';

const cols = ['oid', 'name', 'type'];
const at = (row, col) => ({ row, col });
const move = (from, key, shiftKey = false) => nextPosition(from, { key, shiftKey }, 3, cols);

describe('keyboard navigation', () => {
    it('moves with the arrows and stops at the top and bottom', () => {
        expect(move(at(1, 'name'), 'ArrowUp')).toEqual(at(0, 'name'));
        expect(move(at(1, 'name'), 'ArrowDown')).toEqual(at(2, 'name'));
        expect(move(at(0, 'name'), 'ArrowUp')).toBeNull();
        expect(move(at(2, 'name'), 'ArrowDown')).toBeNull();
    });

    it('wraps to the neighbouring row at the sides', () => {
        expect(move(at(1, 'oid'), 'ArrowLeft')).toEqual(at(0, 'type'));
        expect(move(at(1, 'type'), 'ArrowRight')).toEqual(at(2, 'oid'));
        expect(move(at(1, 'type'), 'Tab')).toEqual(at(2, 'oid'));
        expect(move(at(1, 'oid'), 'Tab', true)).toEqual(at(0, 'type'));
    });

    it('leaves the table at its first and last cell', () => {
        expect(move(at(0, 'oid'), 'Tab', true)).toBeNull();
        expect(move(at(2, 'type'), 'Tab')).toBeNull();
        expect(move(at(1, 'name'), 'a')).toBeNull();
    });

    it('keeps the position inside the table when rows or columns go away', () => {
        expect(clampPosition(at(7, 'type'), 3, cols)).toEqual(at(2, 'type'));
        expect(clampPosition(at(1, 'hidden'), 3, cols)).toEqual(at(1, 'oid'));
        const position = at(1, 'name');
        expect(clampPosition(position, 3, cols)).toBe(position);
    });
});

describe('cell editing', () => {
    const column = { id: 'name', customEditor: {} };

    it('edits columns with an editor, except the key', () => {
        expect(isColumnEditable(column, 'oid')).toBe(true);
        expect(isColumnEditable({ ...column, editable: false }, 'oid')).toBe(false);
        expect(isColumnEditable({ ...column, id: 'oid' }, 'oid')).toBe(false);
        expect(isColumnEditable({ id: 'numVars' }, 'oid')).toBe(false);
        expect(isColumnEditable(undefined, 'oid')).toBe(false);
    });

    it('gives the editor an empty string for a missing value', () => {
        expect(editorValue(undefined)).toBe('');
        expect(editorValue(null)).toBe('');
        expect(editorValue(0)).toBe(0);
    });

    it('saves with Enter, cancels with Escape and saves on leaving with Tab', () => {
        expect(['Enter', 'Escape', 'Tab', 'a'].map(key => inputKeyAction({ key }))).toEqual(['save', 'cancel', 'leave', null]);
    });
});

describe('selection', () => {
    it('gives the state of the header checkbox', () => {
        const rows = [{ oid: 1 }, { oid: 2 }];
        expect(headerState(rows, () => false)).toBe(false);
        expect(headerState(rows, () => true)).toBe(true);
        expect(headerState(rows, row => row.oid === 1)).toBe('indeterminate');
        expect(headerState([], () => true)).toBe(false);
    });
});

describe('paging', () => {
    const rows = ['a', 'b', 'b1', 'b2', 'c', 'd'];
    const isChild = row => row.length > 1;

    it('slices by number', () => {
        expect(pageRows(rows, 1, 4)).toEqual(['c', 'd']);
        expect(pageRows(rows, 0, 'All')).toBe(rows);
        expect(pageRows(rows, 5, 4)).toEqual([]);
    });

    it('keeps value levels with their variable', () => {
        expect(pageRows(rows, 0, 2, isChild)).toEqual(['a', 'b', 'b1', 'b2']);
        expect(pageRows(rows, 1, 2, isChild)).toEqual(['c', 'd']);
    });

    it('counts a value level without its variable when it comes first', () => {
        expect(pageRows(['x1', 'x2', 'y'], 0, 1, isChild)).toEqual(['x1', 'x2']);
    });
});

describe('columns', () => {
    const columns = {
        oid: { width: '48px' },
        name: { width: '30%', minWidth: 180 },
        gone: { width: '500px', hidden: true },
        rest: { width: '99%', minWidth: 250 },
    };

    it('lists the columns which are shown', () => {
        expect(visibleColumns(columns).map(column => column.id)).toEqual(['oid', 'name', 'rest']);
    });

    it('has the width below which the table is scrolled', () => {
        expect(minTableWidth(visibleColumns(columns))).toBe(600);
        expect(minTableWidth(visibleColumns(columns), 48)).toBe(600);
        expect(minTableWidth([{ width: '10%', minWidth: 100 }])).toBe(1000);
        expect(minTableWidth([{ width: '48px' }, { minWidth: 100 }])).toBe(148);
    });

    // A percentage column with a large minWidth would widen the whole table
    it.each(['datasets', 'variables', 'codeLists', 'codedValues', 'resultDisplays'])(
        'does not scroll %s horizontally in a 1400 px window', tab => {
            expect(minTableWidth(visibleColumns(columnSettings[tab]), 48)).toBeLessThanOrEqual(1350);
        });
});

describe('row equality', () => {
    it('compares the values, or uses the function given for a property', () => {
        expect(isSameRow({ a: 1, b: { c: 2 } }, { a: 1, b: { c: 2 } })).toBe(true);
        expect(isSameRow({ a: 1 }, { a: 2 })).toBe(false);
        expect(isSameRow({ a: 1 }, { a: 1, b: undefined })).toBe(false);
        expect(isSameRow({ a: undefined }, { b: undefined })).toBe(false);
        expect(isSameRow({ a: 1 }, { a: 2 }, { a: () => true })).toBe(true);
    });

    const metaData = (itemName, leafs = {}, comments = {}) => ({
        leafs, comments, itemDefs: { IT: { name: itemName, dataType: 'text' } }, itemGroups: {},
    });
    const row = mdv => ({
        mdv,
        description: {},
        nameLabelWhereClause: { whereClause: { rangeChecks: [{ itemOid: 'IT', comparator: 'EQ', checkValues: ['A'] }] } },
    });

    it('renders a variable again only when what it shows of the define changes', () => {
        const leafs = {};
        const comments = {};
        const previous = metaData('PARAM', leafs, comments);
        expect(isSameRow(row(previous), row(metaData('PARAM', leafs, comments)), compareRows)).toBe(true);
        expect(isSameRow(row(previous), row(metaData('PARAMCD', leafs, comments)), compareRows)).toBe(false);
        expect(isSameRow(row(previous), row(metaData('PARAM', {}, comments)), compareRows)).toBe(false);
    });
});

describe('memoLast', () => {
    it('computes again only when a dependency changes', () => {
        const memo = memoLast();
        let count = 0;
        const compute = () => ++count;
        const object = {};
        expect(memo([object, 1], compute)).toBe(1);
        expect(memo([object, 1], compute)).toBe(1);
        expect(memo([{}, 1], compute)).toBe(2);
    });
});
