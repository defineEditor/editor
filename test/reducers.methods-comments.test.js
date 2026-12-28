import { beforeAll, describe, expect, it } from 'vitest';
import * as types from 'constants/action-types';
import methods from 'reducers/methods.js';
import comments from 'reducers/comments.js';
import { Comment, Method } from 'core/defineStructure.js';
import { deepFreeze, loadSyntheticOdm, refOid } from './helpers/define.js';

let mdv;
beforeAll(async () => {
    mdv = deepFreeze((await loadSyntheticOdm()).study.metaDataVersion);
});

describe('methods reducer', () => {
    const describeItem = (prevMethod, nextMethod, itemRefOid = 'IR.x') => ({
        type: types.UPD_ITEMDESCRIPTION,
        source: { vlm: false, itemGroupOid: 'IG.ADLB', itemRefOid, oid: 'IT.x' },
        prevObj: { method: prevMethod },
        updateObj: { method: nextMethod },
    });

    it('adds a method and registers its source', () => {
        const method = { ...new Method({ oid: 'MT.NEW', name: 'New' }) };
        const state = methods(mdv.methods, describeItem(undefined, method));
        expect(state['MT.NEW'].sources.itemGroups).toEqual({ 'IG.ADLB': ['IR.x'] });
        expect(mdv.methods['MT.NEW']).toBeUndefined();
        expect(method.sources.itemGroups).toEqual({});
    });

    it('updates a method in place of the old one', () => {
        const method = mdv.methods['MT.AVAL'];
        const state = methods(mdv.methods, describeItem(method, { ...method, name: 'Renamed' }));
        expect(state['MT.AVAL'].name).toBe('Renamed');
        expect(method.name).toBe('Algorithm for AVAL');
    });

    it('unlinks a source and deletes the method with its last source', () => {
        const ref = refOid(mdv.itemGroups['IG.ADLB'], 'IT.ADLB.AVAL');
        const method = mdv.methods['MT.AVAL'];
        const unlinked = methods(mdv.methods, describeItem(method, undefined, ref));
        expect(unlinked['MT.AVAL'].sources.itemGroups).toEqual({});
        const vlmRef = refOid(mdv.valueLists['VL.ADLB.AVAL'], 'IT.ADLB.AVAL.ALT');
        const removed = methods(unlinked, {
            type: types.DEL_VARS,
            source: { itemGroupOid: 'IG.ADLB' },
            deleteObj: { methodOids: {}, vlmMethodOids: { 'MT.AVAL': { 'VL.ADLB.AVAL': [vlmRef] } } },
        });
        expect(removed).toEqual({});
    });
});

describe('comments reducer', () => {
    const source = { oid: 'IG.ADSL' };

    it('adds a dataset comment and registers its source', () => {
        const comment = { ...new Comment({ oid: 'COM.NEW' }) };
        const state = comments(mdv.comments, { type: types.ADD_ITEMGROUPCOMMENT, source: { type: 'itemGroups', oid: 'IG.ADSL' }, comment });
        expect(state['COM.NEW'].sources.itemGroups).toEqual(['IG.ADSL']);
        expect(mdv.comments['COM.NEW']).toBeUndefined();
        expect(comment.sources.itemGroups).toEqual([]);
    });

    it('updates a comment', () => {
        const comment = { ...mdv.comments['COM.DS'], descriptions: [{ lang: 'en', value: 'Changed' }] };
        const state = comments(mdv.comments, { type: types.UPD_ITEMGROUPCOMMENT, source, comment });
        expect(state['COM.DS'].descriptions[0].value).toBe('Changed');
        expect(mdv.comments['COM.DS'].descriptions[0].value).toBe('Dataset comment');
    });

    it('deletes a comment with a single source and only unlinks a shared one', () => {
        const action = comment => ({ type: types.DEL_ITEMGROUPCOMMENT, source: { type: 'itemGroups', oid: 'IG.ADLB' }, comment });
        const single = comments(mdv.comments, action(mdv.comments['COM.DS']));
        expect(single['COM.DS']).toBeUndefined();
        const shared = { ...mdv.comments['COM.DS'], sources: { ...mdv.comments['COM.DS'].sources, itemGroups: ['IG.ADLB', 'IG.ADSL'] } };
        const unlinked = comments(mdv.comments, action(deepFreeze(shared)));
        expect(unlinked['COM.DS'].sources.itemGroups).toEqual(['IG.ADSL']);
    });
});
