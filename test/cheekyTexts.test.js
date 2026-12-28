import { describe, expect, it } from 'vitest';
import * as texts from 'constants/cheekyTexts.js';

const measure = (done, total) => ({ labelled: { done, total }, origin: { done: 0, total: 0 } });

describe('texts of the "Trial & Error" appearance', () => {
    it.each([
        [0, 0, 'Blank canvas'],
        [0, 10, 'Bold strategy'],
        [3, 10, 'Needs coffee'],
        [6, 10, 'Has potential'],
        [9, 10, 'So close it hurts'],
        [999, 1000, 'So close it hurts'],
        [10, 10, 'Suspiciously tidy'],
    ])('stamps %i of %i', (done, total, verdict) => {
        expect(texts.getVerdict(measure(done, total))).toBe(verdict);
    });

    it('never sounds like a regulatory status', () => {
        const verdicts = Array.from({ length: 11 }, (_, done) => texts.getVerdict(measure(done, 10)));
        const all = [...Object.values(texts).filter(value => typeof value !== 'function').flat(), ...verdicts];
        expect(all.length).toBeGreaterThan(20);
        all.forEach(text => expect(text).not.toMatch(/approved|validated|compliant|certified|submitted|passed|rejected/i));
    });
});
