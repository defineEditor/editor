import { beforeAll, describe, expect, it } from 'vitest';
import { getWhereClauseAsText } from 'utils/defineStructureUtils.js';
import { convertWhereClauseLineToRangeChecks, validateWhereClauseLine } from 'utils/parseWhereClause.js';
import { loadSyntheticOdm } from './helpers/define.js';

let mdv;
beforeAll(async () => {
    mdv = (await loadSyntheticOdm()).study.metaDataVersion;
    mdv.itemDefs['IT.ADSL.SEX'].dataType = 'integer';
});

const text = (comparator, ...checkValues) => ({ comparator, itemOid: 'IT.ADSL.USUBJID', itemGroupOid: 'IG.ADSL', softHard: 'Soft', checkValues });
const number = (comparator, ...checkValues) => ({ ...text(comparator, ...checkValues), itemOid: 'IT.ADSL.SEX' });
const read = line => (validateWhereClauseLine(line, mdv, 'IG.ADSL') ? convertWhereClauseLineToRangeChecks(line, mdv, 'IG.ADSL') : undefined);

describe('the text of a where clause', () => {
    it.each(['EQ', 'NE', 'LT', 'LE', 'GT', 'GE', 'IN', 'NOTIN'])('has the comparator %s', comparator => {
        const rangeChecks = [text(comparator, 'A'), number(comparator, '5')];
        expect(read(getWhereClauseAsText({ rangeChecks }, mdv))).toEqual(rangeChecks);
    });

    it.each([
        'A', '', ' ', ' a ', 'a b', 'a\'b', 'a"b', 'it\'s "x"', '\'"', '"', '\'', '""', '"a"', '\'a\'', 'a,b', 'a, "b"', '(a)', 'a)', 'x AND y', '" AND SEX EQ 1', '$1', '-1',
    ])('is read back with the value %j', value => {
        const rangeChecks = [text('EQ', value), text('IN', value, 'Z', value), number('GT', '5'), number('EQ', value), text('NE', value)];
        expect(read(getWhereClauseAsText({ rangeChecks }, mdv))).toEqual(rangeChecks);
    });

    it('can have line breaks and spaces around', () => {
        expect(read(' USUBJID EQ "A"\nand\nadsl.sex in (1,\n 2) ')).toEqual([text('EQ', 'A'), number('IN', '1', '2')]);
        expect(read('')).toEqual([]);
    });

    it.each(['USUBJID', 'USUBJID EQ', 'USUBJID EQ A B', 'NOPE EQ A', 'USUBJID EQ "A', 'USUBJID IN (A, )', 'USUBJID IN ("A)', 'USUBJID EQ A AND', 'USUBJID EQ A OR SEX EQ 1'])('is invalid: %s', line => {
        expect(read(line)).toBeUndefined();
    });

    it('may only name variables of the dataset if it is fixed', () => {
        expect(validateWhereClauseLine('ADLB.PARAMCD EQ ALT', mdv, 'IG.ADSL', true)).toBe(false);
        expect(validateWhereClauseLine('ADLB.PARAMCD EQ ALT', mdv, 'IG.ADSL', false)).toBe(true);
    });
});
