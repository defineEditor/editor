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

import { beforeAll, describe, expect, it } from 'vitest';
import { deepFreeze, loadSyntheticOdm } from './helpers/define.js';
import { buildVariableRows, codeListEditorProps } from 'tabs/variables/rows.js';
import { variableCellUpdate } from 'tabs/variables/saveCell.js';
import { allVlmState, hasValueLevels, toggledVlmState } from 'tabs/variables/vlm.js';
import { allVariablesSelected, selectedItems, withVariableSelected } from 'tabs/variables/selection.js';

let mdv;
let group;
let parentOid;

beforeAll(async () => {
    mdv = deepFreeze((await loadSyntheticOdm()).study.metaDataVersion);
    parentOid = Object.keys(mdv.itemDefs).find(oid => mdv.itemDefs[oid].valueListOid !== undefined);
    group = Object.values(mdv.itemGroups).find(itemGroup => Object.values(itemGroup.itemRefs).some(ref => ref.itemOid === parentOid));
});

const rows = options => buildVariableRows({
    mdv, itemGroupOid: group.oid, defineVersion: mdv.defineVersion, reviewComments: {}, showVlmWithParent: false,
    filter: { isEnabled: false }, searchString: '', columns: { name: {} }, vlmState: undefined, ...options,
});

describe('rows of the Variables table', () => {
    it('puts the value levels of an expanded variable after it', () => {
        const collapsed = rows();
        expect(collapsed).toHaveLength(group.itemRefOrder.length);
        const expanded = rows({ vlmState: { [parentOid]: 'expand' } });
        const parent = expanded.findIndex(row => row.oid === parentOid);
        const valueList = mdv.valueLists[mdv.itemDefs[parentOid].valueListOid];
        expect(expanded.slice(parent + 1, parent + 1 + valueList.itemRefOrder.length).map(row => row.vlmLevel))
            .toEqual(valueList.itemRefOrder.map(() => 1));
        expect(expanded[parent].vlmState).toBe('expand');
    });

    it('shows the variables which match a search', () => {
        const name = mdv.itemDefs[parentOid].name;
        const found = rows({ searchString: name });
        expect(found.map(row => row.oid)).toContain(parentOid);
        expect(rows({ searchString: 'no such text' })).toEqual([]);
    });

    it('applies the filter', () => {
        const name = mdv.itemDefs[parentOid].name;
        const found = rows({ filter: { isEnabled: true, conditions: [{ field: 'name', comparator: 'EQ', selectedValues: [name] }], connectors: [] } });
        expect(found.map(row => row.name)).toEqual([name]);
    });
});

describe('saving a cell of a variable', () => {
    it('does nothing when the value is the same', () => {
        const [row] = rows();
        expect(variableCellUpdate(row, 'dataType', row.dataType, {})).toBeUndefined();
        expect(variableCellUpdate(row, 'roleAttrs', {}, {})).toBeUndefined();
    });

    it('resets the significant digits when the type is not float anymore', () => {
        const row = { oid: 'IT', dataType: 'float', lengthAttrs: { fractionDigits: 2 } };
        expect(variableCellUpdate(row, 'dataType', 'text', { allowSigDigitsForNonFloat: false }))
            .toEqual({ action: 'updateItemDef', args: ['IT', { dataType: 'text', fractionDigits: undefined }] });
        expect(variableCellUpdate(row, 'dataType', 'text', { allowSigDigitsForNonFloat: true })?.args[1]).toEqual({ dataType: 'text' });
    });

    it('updates the ItemRef for the mandatory flag', () => {
        const [row] = rows();
        expect(variableCellUpdate(row, 'mandatory', 'Other', {})).toEqual({
            action: 'updateItemRef', args: [{ itemGroupOid: group.oid, itemRefOid: row.itemRefOid, vlm: false }, 'Other'],
        });
    });
});

describe('value levels and selection', () => {
    it('keeps the global state in step', () => {
        expect(hasValueLevels(group, mdv.itemDefs)).toBe(true);
        expect(toggledVlmState(undefined, 'A')).toEqual({ A: 'expand', global: 'expand' });
        expect(toggledVlmState({ A: 'expand', global: 'expand' }, 'A')).toEqual({ A: 'collaps', global: 'collaps' });
        expect(allVlmState(group, mdv.itemDefs, undefined, 'collaps')).toBeUndefined();
        expect(allVlmState(group, mdv.itemDefs, undefined, 'expand')).toMatchObject({ global: 'expand', [parentOid]: 'expand' });
    });

    it('selects variables and value levels', () => {
        const shown = rows({ vlmState: { [parentOid]: 'expand' } });
        const all = allVariablesSelected(shown, true);
        expect(selectedItems(mdv, group.oid, all)).toHaveLength(shown.length);
        const level = shown.find(row => row.vlmLevel === 1);
        const changed = withVariableSelected(all, level, false);
        expect(changed.selectedVlmRows?.[level.itemGroupOid]).not.toContain(level.itemRefOid);
        expect(all.selectedVlmRows[level.itemGroupOid]).toContain(level.itemRefOid);
        expect(selectedItems(mdv, group.oid, allVariablesSelected(shown, false))).toBeUndefined();
    });
});

describe('the editor of the codelist of a variable', () => {
    it('gets the codelists which there are when it is opened', () => {
        const added = { ...mdv, codeLists: { ...mdv.codeLists, NEW: { oid: 'NEW', name: 'New codelist' } } };
        const [row] = rows({ mdv: added });
        expect(codeListEditorProps({ row, codeLists: mdv.codeLists }).codeLists.NEW.name).toBe('New codelist');
    });
});
