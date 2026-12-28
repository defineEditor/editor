import { describe, expect, it } from 'vitest';
import { closestIndex, edgeSpeed, keyboardScroll, shift } from 'utils/dragGeometry.js';

// items of different heights with a gap of 2
const spans = [{ top: 0, height: 10 }, { top: 12, height: 20 }, { top: 34, height: 10 }, { top: 46, height: 10 }];

describe('dragging in a list', () => {
    it('finds the item with the nearest centre, the first one of two', () => {
        expect([-100, 5, 13, 14, 22, 39, 1000].map(y => closestIndex(spans, y))).toEqual([0, 0, 0, 1, 1, 2, 3]);
        expect(closestIndex([{ top: 0, height: 10 }, { top: 10, height: 10 }], 10)).toBe(0);
        expect(closestIndex([{ top: 0, height: 10 }], 50)).toBe(0);
    });

    it('makes room for the dragged item', () => {
        // the first over the third: the two after it move up, it takes the end of the third
        expect([0, 1, 2, 3].map(i => shift(spans, 0, 2, i))).toEqual([34, -12, -12, 0]);
        // the last over the second
        expect([0, 1, 2, 3].map(i => shift(spans, 3, 1, i))).toEqual([0, 12, 12, -34]);
        expect([0, 1, 2, 3].map(i => shift(spans, 2, 2, i))).toEqual([0, 0, 0, 0]);
    });

    it('scrolls near the ends of a box, faster beyond them', () => {
        expect(edgeSpeed(150, 100, 100)).toBe(0);
        expect(edgeSpeed(110, 100, 100)).toBe(-5);
        expect(edgeSpeed(200, 100, 100)).toBe(10);
        expect(edgeSpeed(220, 100, 100)).toBe(20);
        expect(edgeSpeed(0, 0, 0)).toBe(0);
    });

    it('scrolls instead of moving the item of the arrows past the middle', () => {
        const box = { top: 100, height: 100 };
        expect(keyboardScroll(120, 130, box, 0, 500)).toBe(0);
        expect(keyboardScroll(150, 160, box, 0, 500)).toBe(10);
        expect(keyboardScroll(150, 160, box, 495, 500)).toBe(5);
        expect(keyboardScroll(150, 140, box, 50, 500)).toBe(-10);
        expect(keyboardScroll(150, 140, box, 0, 500)).toBe(0);
    });
});
