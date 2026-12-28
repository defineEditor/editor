import { describe, expect, it } from 'vitest';
import { cleanPastedText, convertLayout, convertTabs, rowsToCsv, toCsv } from 'utils/importMetadata/layout.js';
import { parseCsv } from 'utils/csv.js';

const options = { trimValues: false };

describe.each([[',', 'csv'], ['\t', 'excel']])('toCsv with %j (%s)', (delimiter, layout) => {
    const roundTrip = rows => parseCsv(toCsv(rows, delimiter), { delimiter });

    it('keeps values in the column of their name when rows have different fields', () => {
        const rows = [{ dataset: 'ADSL', label: 'A' }, { variable: 'SEX', dataset: 'ADLB' }];
        expect(toCsv(rows, delimiter).split('\n')[0]).toBe(['dataset', 'label', 'variable'].join(delimiter));
        expect(roundTrip(rows)).toEqual([
            { dataset: 'ADSL', label: 'A', variable: '' },
            { dataset: 'ADLB', label: '', variable: 'SEX' },
        ]);
    });

    it('quotes delimiters, quotes and line breaks', () => {
        const rows = [{
            quoted: '"Yes"', inner: 'say "no"', lines: 'a\nb', windows: 'a\r\nb', carriage: 'a\rb', both: `x${delimiter}"y`,
        }, { [`na${delimiter}me "1"`]: 'value' }];
        const result = roundTrip(rows);
        expect(result[0]).toMatchObject(rows[0]);
        expect(result[1]).toMatchObject(rows[1]);
    });

    it('converts missing, null and non-string values', () => {
        expect(roundTrip([{ a: undefined, b: null, c: 1, d: false }])).toEqual([{ b: '', c: '1', d: 'false' }]);
    });

    it('does not lose a row with one blank value', () => {
        expect(roundTrip([{ a: '' }, { a: 'x' }])).toEqual([{ a: '' }, { a: 'x' }]);
    });

    it('converts a table to text and back', () => {
        const rows = [{ a: '1', b: `2${delimiter}3` }];
        const text = convertLayout(rows, 'table', layout, options);
        expect(convertLayout(text, layout, 'table', options)).toEqual(rows);
    });
});

describe('convertLayout', () => {
    it('keeps blank data blank and reports invalid text', () => {
        expect(convertLayout('', 'csv', 'table', options)).toEqual([]);
        expect(convertLayout([], 'table', 'excel', options)).toBe('');
        expect(convertLayout(false, 'excel', 'table', options)).toEqual([]);
        expect(convertLayout('a,b', 'csv', 'table', options)).toBe(false);
        expect(convertLayout('a\n"b', 'csv', 'excel', options)).toBe(false);
    });

    it('lists the tabs which cannot be converted', () => {
        const { data, failed } = convertTabs(['a\n1', 'a\n"b', ''], 'csv', 'table', options);
        expect(data).toEqual([[{ a: '1' }], false, []]);
        expect(failed).toEqual([1]);
    });
});

describe('rowsToCsv', () => {
    it('has the columns of all rows, also the blank ones', () => {
        const text = rowsToCsv([{ dataset: 'ADSL', label: undefined }, { dataset: 'ADLB', label: undefined, pages: '1' }]);
        expect(text).toBe('dataset,label,pages\nADSL,,\nADLB,,1');
    });

    it('quotes commas, quotes and line breaks', () => {
        const row = { codeList: 'A, B', codedValue: '"x"', code: 'a\r\nb' };
        expect(parseCsv(rowsToCsv([row]))).toEqual([row]);
    });

    it('keeps the given columns and is blank without rows', () => {
        expect(rowsToCsv([{ b: '2', a: '1' }], ['a', 'b'])).toBe('a,b\n1,2');
        expect(rowsToCsv([], ['a'])).toBe('');
    });
});

describe('cleanPastedText', () => {
    it('removes blank rows copied from Excel with Windows line breaks', () => {
        const text = cleanPastedText('a\tb\r\n1\t2\r\n\t\r\n3\t4\r\n\t\r\n', 'excel');
        expect(parseCsv(text, { delimiter: '\t' })).toEqual([{ a: '1', b: '2' }, { a: '3', b: '4' }]);
    });

    it('removes blank rows and the line breaks at the end of CSV', () => {
        expect(cleanPastedText('a,b\n,\n1,2\n\n', 'csv')).toBe('a,b\n\n1,2');
    });
});
