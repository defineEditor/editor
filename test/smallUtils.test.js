import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import classNames from 'utils/classNames.js';
import clone from 'utils/clone.js';
import equal from 'utils/equal.js';
import throttle from 'utils/throttle.js';

class Element {
    constructor (properties) {
        Object.assign(this, properties);
    }

    get label () {
        return this.oid + '!';
    }
}

describe('clone', () => {
    it('copies deeply and keeps classes', () => {
        const source = new Element({ oid: 'a', parts: [{ value: 1 }, null], none: undefined, date: new Date(5) });
        const copy = clone(source);
        expect(copy).toStrictEqual(source);
        expect(copy).toBeInstanceOf(Element);
        expect(copy.label).toBe('a!');
        expect(copy.parts[0]).not.toBe(source.parts[0]);
        expect(copy.date).not.toBe(source.date);
    });

    it('keeps references inside of the copy', () => {
        const shared = { value: 1 };
        const source = { first: shared, second: shared, map: new Map([['a', 1]]), pattern: /a/g };
        source.self = source;
        const copy = clone(source);
        expect(copy.first).toBe(copy.second);
        expect(copy.first).not.toBe(shared);
        expect(copy.self).toBe(copy);
        expect(copy.map.get('a')).toBe(1);
        expect(copy.pattern).toEqual(/a/g);
    });
});

describe('equal', () => {
    it.each([
        [{ a: [1, { b: null }] }, { a: [1, { b: null }] }, true],
        [{ a: 1, b: undefined }, { a: 1, c: undefined }, false],
        [{ a: 1 }, { a: 1, b: 2 }, false],
        [[1, 2], [2, 1], false],
        [[], {}, false],
        [null, {}, false],
        [new Date(1), new Date(1), true],
        [new Date(1), new Date(2), false],
        [/a/, /b/, false],
        [1, '1', false],
        [() => 1, () => 2, true],
    ])('%j and %j: %s', (a, b, expected) => {
        expect(equal(a, b)).toBe(expected);
        expect(equal(b, a)).toBe(expected);
    });
});

it('classNames leaves out missing names', () => {
    expect(classNames('a', undefined, false, 'b')).toBe('a b');
});

describe('throttle', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it('calls at once and then the latest at the end of the delay', () => {
        const calls = [];
        const call = throttle(250, value => calls.push(value));
        call(1);
        call(2);
        call(3);
        expect(calls).toEqual([1]);
        vi.advanceTimersByTime(250);
        expect(calls).toEqual([1, 3]);
        vi.advanceTimersByTime(1000);
        expect(calls).toEqual([1, 3]);
    });
});
