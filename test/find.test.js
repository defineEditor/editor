// The matching and stepping of find in page (the DOM walking is checked in the application)
import { describe, expect, it } from 'vitest';
import { findMatches, foldText, nextIndex } from 'utils/find.js';

const pieces = (...blocks) => blocks.flatMap((texts, block) => texts.map(text => ({ text, block })));

describe('find in page', () => {
    it('finds all matches, ignoring case unless asked to', () => {
        const text = pieces(['Age and AGE', ' age']);
        expect(findMatches(text, 'age', false)).toHaveLength(3);
        expect(findMatches(text, 'AGE', true)).toEqual([{ start: [0, 8], end: [0, 11] }]);
        expect(findMatches(text, '', false)).toEqual([]);
        expect(findMatches(text, 'x', false)).toEqual([]);
    });

    it('matches across elements of one block only', () => {
        expect(findMatches(pieces(['USUB', 'JID']), 'usubjid', false)).toEqual([{ start: [0, 0], end: [1, 3] }]);
        expect(findMatches(pieces(['USUB'], ['JID']), 'usubjid', false)).toEqual([]);
    });

    it('treats runs of white space as one space', () => {
        expect(findMatches(pieces(['Analysis\n  ', ' dataset']), 'analysis dataset', false))
            .toEqual([{ start: [0, 0], end: [1, 8] }]);
        expect(findMatches(pieces(['a\u00a0b']), 'a  b', false)).toHaveLength(1);
    });

    it('keeps positions when folding, also for non-ASCII text', () => {
        const text = 'İ µ ÄÖ 中文 😀';
        expect(foldText(text, false)).toHaveLength(text.length);
        expect(findMatches(pieces([text]), 'äö 中', false)).toEqual([{ start: [0, 4], end: [0, 8] }]);
    });

    it('steps through the matches and wraps around', () => {
        expect(nextIndex(0, 3, true)).toBe(1);
        expect(nextIndex(2, 3, true)).toBe(0);
        expect(nextIndex(0, 3, false)).toBe(2);
        // Fewer matches than before
        expect(nextIndex(5, 2, true)).toBe(0);
    });
});
