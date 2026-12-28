import { beforeAll, describe, expect, it } from 'vitest';
import * as types from 'constants/action-types';
import codeLists from 'reducers/codeLists.js';
import comments from 'reducers/comments.js';
import controlledTerminology from 'reducers/controlledTerminology/controlledTerminology.js';
import globalVariables from 'reducers/globalVariables.js';
import itemDefs from 'reducers/itemDefs.js';
import methods from 'reducers/methods.js';
import odm from 'reducers/odm.js';
import createDefine from 'core/createDefine.js';
import { CodeList, Comment, ItemDef, Method } from 'core/defineStructure.js';
import createReplacement from 'utils/createReplacement.js';
import { deepFreeze, loadSyntheticOdm } from './helpers/define.js';

const byOid = items => deepFreeze(Object.fromEntries(items.map(item => [item.oid, { ...item }])));
const options = { regex: false, matchCase: true, wholeWord: false, replaceWholeString: false };
const bulkReplace = (attr, oids, updateValue, more = {}) => deepFreeze({
    type: types.UPD_ITEMSBULK,
    updateObj: {
        selectedItems: oids.map(itemDefOid => ({ itemGroupOid: 'IG.X', itemDefOid })),
        fields: [{ attr, updateType: 'replace', updateValue: { ...options, ...updateValue } }],
        ...more,
    },
});
const text = value => [{ lang: 'en', value }];

describe('search and replace', () => {
    it('inserts the replacement as it was typed', () => {
        ['$&', '$$', '$1', "$'"].forEach(target => {
            expect(createReplacement({ ...options, source: 'x', target })('cost x')).toBe('cost ' + target);
        });
    });

    it('uses the groups of a regular expression', () => {
        expect(createReplacement({ ...options, regex: true, source: '(\\d+) mg', target: '$1 g' })('10 mg, 20 mg')).toBe('10 g, 20 g');
    });

    it('finds the text each time it is used', () => {
        const replace = createReplacement({ ...options, source: 'a', target: 'b' });
        expect(['a', 'a', 'c', 'a'].map(replace)).toEqual(['b', 'b', undefined, 'b']);
    });

    it('follows the case, whole word and whole text options', () => {
        expect(createReplacement({ ...options, source: 'AGE', target: 'x' })('age')).toBeUndefined();
        expect(createReplacement({ ...options, matchCase: false, source: 'AGE', target: 'x' })('age')).toBe('x');
        expect(createReplacement({ ...options, wholeWord: true, source: 'age', target: 'x' })('age aged')).toBe('x aged');
        expect(createReplacement({ ...options, replaceWholeString: true, source: 'age', target: 'x' })('age aged')).toBeUndefined();
    });
});

describe('bulk replace of variables', () => {
    const oids = ['IT.A', 'IT.B', 'IT.C', 'IT.D'];
    const variables = byOid(oids.map(oid => new ItemDef({ oid, name: oid, length: 8, codeListOid: 'CL.1', descriptions: text('Old label') })));
    const codeListsOf = sources => byOid(Object.entries(sources).map(([oid, itemDefOids]) => new CodeList({ oid, sources: { itemDefs: itemDefOids } })));

    it('removes a codelist from all selected variables', () => {
        const state = itemDefs(variables, bulkReplace('codeListOid', oids, { source: 'CL.1', target: undefined, replaceWholeString: true }));
        expect(Object.values(state).map(item => item.codeListOid)).toEqual([undefined, undefined, undefined, undefined]);
    });

    it('changes the labels and numeric lengths of all selected variables', () => {
        const labels = itemDefs(variables, bulkReplace('label', oids, { source: 'Old', target: 'New' }));
        expect(Object.values(labels).map(item => item.descriptions[0].value)).toEqual(oids.map(() => 'New label'));
        const lengths = itemDefs(variables, bulkReplace('length', oids, { source: '8', target: '20' }));
        expect(Object.values(lengths).map(item => String(item.length))).toEqual(oids.map(() => '20'));
    });

    it('links only the variables which had the replaced codelist', () => {
        const state = codeListsOf({ 'CL.1': ['IT.A'], 'CL.2': [], 'CL.3': ['IT.B'] });
        const next = codeLists(state, bulkReplace('codeListOid', oids, { source: 'CL.1', target: 'CL.2', replaceWholeString: true }));
        expect(Object.values(next).map(codeList => codeList.sources.itemDefs)).toEqual([[], ['IT.A'], ['IT.B']]);
    });

    it('links the variables without a codelist when the source is blank', () => {
        const state = codeListsOf({ 'CL.1': ['IT.A'], 'CL.2': [] });
        const next = codeLists(state, bulkReplace('codeListOid', oids, { source: '', target: 'CL.2', replaceWholeString: true }));
        expect(next['CL.1'].sources.itemDefs).toEqual(['IT.A']);
        expect(next['CL.2'].sources.itemDefs).toEqual(['IT.B', 'IT.C', 'IT.D']);
    });

    it('keeps the links when a codelist is replaced with itself', () => {
        const state = codeListsOf({ 'CL.1': ['IT.A'] });
        expect(codeLists(state, bulkReplace('codeListOid', oids, { source: 'CL.1', target: 'CL.1' }))).toBe(state);
    });

    it('changes the text of all comments and methods', () => {
        const commentState = byOid(oids.map(oid => new Comment({ oid: 'COM.' + oid, descriptions: text('See x'), sources: { itemDefs: [oid] } })));
        const newComments = comments(commentState, bulkReplace('comment', oids, { source: 'x', target: '$&' }));
        expect(Object.values(newComments).map(item => item.descriptions[0].value)).toEqual(oids.map(() => 'See $&'));

        const methodState = byOid(oids.map(oid => new Method({ oid: 'MT.' + oid, name: oid, descriptions: text('Sum of x'), sources: { itemGroups: { 'IG.X': ['IR.' + oid] } } })));
        const itemDefItemRefMap = { 'IG.X': Object.fromEntries(oids.map(oid => [oid, 'IR.' + oid])) };
        const newMethods = methods(methodState, bulkReplace('method', oids, { source: 'x', target: '$&' }, { itemDefItemRefMap }));
        expect(Object.values(newMethods).map(item => item.descriptions[0].value)).toEqual(oids.map(() => 'Sum of $&'));
    });
});

describe('analysis results metadata', () => {
    let study;
    beforeAll(async () => {
        study = deepFreeze(await loadSyntheticOdm());
    });

    it('can be switched off and on, and saved each time', () => {
        const run = (state, armStatus) => odm(state, { type: types.UPD_ARMSTATUS, updateObj: { armStatus } });
        const off = run(study, false);
        expect(off.study.metaDataVersion.analysisResultDisplays).toEqual({});
        expect(createDefine(off, '2.0.0')).not.toContain('AnalysisResultDisplays');
        const on = run(off, true);
        expect(on.study.metaDataVersion.analysisResultDisplays.resultDisplayOrder).toEqual([]);
        expect(createDefine(on, '2.0.0')).toContain('MetaDataVersion');
    });
});

describe('actions and stored data are not changed in place', () => {
    const terminology = deepFreeze({ byId: { A: { id: 'A', isDefault: true, sources: { defineIds: ['D'] } }, B: { id: 'B' } }, allIds: ['A', 'B'] });
    const reload = ctList => controlledTerminology(terminology, { type: types.CT_RELOAD, updateObj: { ctList } });

    it('drops the terminology which is not in the folder anymore', () => {
        expect(reload({})).toEqual({ byId: {}, allIds: [] });
        const next = reload({ A: { id: 'A', name: 'New' } });
        expect(next.allIds).toEqual(['A']);
        expect(next.byId).toEqual({ A: { id: 'A', name: 'New', isDefault: true, sources: { defineIds: ['D'] } } });
    });

    it('leaves the OID of the study out of the global variables', () => {
        const state = globalVariables(undefined, deepFreeze({ type: types.UPD_GLOBALVARSSTOID, updateObj: { studyOid: 'S.1', studyName: 'Study' } }));
        expect(state).toMatchObject({ studyName: 'Study' });
        expect(state).not.toHaveProperty('studyOid');
    });
});
