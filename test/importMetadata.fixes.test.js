import { beforeAll, describe, expect, it, vi } from 'vitest';
import convertImportMetadata from 'utils/convertImportMetadata.js';
import { deepFreeze, loadSyntheticOdm } from './helpers/define.js';

const store = vi.hoisted(() => ({ state: undefined }));
vi.mock('store/index.js', () => ({ default: { getState: () => ({ present: store.state }) } }));

let odm;
beforeAll(async () => {
    odm = await loadSyntheticOdm();
});

// Frozen, so that any change of the store fails
const convert = (parts, options = {}) => {
    store.state = deepFreeze({
        odm: structuredClone(odm),
        ui: { main: { metadataImportOptions: { ignoreBlanks: true, ...options } } },
        stdConstants: { dataTypes: ['text', 'integer', 'float'] },
    });
    return convertImportMetadata({ dsData: [], varData: [], codeListData: [], ...parts });
};
const only = object => {
    expect(Object.values(object)).toHaveLength(1);
    return Object.values(object)[0];
};
const analysisResult = changes => ({
    analysisResultData: [{
        resultDisplay: 'Table 1',
        description: odm.study.metaDataVersion.analysisResultDisplays.analysisResults['AR.T1.R1'].descriptions[0].value,
        ...changes,
    }],
});
const variableOids = changes => convert(analysisResult(changes))
    .analysisResultResult.updatedAnalysisResults['AR.T1.R1'].analysisDatasets['IG.ADLB'].analysisVariableOids;

describe('fixes of the metadata import', () => {
    it('keeps the changes of a codelist when its coded values are imported too', () => {
        const { codeListResult } = convert({
            codeListData: [{ codeList: 'Sex', formatName: 'NEWFMT' }],
            codedValueData: [{ codeList: 'Sex', codedValue: 'U', decode: 'Unknown' }],
        });
        const sex = codeListResult.updatedCodeLists['CL.SEX'];
        expect(sex.formatName).toBe('NEWFMT');
        expect(Object.values(sex.codeListItems).map(item => item.codedValue)).toContain('U');
    });

    it.each([true, false])('imports a blank coded value, ignoreBlanks: %s', ignoreBlanks => {
        const codedValueData = [{ codeList: 'Sex', codedValue: '', decode: 'Missing' }];
        const items = convert({ codedValueData }, { ignoreBlanks }).codeListResult.updatedCodeLists['CL.SEX'].codeListItems;
        expect(Object.values(items).find(item => item.codedValue === '').decodes[0].value).toBe('Missing');
    });

    it('keeps the translations of a decode', () => {
        const [oid, item] = Object.entries(odm.study.metaDataVersion.codeLists['CL.SEX'].codeListItems).find(([, { codedValue }]) => codedValue === 'M');
        const original = item.decodes;
        const translations = [{ lang: 'fr', value: 'Homme' }];
        item.decodes = [{ lang: 'de', value: 'Mann', translations }];
        const { codeListResult } = convert({ codedValueData: [{ codeList: 'Sex', codedValue: 'M', decode: 'Herr' }] });
        item.decodes = original;
        expect(codeListResult.updatedCodeLists['CL.SEX'].codeListItems[oid].decodes).toEqual([{ lang: 'de', value: 'Herr', translations }]);
    });

    it('removes the codelist of a variable for a blank cell', () => {
        const result = convert({ varData: [{ dataset: 'ADSL', variable: 'SEX', codeList: '' }] }, { ignoreBlanks: false });
        expect(result.removedSources.codeLists).toEqual({ 'CL.SEX': ['IT.ADSL.SEX'] });
        expect(result.varResult['IG.ADSL'].updatedItemDefs['IT.ADSL.SEX'].codeListOid).toBeUndefined();
    });

    describe('where clauses on a new dataset', () => {
        const rows = whereClause => [
            { dataset: 'ADAE', variable: 'AVAL' },
            { dataset: 'ADAE', variable: 'PARAMCD' },
            { dataset: 'ADAE', variable: 'AVAL.X', whereClause },
        ];
        const check = (varData) => {
            const result = convert({ dsData: [{ dataset: 'ADAE' }], varData });
            const added = only(result.varResult);
            const paramcd = Object.values(added.newItemDefs).find(itemDef => itemDef.name === 'PARAMCD');
            const whereClause = only(result.newWhereClauses);
            expect(whereClause.rangeChecks[0].itemOid).toBe(paramcd.oid);
            expect(only(only(added.newVlmItemRefs)).whereClauseOid).toBe(whereClause.oid);
        };

        it('uses its variables, also those of later rows', () => {
            check(rows('PARAMCD EQ X'));
            check(rows('ADAE.PARAMCD EQ X'));
            const [aval, paramcd, value] = rows('PARAMCD EQ X');
            check([aval, value, paramcd]);
        });

        it('reports an unknown variable, in the order of the rows', () => {
            const varData = [...rows('NOPE EQ 1'), { dataset: 'ADAE', variable: 'NOPE.Y' }];
            expect(() => convert({ dsData: [{ dataset: 'ADAE' }], varData }))
                .toThrow(/^Where Clause \*\*NOPE EQ 1\*\* is invalid\. \n\nVLM variable/);
        });

        it('applies the criteria of an analysis result', () => {
            const result = convert({
                dsData: [{ dataset: 'ADAE' }],
                varData: [{ dataset: 'ADAE', variable: 'PARAMCD' }],
                ...analysisResult({ datasets: 'ADAE', criteria: 'PARAMCD EQ X' }),
            });
            expect(only(result.newWhereClauses).rangeChecks[0].itemOid).toBe(only(only(result.varResult).newItemDefs).oid);
            expect(() => convert({ dsData: [{ dataset: 'ADAE' }], ...analysisResult({ datasets: 'ADAE', criteria: 'PARAMCD EQ X' }) }))
                .toThrow('Where Clause **PARAMCD EQ X** is invalid.');
        });
    });

    it('names the value level whose variable does not exist', () => {
        expect(() => convert({ varData: [{ dataset: 'ADSL', variable: 'NOPE.X' }] }))
            .toThrow('VLM variable **NOPE.X** is referencing non-existent variable NOPE.');
    });

    it('keeps the value list of a variable whose row follows its value levels', () => {
        const result = convert({ varData: [{ dataset: 'ADSL', variable: 'SEX.A' }, { dataset: 'ADSL', variable: 'SEX', label: 'Changed' }] });
        const sex = result.varResult['IG.ADSL'].updatedItemDefs['IT.ADSL.SEX'];
        expect(sex.valueListOid).toBe(only(result.newValueLists).oid);
        expect(sex.descriptions[0].value).toBe('Changed');
    });

    it('matches analysis variables regardless of case', () => {
        expect(variableOids({ variables: 'paramcd' })).toEqual(['IT.ADLB.PARAMCD']);
        expect(() => variableOids({ variables: 'nope' })).toThrow('Variable **nope** specified for analysis result');
    });

    it('accepts repeated spaces between analysis variables', () => {
        expect(variableOids({ variables: 'AVAL  PARAMCD   AVAL' })).toEqual(['IT.ADLB.AVAL', 'IT.ADLB.PARAMCD', 'IT.ADLB.AVAL']);
    });

    it('reports a parameter of an unknown dataset', () => {
        expect(() => convert(analysisResult({ parameter: 'NOPE.X' }))).toThrow('Could not find parameter **NOPE.X** for analysis result');
    });

    it('does not change the where clauses of the Define', () => {
        const { updatedWhereClauses } = convert(analysisResult({ criteria: 'ADLB.PARAMCD EQ AST' }));
        expect(only(updatedWhereClauses).rangeChecks[0].checkValues).toEqual(['AST']);
    });
});

describe('rows which cannot be imported', () => {
    it.each([
        ['dsData', { label: 'x' }, 'dataset', 'dataset'],
        ['varData', { dataset: 'ADSL', variable: '' }, 'variable', 'variable'],
        ['varData', { variable: 'SEX' }, 'variable', 'dataset'],
        ['codeListData', { codeList: '', type: 'decoded' }, 'codelist', 'codeList'],
        ['codedValueData', { codeList: 'Sex', decode: 'Unknown' }, 'coded value', 'codedValue'],
        ['codedValueData', { codedValue: 'F' }, 'coded value', 'codeList'],
        ['resultDisplayData', { description: 'x' }, 'result display', 'resultDisplay'],
        ['analysisResultData', { resultDisplay: 'Table 1', reason: 'x' }, 'analysis result', 'description'],
    ])('names the row without its name (%s %j)', (tab, row, kind, attribute) => {
        expect(() => convert({ [tab]: [row] })).toThrow(`Row 1 of ${kind} metadata has no value of attribute **${attribute}**.`);
    });

    it('counts the blank rows, which are skipped', () => {
        const blank = { dataset: '', variable: '', length: undefined };
        expect(convert({ dsData: [blank], varData: [blank, {}], codeListData: [{ codeList: '' }] }, { ignoreBlanks: false }).varResult).toEqual({});
        expect(() => convert({ varData: [blank, { dataset: 'ADSL', length: '1' }] })).toThrow('Row 2 of variable metadata');
    });

    it('rejects different type and codeListType', () => {
        expect(() => convert({ codeListData: [{ codeList: 'New', type: 'Enumerated', codeListType: 'decoded' }] }))
            .toThrow('Row 1 of codelist metadata has different values of attributes **type** and **codeListType**');
        expect(convert({ codeListData: [{ codeList: 'New', type: 'Decoded', codeListType: 'decoded' }] }).codeListResult).toBeDefined();
    });

    it.each([undefined, 'weird'])('reports the type %s of a new codelist which has coded values', type => {
        const parts = { codeListData: [{ codeList: 'New', type }], codedValueData: [{ codeList: 'New', codedValue: 'A' }] };
        expect(() => convert(parts)).toThrow(type ? 'Invalid value of attribute **type**' : 'Type must be provided for codelist New.');
    });

    it('reports a changed type of a codelist which has coded values', () => {
        const parts = { codeListData: [{ codeList: 'Sex', type: 'external' }], codedValueData: [{ codeList: 'Sex', codedValue: 'U' }] };
        expect(() => convert(parts)).toThrow('Codelist type was changed for existing codelist **Sex**');
    });
});

describe('variables of new datasets and where clauses', () => {
    it('validates the rows of a new dataset as those of an existing one', () => {
        const row = { variable: 'X', dataType: 'bogus', length: 'abc', mandatory: 'maybe' };
        const message = dataset => {
            try {
                convert({ dsData: [{ dataset: 'ADAE' }], varData: [{ ...row, dataset }] });
            } catch (error) {
                return error.message;
            }
        };
        expect(message('ADAE')).toBe(message('ADSL'));
        expect(message('ADAE')).toContain('Invalid **dataType** value "bogus"');
    });

    it('keeps both datasets of an analysis result as sources of their where clause', () => {
        const source = structuredClone(odm);
        const mdv = source.study.metaDataVersion;
        const result = mdv.analysisResultDisplays.analysisResults['AR.T1.R1'];
        result.analysisDatasetOrder.push('IG.ADSL');
        result.analysisDatasets['IG.ADSL'] = { itemGroupOid: 'IG.ADSL', whereClauseOid: 'WC.ALT', analysisVariableOids: [] };
        const original = odm;
        odm = source;
        try {
            const { updatedWhereClauses } = convert(analysisResult({ criteria: 'ADLB.PARAMCD EQ AST\nADLB.PARAMCD EQ AST' }));
            expect(updatedWhereClauses['WC.ALT'].sources.analysisResults['AR.T1.R1']).toEqual(['IG.ADLB', 'IG.ADSL']);
        } finally {
            odm = original;
        }
    });

    it.each([
        ['a variable of the same dataset', 'ADLB', 'ADDED EQ 1'],
        ['a variable of a new dataset', 'ADAE', 'ADAE.ADDED EQ 1'],
    ])('lets a value level of an existing dataset name %s, added below', (label, dataset, whereClause) => {
        const result = convert({
            dsData: [{ dataset: 'ADAE' }],
            varData: [{ dataset: 'ADLB', variable: 'AVAL.X', whereClause }, { dataset, variable: 'ADDED' }],
        });
        const added = Object.values(result.varResult).flatMap(records => Object.values(records.newItemDefs))
            .find(itemDef => itemDef.name === 'ADDED');
        expect(only(result.newWhereClauses).rangeChecks[0].itemOid).toBe(added.oid);
    });

    it('reports different conditions for one where clause', () => {
        // WC.ALT is used by the value level and by the analysis result
        const both = (whereClause, criteria) => convert({
            varData: [{ dataset: 'ADLB', variable: 'AVAL.ALT', whereClause }], ...analysisResult({ criteria }),
        });
        const message = /^Where Clause \*\*ADLB\.PARAMCD EQ "ALT"\*\* is used by different items/;
        expect(() => both('PARAMCD EQ AST', 'PARAMCD EQ ALT')).toThrow(message);
        expect(() => both('PARAMCD EQ ALT', 'PARAMCD EQ AST')).toThrow(message);
        expect(both('PARAMCD EQ AST', 'ADLB.PARAMCD EQ "AST"').updatedWhereClauses['WC.ALT'].rangeChecks[0].checkValues).toEqual(['AST']);
    });

    it('updates the where clause of an existing value level with an added variable', () => {
        const result = convert({
            varData: [{ dataset: 'ADLB', variable: 'AVAL.ALT', whereClause: 'ADDED EQ 1' }, { dataset: 'ADLB', variable: 'ADDED' }],
        });
        const added = only(result.varResult['IG.ADLB'].newItemDefs);
        expect(result.updatedWhereClauses['WC.ALT'].rangeChecks[0].itemOid).toBe(added.oid);
    });
});
