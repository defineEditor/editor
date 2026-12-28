import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import convertImportMetadata, { handleBlankAttributes, removeBlankAttributes } from 'utils/convertImportMetadata.js';
import { deepFreeze, loadSyntheticOdm } from './helpers/define.js';

// The converter reads the current Define from the Redux store, which needs a browser window
const store = vi.hoisted(() => ({ state: undefined }));
vi.mock('store/index.js', () => ({ default: { getState: () => ({ present: store.state }) } }));

let odm;
const options = { removeMissingCodedValues: false, ignoreBlanks: true };
const setOptions = extra => {
    store.state = deepFreeze({
        odm,
        ui: { main: { metadataImportOptions: { ...options, ...extra } } },
        stdConstants: { dataTypes: ['text', 'integer', 'float'] },
    });
};
const convert = parts => convertImportMetadata({
    dsData: [], varData: [], codeListData: [], codedValueData: [], resultDisplayData: [], analysisResultData: [], ...parts,
});
const only = object => {
    expect(Object.values(object)).toHaveLength(1);
    return Object.values(object)[0];
};

beforeAll(async () => {
    odm = await loadSyntheticOdm();
});
beforeEach(() => setOptions());

describe('convertImportMetadata', () => {
    it('updates the label of an existing dataset (name is upper-cased)', () => {
        const { dsResult } = convert({ dsData: [{ dataset: 'adsl', label: 'New label' }] });
        expect(dsResult.newItemGroups).toEqual({});
        expect(dsResult.updatedItemGroups['IG.ADSL'].descriptions).toEqual([{ lang: 'en', value: 'New label' }]);
    });

    it('creates a new dataset with variables, a method and a comment', () => {
        const result = convert({
            dsData: [{ dataset: 'ADAE', label: 'Adverse Events' }],
            varData: [{ dataset: 'ADAE', variable: 'aeterm', dataType: 'text', length: '200', method: 'Copy AE.AETERM', comment: 'Note' }],
        });
        const group = only(result.dsResult.newItemGroups);
        expect(group).toMatchObject({ name: 'ADAE', purpose: 'Analysis' });
        const added = only(result.varResult);
        const itemDef = only(added.newItemDefs);
        expect(itemDef).toMatchObject({ name: 'AETERM', fieldName: 'AETERM', dataType: 'text', length: '200' });
        expect(only(added.newItemRefs)).toMatchObject({ itemOid: itemDef.oid, methodOid: only(result.methodResult).oid });
        expect(itemDef.commentOid).toBe(only(result.commentResult).oid);
    });

    it('reports only changed variables', () => {
        const unchanged = convert({ varData: [{ dataset: 'ADSL', variable: 'SEX', length: '1' }] });
        expect(unchanged.varResult).toEqual({});
        const changed = convert({ varData: [{ dataset: 'ADSL', variable: 'SEX', length: '2' }] });
        expect(changed.varResult['IG.ADSL'].updatedItemDefs['IT.ADSL.SEX'].length).toBe('2');
    });

    it('handles blank cells according to ignoreBlanks', () => {
        const row = { varData: [{ dataset: 'ADSL', variable: 'SEX', comment: '' }] };
        expect(convert(row).varResult).toEqual({});
        setOptions({ ignoreBlanks: false });
        const result = convert(row);
        expect(result.removedSources.comments).toEqual({ 'COM.SEX': { itemDefs: ['IT.ADSL.SEX'] } });
        expect(result.varResult['IG.ADSL'].updatedItemDefs['IT.ADSL.SEX'].commentOid).toBeUndefined();
    });

    it('creates codelists and coded values', () => {
        const result = convert({
            codeListData: [{ codeList: 'Yes No', type: 'Decoded', dataType: 'text' }],
            codedValueData: [{ codeList: 'Yes No', codedValue: 'Y', decode: 'Yes' }],
        });
        const codeList = only(result.codeListResult.newCodeLists);
        expect(codeList).toMatchObject({ name: 'Yes No', codeListType: 'decoded' });
        // coded values of a codelist created by the same import end up in newCodeLists
        expect(only(codeList.codeListItems)).toMatchObject({ codedValue: 'Y', decodes: [{ lang: 'en', value: 'Yes' }] });
    });

    it('removes coded values absent from the import when removeMissingCodedValues is set', () => {
        setOptions({ removeMissingCodedValues: true });
        const { codeListResult } = convert({ codedValueData: [{ codeList: 'Sex', codedValue: 'F' }] });
        const sex = codeListResult.updatedCodeLists['CL.SEX'];
        expect(sex.itemOrder.map(oid => sex.codeListItems[oid].codedValue)).toEqual(['F']);
        expect(Object.keys(sex.codeListItems)).toEqual(sex.itemOrder);
    });

    it('rejects unknown datasets, codelists and data types', () => {
        expect(() => convert({ varData: [{ dataset: 'NOPE', variable: 'X' }] })).toThrow('Dataset NOPE is not defined.');
        expect(() => convert({ codedValueData: [{ codeList: 'Nope', codedValue: '1' }] })).toThrow('Codelist Nope is not defined.');
        expect(() => convert({ varData: [{ dataset: 'ADSL', variable: 'SEX', dataType: 'bogus' }] })).toThrow('Invalid **dataType** value');
    });
});

describe('removeBlankAttributes', () => {
    it('cleans nested objects when recursive, keeping arrays and null', () => {
        const source = { a: '', b: { c: '', d: 'x', e: undefined }, list: [{ f: '', g: 1 }, '', ['h']], n: null };
        const result = removeBlankAttributes(source, true);
        expect(result).toStrictEqual({ b: { d: 'x' }, list: [{ g: 1 }, '', ['h']], n: null });
        expect(source.b).toEqual({ c: '', d: 'x', e: undefined });
    });

    it('leaves nested objects alone when not recursive', () => {
        expect(removeBlankAttributes({ a: '', b: { c: '' } })).toStrictEqual({ b: { c: '' } });
    });
});

describe('handleBlankAttributes', () => {
    const source = () => ({ label: '', nothing: null, list: ['', { domain: '' }], nested: { comment: '' } });

    it('keeps arrays and null when blank values are removed', () => {
        expect(handleBlankAttributes(source(), true, true)).toEqual({ nothing: null, list: ['', {}], nested: {} });
    });

    it('keeps arrays and null when blank values reset attributes', () => {
        const result = handleBlankAttributes(source(), false, true);
        expect(result).toStrictEqual({ label: '', nothing: null, list: ['', { domain: undefined }], nested: { comment: undefined } });
        expect(Array.isArray(result.list)).toBe(true);
    });
});
