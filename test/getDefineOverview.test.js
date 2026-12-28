import { describe, expect, it } from 'vitest';
import getDefineOverview from 'utils/getDefineOverview.js';

const item = (label, origins = [], valueListOid) => ({
    descriptions: label === undefined ? [] : [{ value: label }],
    origins: origins.map(type => ({ type })),
    valueListOid,
});

const refs = list => Object.fromEntries(list.map(([itemOid, methodOid], index) => [`IR.${index}`, { itemOid, methodOid }]));

const mdv = (variables, itemDefs, { valueLists = {}, leafs = {} } = {}) => ({
    itemGroups: { 'IG.1': { itemRefs: refs(variables) } },
    itemDefs,
    valueLists,
    methods: { 'MT.1': {} },
    codeLists: { 'CL.1': {}, 'CL.2': {} },
    leafs,
});

describe('getDefineOverview', () => {
    it('returns zeros for an empty document', () => {
        expect(getDefineOverview({ itemGroups: {}, itemDefs: {}, valueLists: {}, methods: {}, codeLists: {} })).toEqual({
            counts: { datasets: 0, variables: 0, codeLists: 0, documents: 0 },
            completeness: { labelled: { done: 0, total: 0 }, origin: { done: 0, total: 0 }, method: { done: 0, total: 0 } },
        });
    });

    it('counts variables, labels, origins and methods', () => {
        const result = getDefineOverview(mdv(
            [['A'], ['B', 'MT.1'], ['C', 'MT.missing'], ['D']],
            { A: item('Label', ['Collected']), B: item('  ', ['Derived']), C: item(undefined, ['Derived']), D: item('D', ['']) },
            { leafs: { L1: {} } },
        ));
        expect(result.counts).toEqual({ datasets: 1, variables: 4, codeLists: 2, documents: 1 });
        expect(result.completeness).toEqual({
            labelled: { done: 2, total: 4 },
            origin: { done: 3, total: 4 },
            method: { done: 1, total: 2 },
        });
    });

    it('takes origin and method from the value level records when the variable has no origin', () => {
        const itemDefs = {
            A: item('A', [], 'VL.A'),
            B: item('B', [], 'VL.B'),
            V1: item('1', ['Derived']),
            V2: item('2', ['Assigned']),
            V3: item('3'),
        };
        const valueLists = {
            'VL.A': { itemRefs: refs([['V1', 'MT.1'], ['V2']]) },
            'VL.B': { itemRefs: refs([['V1'], ['V3']]) },
        };
        const result = getDefineOverview(mdv([['A'], ['B']], itemDefs, { valueLists }));
        // Value level records are not variables
        expect(result.counts.variables).toBe(2);
        expect(result.completeness.origin).toEqual({ done: 1, total: 2 });
        expect(result.completeness.method).toEqual({ done: 1, total: 2 });
    });

    it('counts a reference to an undefined variable as incomplete', () => {
        const result = getDefineOverview(mdv([['missing']], {}));
        expect(result.counts.variables).toBe(1);
        expect(result.completeness.labelled).toEqual({ done: 0, total: 1 });
        expect(result.completeness.origin).toEqual({ done: 0, total: 1 });
    });
});
