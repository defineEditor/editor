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
