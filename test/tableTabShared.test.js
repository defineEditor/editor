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
import { currentPage, shownPage } from 'tabs/shared/paging.js';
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
        expect(shownPage(true, 'All', { A: { page: 2 } }, 'A')).toBe(0);
        expect(shownPage(false, 25, { A: { page: 2 } }, 'A')).toBe(0);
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
        const paging = { pagination: {}, groupOid: 'A', onChange: page => calls.push(page) };
        const press = keyCode => handleTableKeys(/** @type {any} */ ({ ctrlKey: true, keyCode }), {
            paging, searchField: { current: { focus: () => calls.push('focus') } },
        });
        [219, 221, 78, 70].forEach(press);
        expect(calls).toEqual([1, 'focus']);
    });
});
