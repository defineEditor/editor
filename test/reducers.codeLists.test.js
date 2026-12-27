import { beforeAll, describe, expect, it } from 'vitest';
import * as types from 'constants/action-types';
import codeLists from 'reducers/codeLists.js';
import { deepFreeze, loadSyntheticOdm } from './helpers/define.js';

let state;
const values = codeList => codeList.itemOrder.map(oid => (codeList.codeListItems || codeList.enumeratedItems)[oid].codedValue);
const oidOf = (codeList, value) => codeList.itemOrder.find(oid => (codeList.codeListItems || codeList.enumeratedItems)[oid].codedValue === value);

beforeAll(async () => {
    state = deepFreeze((await loadSyntheticOdm()).study.metaDataVersion.codeLists);
});

describe('codeLists reducer', () => {
    it('adds, renames and deletes a codelist', () => {
        const added = codeLists(state, { type: types.ADD_CODELIST, updateObj: { oid: 'CL.NEW', name: 'New', codeListType: 'decoded' } });
        expect(added['CL.NEW'].name).toBe('New');
        const renamed = codeLists(state, { type: types.UPD_CODELIST, oid: 'CL.SEX', updateObj: { name: 'Gender' } });
        expect(renamed['CL.SEX'].name).toBe('Gender');
        const deleted = codeLists(state, { type: types.DEL_CODELISTS, deleteObj: { codeListOids: ['CL.SEX'] } });
        expect(Object.keys(deleted)).toEqual(['CL.PARAMCD', 'CL.ROLE']);
        expect(state['CL.SEX'].name).toBe('Sex');
    });

    it('adds, updates and deletes coded values', () => {
        const added = codeLists(state, {
            type: types.ADD_CODEDVALUE, codeListOid: 'CL.SEX', updateObj: { codedValue: 'U', decodedValue: 'Unknown', orderNumber: 2 },
        });
        expect(values(added['CL.SEX'])).toEqual(['F', 'U', 'M', 'X']);

        const oid = oidOf(state['CL.SEX'], 'M');
        const updated = codeLists(state, { type: types.UPD_CODEDVALUE, source: { codeListOid: 'CL.SEX', oid }, updateObj: { codedValue: 'MALE' } });
        expect(values(updated['CL.SEX'])).toEqual(['F', 'MALE', 'X']);

        const deleted = codeLists(state, { type: types.DEL_CODEDVALUES, codeListOid: 'CL.SEX', deletedOids: [oid] });
        expect(values(deleted['CL.SEX'])).toEqual(['F', 'X']);
        expect(values(state['CL.SEX'])).toEqual(['F', 'M', 'X']);
    });

    it('converts an enumerated codelist to decoded', () => {
        const next = codeLists(state, { type: types.UPD_CODELIST, oid: 'CL.PARAMCD', updateObj: { codeListType: 'decoded' } });
        expect(next['CL.PARAMCD'].enumeratedItems).toBeUndefined();
        expect(values(next['CL.PARAMCD'])).toEqual(['ALT', 'AST']);
    });

    // CURRENT BEHAVIOUR, latent defect (reducers/codeLists.js deleteCodedValues): an unknown OID gives
    // indexOf === -1, and splice(-1, 1) drops the last entry of itemOrder although the item itself stays.
    it('drops the last order entry when asked to delete an unknown coded value', () => {
        const next = codeLists(state, { type: types.DEL_CODEDVALUES, codeListOid: 'CL.SEX', deletedOids: ['unknown'] });
        expect(values(next['CL.SEX'])).toEqual(['F', 'M']);
        expect(Object.keys(next['CL.SEX'].codeListItems)).toHaveLength(3);
    });
});
