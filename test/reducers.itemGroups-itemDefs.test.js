import { beforeAll, describe, expect, it } from 'vitest';
import * as types from 'constants/action-types';
import itemGroups from 'reducers/itemGroups.js';
import itemDefs from 'reducers/itemDefs.js';
import { ItemDef, ItemGroup, ItemRef } from 'core/defineStructure.js';
import { deepFreeze, loadSyntheticOdm, refOid } from './helpers/define.js';

let mdv;
beforeAll(async () => {
    mdv = (await loadSyntheticOdm()).study.metaDataVersion;
    deepFreeze(mdv);
});

describe('itemGroups reducer', () => {
    const run = action => itemGroups(mdv.itemGroups, action);

    it('adds and deletes datasets', () => {
        const itemGroup = { ...new ItemGroup({ oid: 'IG.NEW', name: 'NEW' }) };
        const added = run({ type: types.ADD_ITEMGROUP, updateObj: { itemGroup } });
        expect(Object.keys(added)).toEqual(['IG.ADSL', 'IG.ADLB', 'IG.NEW']);
        const deleted = run({ type: types.DEL_ITEMGROUPS, deleteObj: { itemGroupOids: ['IG.ADSL'] } });
        expect(Object.keys(deleted)).toEqual(['IG.ADLB']);
        expect(Object.keys(mdv.itemGroups)).toEqual(['IG.ADSL', 'IG.ADLB']);
    });

    it('renames a dataset together with datasetName and the leaf id', () => {
        const state = run({ type: types.UPD_ITEMGROUP, oid: 'IG.ADSL', updateObj: { name: 'ADSL2', description: 'New label' } });
        expect(state['IG.ADSL']).toMatchObject({ name: 'ADSL2', datasetName: 'ADSL2', archiveLocationId: 'LF.ADSL2' });
        expect(state['IG.ADSL'].leaf.id).toBe('LF.ADSL2');
        expect(state['IG.ADSL'].descriptions).toEqual([{ lang: 'en', value: 'New label' }]);
        expect(state['IG.ADLB']).toBe(mdv.itemGroups['IG.ADLB']);
    });

    it('inserts and deletes variables, keeping order and keys consistent', () => {
        const itemRef = { ...new ItemRef({ oid: 'IR.new', itemOid: 'IT.new' }) };
        const added = run({ type: types.ADD_VAR, source: { itemGroupOid: 'IG.ADLB' }, orderNumber: 2, itemRef });
        expect(added['IG.ADLB'].itemRefOrder[1]).toBe('IR.new');
        expect(added['IG.ADLB'].itemRefOrder).toHaveLength(4);

        const key = refOid(mdv.itemGroups['IG.ADLB'], 'IT.ADLB.PARAMCD');
        const deleted = run({ type: types.DEL_VARS, source: { itemGroupOid: 'IG.ADLB' }, deleteObj: { itemRefOids: [key] } });
        expect(deleted['IG.ADLB'].itemRefs[key]).toBeUndefined();
        expect(deleted['IG.ADLB'].itemRefOrder).not.toContain(key);
        expect(deleted['IG.ADLB'].keyOrder).toEqual([refOid(mdv.itemGroups['IG.ADLB'], 'IT.ADSL.USUBJID')]);
    });

    it('updates an ItemRef', () => {
        const oid = refOid(mdv.itemGroups['IG.ADLB'], 'IT.ADLB.AVAL');
        const state = run({ type: types.UPD_ITEMREF, source: { itemGroupOid: 'IG.ADLB', itemRefOid: oid }, updateObj: { mandatory: 'Yes' } });
        expect(state['IG.ADLB'].itemRefs[oid].mandatory).toBe('Yes');
        expect(mdv.itemGroups['IG.ADLB'].itemRefs[oid].mandatory).toBe('No');
    });

    // CURRENT BEHAVIOUR, apparent bug (reducers/itemGroups.js updateItemRefKeyOrder): when a variable which
    // is not yet a key gets keySequence equal to the current number of keys, it is appended after the last key.
    it('appends a new key at the end when its keySequence equals the number of keys', () => {
        const group = mdv.itemGroups['IG.ADLB'];
        const oid = refOid(group, 'IT.ADLB.AVAL');
        const state = run({
            type: types.UPD_ITEMREFKEYORDER,
            source: { itemGroupOid: 'IG.ADLB', itemRefOid: oid },
            prevObj: { orderNumber: 3, keySequence: undefined },
            updateObj: { orderNumber: 3, keySequence: 2 },
        });
        expect(state['IG.ADLB'].keyOrder).toEqual([...group.keyOrder, oid]); // position 3, although 2 was requested
    });

    it('returns the same state for unknown actions', () => {
        expect(run({ type: 'NOPE' })).toBe(mdv.itemGroups);
    });
});

describe('itemDefs reducer', () => {
    const run = action => itemDefs(mdv.itemDefs, action);

    it('adds a variable', () => {
        const itemDef = { ...new ItemDef({ oid: 'IT.new', name: 'NEW' }) };
        const state = run({ type: types.ADD_VAR, itemDef });
        expect(state['IT.new'].name).toBe('NEW');
        expect(mdv.itemDefs['IT.new']).toBeUndefined();
    });

    it('updates attributes and keeps fieldName in step with name', () => {
        const state = run({ type: types.UPD_ITEMDEF, oid: 'IT.ADSL.SEX', updateObj: { name: 'SEXN', dataType: 'integer' } });
        expect(state['IT.ADSL.SEX']).toMatchObject({ name: 'SEXN', fieldName: 'SEXN', dataType: 'integer' });
    });

    it('deletes a variable used by one dataset and only unlinks a shared one', () => {
        const state = run({
            type: types.DEL_VARS,
            source: { itemGroupOid: 'IG.ADSL' },
            deleteObj: { itemDefOids: ['IT.ADSL.SEX', 'IT.ADSL.USUBJID'], vlmItemDefOids: {}, valueListOids: {} },
        });
        expect(state['IT.ADSL.SEX']).toBeUndefined();
        expect(state['IT.ADSL.USUBJID'].sources.itemGroups).toEqual(['IG.ADLB']);
        expect(mdv.itemDefs['IT.ADSL.USUBJID'].sources.itemGroups).toEqual(['IG.ADSL', 'IG.ADLB']);
    });
});
