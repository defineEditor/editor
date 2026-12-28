import { describe, expect, it } from 'vitest';
import { moveItem } from 'utils/reorder.js';

const items = ['a', 'b', 'c', 'd'].map(oid => ({ oid, name: oid.toUpperCase() }));
const order = list => list.map(item => item.oid).join('');

describe('reordering', () => {
    it('moves an item down and up, shifting the ones between', () => {
        expect(order(moveItem(items, 'a', 'c'))).toBe('bcad');
        expect(order(moveItem(items, 'd', 'b'))).toBe('adbc');
        expect(order(items)).toBe('abcd');
    });

    it('returns the same list when nothing moves', () => {
        expect(moveItem(items, 'b', 'b')).toBe(items);
        expect(moveItem(items, 'x', 'b')).toBe(items);
        expect(moveItem(items, 'b', 'x')).toBe(items);
    });
});
