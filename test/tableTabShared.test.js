// @ts-check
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

import { describe, expect, it } from 'vitest';
import { oidSelection, withSelected } from 'tabs/shared/selection.js';
import { codeListsPage, currentPage, shownPage, stepPage } from 'tabs/shared/paging.js';
import { matchingRows } from 'tabs/shared/search.js';
import { handleTableKeys } from 'tabs/shared/keys.js';

describe('selection', () => {
    it('keeps the list when nothing changes', () => {
        const list = ['a'];
        expect(withSelected(list, 'a', true)).toBe(list);
        expect(withSelected(list, 'b', false)).toBe(list);
        expect(withSelected(list, 'b', true)).toEqual(['a', 'b']);
        expect(withSelected(list, 'a', false)).toEqual([]);
    });

    it('is kept in the state of the component', () => {
        const component = {
            state: { selectedRows: [] },
            setState (patch) { Object.assign(this.state, typeof patch === 'function' ? patch(this.state) : patch); },
        };
        const { selection, clean } = oidSelection(component);
        selection().onSelect({ oid: 'a' }, true);
        expect(selection().isSelected({ oid: 'a' })).toBe(true);
        selection().onSelectAll(true, [{ oid: 'b' }, { oid: 'c' }]);
        expect(component.state.selectedRows).toEqual(['b', 'c']);
        clean();
        expect(component.state.selectedRows).toEqual([]);
    });
});

describe('pages, search and keys', () => {
    it('reads the stored page', () => {
        expect(currentPage({ A: { page: 2 } }, 'A')).toBe(2);
        expect(currentPage({ A: {} }, 'A')).toBe(0);
        expect(currentPage({}, 'A')).toBe(0);
        expect(shownPage(true, 'All', { A: { page: 2 } }, 'A', 100)).toBe(0);
        expect(shownPage(false, 25, { A: { page: 2 } }, 'A', 100)).toBe(0);
        expect(shownPage(true, 25, { A: { page: 2 } }, 'A', 100)).toBe(2);
        // Rows were deleted or filtered
        expect(shownPage(true, 25, { A: { page: 2 } }, 'A', 50)).toBe(1);
        expect(shownPage(true, 25, { A: { page: 2 } }, 'A', 0)).toBe(0);
    });

    it('is case-sensitive only with capitals and skips the OIDs', () => {
        const rows = [{ oid: 'age', name: 'AGE', length: 3 }];
        expect(matchingRows(rows, 'ag')).toHaveLength(1);
        expect(matchingRows(rows, 'Ag')).toHaveLength(0);
        expect(matchingRows(rows, 'age')).toHaveLength(1);
        expect(matchingRows([{ oid: 'age' }], 'age')).toHaveLength(0);
    });

    it('does what the table can do', () => {
        const calls = [];
        const paging = { pagination: {}, groupOid: 'A', rowCount: () => 3, rowsPerPage: 2, onChange: page => calls.push(page) };
        const press = keyCode => handleTableKeys(/** @type {any} */ ({ ctrlKey: true, keyCode }), {
            paging, searchField: { current: { focus: () => calls.push('focus') } },
        });
        [219, 221, 78, 70].forEach(press);
        expect(calls).toEqual([1, 'focus']);
    });

    it('stays within the pages with Ctrl+[ and Ctrl+]', () => {
        const press = (keyCode, page, rowCount = 3, rowsPerPage = 2) => {
            const calls = [];
            handleTableKeys(/** @type {any} */ ({ ctrlKey: true, keyCode }), {
                paging: { pagination: { A: { page } }, groupOid: 'A', rowCount: () => rowCount, rowsPerPage, onChange: next => calls.push(next) },
            });
            return calls;
        };
        expect(press(221, 0)).toEqual([1]);
        expect(press(221, 1)).toEqual([]);
        expect(press(221, 0, 4)).toEqual([1]);
        expect(press(221, 0, 0)).toEqual([]);
        expect(press(221, 0, 3, 'All')).toEqual([]);
        expect(press(219, 0)).toEqual([]);
        // A stored page which is not there anymore
        expect(press(219, 5)).toEqual([0]);
        expect(press(221, 5)).toEqual([1]);
        expect(stepPage(1, -1, 5, 2)).toBe(0);
    });

    it('stores the page of the Codelists table under a name', () => {
        expect(codeListsPage).toBe('codeLists');
        // A state of an older version has the page under "undefined": the first page is shown
        expect(currentPage({ undefined: { page: 2 } }, codeListsPage)).toBe(0);
    });
});

describe('deleting the selected rows', () => {
    it('does nothing when nothing is selected', () => {
        const component = {
            state: { selectedRows: [] },
            setState (patch) { Object.assign(this.state, patch); },
        };
        const removed = [];
        const { deleteSelected } = oidSelection(component);
        deleteSelected(oids => removed.push(oids));
        expect(removed).toEqual([]);
        component.state.selectedRows = ['a'];
        deleteSelected(oids => removed.push(oids));
        expect(removed).toEqual([['a']]);
        expect(component.state.selectedRows).toEqual([]);
    });
});
