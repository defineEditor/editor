import { beforeAll, describe, expect, it } from 'vitest';
import copyUtils from 'utils/copyUtils.js';
import compareMethods from 'utils/compareMethods.js';
import { FormalExpression } from 'core/defineStructure.js';
import { deepFreeze, loadSyntheticOdm } from './helpers/define.js';

const noOids = () => ({ itemGroups: [], itemDefs: [], methods: [], comments: [], codeLists: [], whereClauses: [], valueLists: [] });

let mdv;
beforeAll(async () => {
    mdv = deepFreeze((await loadSyntheticOdm()).study.metaDataVersion);
});

describe('copyUtils', () => {
    const copy = extra => copyUtils.copyItemGroups({
        mdv, sourceMdv: mdv, sameDefine: true, itemGroupList: ['IG.ADLB'], existingOids: noOids(), ...extra,
    });

    it('copies a dataset with new OIDs, VLM, methods and comments', () => {
        const { itemGroups, itemGroupComments } = copy();
        const [result] = Object.values(itemGroups);
        const group = result.itemGroup;
        expect(group.oid).not.toBe('IG.ADLB');
        expect(group.itemRefOrder.map(oid => result.itemDefs[group.itemRefs[oid].itemOid].name)).toEqual(['USUBJID', 'PARAMCD', 'AVAL']);
        expect(Object.keys(result.itemDefs)).toHaveLength(5);
        Object.keys(result.itemDefs).forEach(oid => expect(mdv.itemDefs[oid]).toBeUndefined());
        expect(Object.keys(result.valueLists)).toHaveLength(1);
        expect(Object.keys(result.whereClauses)).toHaveLength(2);
        // where clauses now point to the copied selection variable
        Object.values(result.whereClauses).forEach(wc => {
            expect(wc.rangeChecks[0].itemGroupOid).toBe(group.oid);
            expect(result.itemDefs[wc.rangeChecks[0].itemOid].name).toBe('PARAMCD');
        });
        expect(Object.keys(result.methods)).toHaveLength(2); // detached: one per referencing ItemRef
        expect(group.commentOid).not.toBe('COM.DS');
        expect(Object.keys(itemGroupComments)).toEqual([group.commentOid]);
        expect(result.codeLists).toEqual({}); // same Define: codelists are reused
    });

    // CURRENT BEHAVIOUR: detachComments/detachMethods = false keep variable-level links, but the
    // dataset comment is copied regardless (possibly unintended).
    it('keeps method links, but still copies the dataset comment, when not detaching', () => {
        const { itemGroups, itemGroupComments } = copy({ detachMethods: false, detachComments: false });
        const [result] = Object.values(itemGroups);
        expect(result.methods).toEqual({});
        expect(result.comments).toEqual({});
        const methodOids = Object.values(result.itemRefs[result.itemGroup.oid]).map(ref => ref.methodOid).filter(Boolean);
        expect(methodOids).toEqual(['MT.AVAL']);
        expect(result.itemGroup.commentOid).not.toBe('COM.DS');
        expect(Object.keys(itemGroupComments)).toEqual([result.itemGroup.commentOid]);
    });

    it('reuses identical codelists, methods and comments from another Define', () => {
        const [result] = Object.values(copy({ sameDefine: false, detachMethods: false, detachComments: false }).itemGroups);
        expect(result.codeLists).toEqual({});
        expect(result.methods).toEqual({});
        expect(result.comments).toEqual({});
        expect(Object.values(result.itemDefs).map(item => item.codeListOid).filter(Boolean)).toEqual(['CL.PARAMCD']);
    });

    it('copies selected CDISC Library items', () => {
        const result = copyUtils.copyVariablesFromCdiscLibrary({
            items: [{ name: 'STUDYID', core: 'Req', codeListInfo: {} }],
            itemGroupOid: 'IG.ADSL',
            mdv,
            options: {},
            existingOids: noOids(),
        });
        const [itemRef] = Object.values(result.itemRefs['IG.ADSL']);
        expect(itemRef.mandatory).toBe('Yes');
        expect(Object.keys(result.itemDefs)).toEqual([itemRef.itemOid]);
    });

    it('treats methods with different formal expressions as different', () => {
        const method = mdv.methods['MT.AVAL'];
        expect(compareMethods(method, { ...method, formalExpressions: [{ context: 'SAS 9.4', value: 'other;' }] })).toBe(false);
        expect(compareMethods(method, { ...method, formalExpressions: [] })).toBe(false);
    });

    it('treats equal formal expressions as equal whatever their object type or blank fields', () => {
        const method = mdv.methods['MT.AVAL'];
        const withExpression = expression => ({ ...method, formalExpressions: [expression] });
        expect(compareMethods(
            withExpression(new FormalExpression({ value: 'a;' })),
            withExpression({ context: '', value: 'a;' }),
        )).toBe(true);
    });
});
