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
import { buildCodedValueRows } from 'tabs/codedValues/rows.js';
import { codedValueUpdate, newExtendedValue } from 'tabs/codedValues/saveCell.js';
import { applyCodedValueColumnRules } from 'tabs/codedValues/columnRules.js';
import { canAddCodedValue } from 'tabs/codedValues/standard.js';
import { codeListUse } from 'tabs/codedValues/usedBy.js';
import { loadSyntheticOdm } from './helpers/define.js';

const stdCodeLists = extensible => ({
    S: {
        nciCodeOids: { C1: 'CL' },
        codeLists: {
            CL: { codeListExtensible: extensible, codeListItems: { 1: { codedValue: 'Y', alias: { name: 'C49488' }, decodes: [] } } },
        },
    },
});
const codeList = { codeListType: 'enumerated', standardOid: 'S', alias: { context: 'nci:ExtCodeID', name: 'C1' }, enumeratedItems: { a: { codedValue: 'N' } }, itemOrder: ['a'] };
const save = (value, extensible, options = {}) => codedValueUpdate({ value: 'old' }, 'value', value, {
    codeList, stdCodeLists: stdCodeLists(extensible), lang: 'en', stripWhitespaces: true, allowNonExtExtension: false, ...options,
});

describe('saving a coded value', () => {
    it('takes the code of the standard codelist', () => {
        expect(save('Y', 'No')).toEqual({ update: { codedValue: 'Y', alias: { name: 'C49488' } } });
    });

    it('extends only extensible codelists', () => {
        expect(save('Q', 'Yes')).toEqual({ update: { codedValue: 'Q', extendedValue: 'Yes' } });
        expect(save('Q', 'No')?.error?.message).toContain('not extensible');
        expect(save('N', 'Yes')?.error?.message).toContain('already exists');
        expect(newExtendedValue(codeList, stdCodeLists('Yes'))).toBe('Yes');
        expect(newExtendedValue(codeList, stdCodeLists('No'))).toBeUndefined();
    });

    it('does nothing when the value is the same', () => {
        expect(save('old', 'Yes')).toBeUndefined();
        expect(save(' old ', 'Yes')).toBeUndefined();
    });

    it('checks the trimmed value, which is saved', () => {
        expect(save(' N ', 'Yes')?.error?.message).toBe('Value N already exists');
        expect(save(' Y ', 'No')).toEqual({ update: { codedValue: 'Y', alias: { name: 'C49488' } } });
        // Without the option the spaces are part of the value
        expect(save(' N ', 'Yes', { stripWhitespaces: false })?.update).toEqual({ codedValue: ' N ', extendedValue: 'Yes' });
    });
});

describe('rows and use of a codelist', () => {
    it('builds the rows which match a search', async () => {
        const mdv = (await loadSyntheticOdm()).study.metaDataVersion;
        const list = Object.values(mdv.codeLists).find(item => item.codeListType === 'decoded');
        const build = searchString => buildCodedValueRows({
            codeList: list, stdCodeList: undefined, defineVersion: mdv.defineVersion, searchString, columns: { value: {}, decode: {} },
        });
        const { codedValues } = build('');
        expect(codedValues).toHaveLength(list.itemOrder.length);
        expect(build(codedValues[0].value).codedValues.map(row => row.oid)).toContain(codedValues[0].oid);
        expect(build('no such value').codedValues).toEqual([]);
    });

    it('shows a menu only for two or more further variables', () => {
        const itemDefs = Object.fromEntries(['A', 'B', 'C'].map(name => [name, { name, sources: { itemGroups: ['IG'] } }]));
        const itemGroups = { IG: { name: 'DS' } };
        const list = { sources: { itemDefs: ['A', 'B', 'C'] } };
        expect(Object.keys(codeListUse(list, itemDefs, itemGroups, 2).shown)).toEqual(['DS.A', 'DS.B', 'DS.C']);
        expect(codeListUse(list, itemDefs, itemGroups, 1).more).toEqual({ 'DS.B': 'IG', 'DS.C': 'IG' });
    });
});

describe('the Coded Values table', () => {
    it('adds no value where the Add button is disabled', () => {
        expect(canAddCodedValue({ codeListType: 'enumerated' }, false)).toBe(true);
        expect(canAddCodedValue({ codeListType: 'enumerated' }, true)).toBe(false);
        expect(canAddCodedValue({ codeListType: 'enumerated', linkedCodeListOid: 'CL' }, false)).toBe(false);
    });

    it('divides the width anew when columns are hidden', () => {
        const columns = { value: {}, decode: {}, rank: { hidden: true }, ccode: {} };
        const list = { codeListType: 'decoded', standardOid: 'S' };
        applyCodedValueColumnRules(columns, list);
        expect(columns.value).toEqual({ width: '39%' });
        columns.decode = { ...columns.decode, hidden: true };
        applyCodedValueColumnRules(columns, list);
        expect(columns.value).toEqual({ width: '89%' });
    });
});
