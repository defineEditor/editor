import { describe, expect, it } from 'vitest';
import { parseCsv } from 'utils/csv.js';

const tab = { delimiter: '\t' };

describe('parseCsv', () => {
    it('names the values by the first row', () => {
        expect(parseCsv('dataset,variable\nADSL,AVAL.AST\nADLB,AGE\n')).toEqual([
            { dataset: 'ADSL', variable: 'AVAL.AST' },
            { dataset: 'ADLB', variable: 'AGE' },
        ]);
        expect(parseCsv('a\tb\n1,5\t\n', tab)).toEqual([{ a: '1,5', b: '' }]);
        expect(parseCsv('')).toEqual([]);
        expect(parseCsv('a,b\n')).toEqual([]);
    });

    it('reads quoted values', () => {
        expect(parseCsv('a,b,c\n"x,y","say ""hi""",""\n"two\r\nlines","""",z"z')).toEqual([
            { a: 'x,y', b: 'say "hi"', c: '' },
            { a: 'two\r\nlines', b: '"', c: 'z"z' },
        ]);
    });

    it('takes quotes literally which do not enclose the value', () => {
        expect(parseCsv('a,b\n"Yes" or "No",1\n"5" x,2')).toEqual([
            { a: '"Yes" or "No"', b: '1' },
            { a: '"5" x', b: '2' },
        ]);
    });

    it('rejects a quote which is not closed', () => {
        expect(() => parseCsv('a,b\n"x,y\nz,1')).toThrow('Unclosed quote');
    });

    it('accepts any line ends, a byte order mark and empty lines', () => {
        const expected = [{ a: '1' }, { a: '2' }];
        for (const eol of ['\n', '\r\n', '\r']) {
            expect(parseCsv(`\ufeff${eol}a${eol}1${eol}${eol}2${eol}${eol}`)).toEqual(expected);
        }
    });

    it('trims values outside of quotes when asked to', () => {
        const text = ' a , b \n 1 , " 2 " ';
        expect(parseCsv(text, { trim: true })).toEqual([{ a: '1', b: ' 2 ' }]);
        expect(parseCsv(text)).toEqual([{ ' a ': ' 1 ', ' b ': ' " 2 " ' }]);
        expect(parseCsv('a\tb\n\t 2', { ...tab, trim: true })).toEqual([{ a: '', b: '2' }]);
    });

    it('drops columns without a name and cells without a column', () => {
        expect(parseCsv('a,,field2\n1,2,3,4')).toStrictEqual([{ a: '1', field2: '3' }]);
    });

    it('leaves out the attributes for which a short row has no cell', () => {
        expect(parseCsv('a,b,c\n1\n1,,')).toStrictEqual([{ a: '1' }, { a: '1', b: '', c: '' }]);
    });
});
