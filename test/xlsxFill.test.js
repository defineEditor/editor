import { readFileSync } from 'node:fs';
import Jszip from 'jszip';
import { beforeAll, describe, expect, it } from 'vitest';
import { maxCellLength, openWorkbook } from 'utils/xlsxFill.js';

const template = readFileSync(new URL('../app/static/templates/reviewCommentsTemplate.xlsx', import.meta.url));
// Summary and All Comments, in the order of the template
const summary = 'xl/worksheets/sheet1.xml';
const allComments = 'xl/worksheets/sheet8.xml';

const contents = async data => {
    const zip = await Jszip.loadAsync(data);
    const files = await Promise.all(Object.values(zip.files).map(async file => [file.name, await file.async('string')]));
    return Object.fromEntries(files);
};
const fill = async (sheet, start, values) => {
    const workbook = await openWorkbook(template);
    await workbook.setValues(sheet, start, values);
    return contents(await workbook.toUint8Array());
};
const cell = (xml, reference) => xml.match(new RegExp(`<c r="${reference}"[^>]*?(?:/>|>.*?</c>)`, 's'))?.[0];
const text = (reference, value, style = '') => `<c r="${reference}"${style} t="inlineStr"><is><t xml:space="preserve">${value}</t></is></c>`;

describe('xlsxFill', () => {
    let original;
    beforeAll(async () => {
        original = await contents(template);
    });

    it('changes only the sheet which is written to', async () => {
        const result = await fill('Summary', 'A3', [['Datasets', 4, 1]]);
        expect(Object.keys(result)).toEqual(Object.keys(original));
        Object.keys(original).filter(name => name !== summary).forEach(name => expect(result[name]).toBe(original[name]));
    });

    it('keeps the styles of the cells and writes numbers as numbers', async () => {
        const xml = (await fill('Summary', 'A3', [['Datasets', 4, 0], ['Variables', 2.5, true]]))[summary];
        expect(cell(xml, 'A3')).toBe(text('A3', 'Datasets', ' s="5"'));
        expect(cell(xml, 'B3')).toBe('<c r="B3" s="6"><v>4</v></c>');
        expect(cell(xml, 'C3')).toBe('<c r="C3" s="7"><v>0</v></c>');
        expect(cell(xml, 'B4')).toBe('<c r="B4" s="6"><v>2.5</v></c>');
        expect(cell(xml, 'C4')).toBe('<c r="C4" s="7" t="b"><v>1</v></c>');
        // Everything outside the written cells is as before
        const rest = sheet => sheet.replace(/<row r="[34]".*?<\/row>/gs, '');
        expect(rest(xml)).toBe(rest(original[summary]));
    });

    it('adds rows and cells in order, of any length, and extends the used range', async () => {
        const xml = (await fill('All Comments', 'A2', [['a'], ['b', null, 'c'], [], ['d', undefined, '']]))[allComments];
        expect(xml).toContain('<row r="2">' + text('A2', 'a') + '</row><row r="3">' + text('A3', 'b') + text('C3', 'c') +
            '</row><row r="5">' + text('A5', 'd') + text('C5', '') + '</row></sheetData>');
        expect(xml).toContain('<dimension ref="A1:I5"');
        const wide = (await fill('All Comments', 'Z10', [[1, 2]]))[allComments];
        expect(wide).toContain('<row r="10"><c r="Z10"><v>1</v></c><c r="AA10"><v>2</v></c></row>');
        expect(wide).toContain('<dimension ref="A1:AA10"');
    });

    it('escapes text and writes characters which XML does not allow as _xHHHH_', async () => {
        const values = ['a & <b> "c" $& ]]>', ' x\r\n\ty ', '\0\u0001\u001f\uffff', '\ud800\ud83d\ude00\udc00', '_x0041_', NaN];
        const xml = (await fill('All Comments', 'A2', [values]))[allComments];
        const written = [...xml.matchAll(/<t xml:space="preserve">([^<]*)<\/t>/g)].map(match => match[1]);
        expect(written).toEqual([
            'a &amp; &lt;b&gt; "c" $&amp; ]]&gt;', ' x&#13;\n\ty ', '_x0000__x0001__x001F__xFFFF_', '\ufffd\ud83d\ude00\ufffd', '_x005F_x0041_', 'NaN',
        ]);
    });

    it('cuts text which is longer than Excel allows and marks it', async () => {
        const values = ['a'.repeat(maxCellLength), 'b'.repeat(maxCellLength + 1), 'c'.repeat(maxCellLength - 13) + '\ud83d\ude00'.repeat(20)];
        const xml = (await fill('All Comments', 'A2', [values]))[allComments];
        const written = [...xml.matchAll(/<t xml:space="preserve">([^<]*)<\/t>/g)].map(match => match[1]);
        expect(written[0]).toBe(values[0]);
        expect(written[1]).toBe('b'.repeat(maxCellLength - 12) + ' [truncated]');
        // No half of a surrogate pair is left
        expect(written[2]).toBe('c'.repeat(maxCellLength - 13) + ' [truncated]');
    });

    it('writes nothing for an empty block and rejects unknown sheets', async () => {
        expect(await fill('All Comments', 'A2', [])).toEqual(original);
        await expect(fill('Missing', 'A1', [['a']])).rejects.toThrow('no sheet Missing');
    });
});
