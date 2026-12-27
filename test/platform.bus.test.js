import { describe, expect, it, vi } from 'vitest';
import { createBus } from 'platform/bus.js';

const delivered = () => new Promise(resolve => setTimeout(resolve, 5));

describe('platform message bus', () => {
    it('delivers asynchronously, in order, with (event, ...args)', async () => {
        const bus = createBus();
        const calls = [];
        bus.on('a', (event, value, other) => calls.push(['a', value, other]));
        bus.on('b', (event, value) => calls.push(['b', value]));
        bus.send('a', 1, 'x');
        bus.send('b', 2);
        bus.send('a', 3);
        expect(calls).toEqual([]);
        await delivered();
        expect(calls).toEqual([['a', 1, 'x'], ['b', 2], ['a', 3, undefined]]);
    });

    it('delivers to a once listener a single time and supports removal', async () => {
        const bus = createBus();
        const once = vi.fn();
        const removed = vi.fn();
        const removedOnce = vi.fn();
        const kept = vi.fn();
        bus.once('a', once);
        bus.on('a', removed);
        bus.once('a', removedOnce);
        bus.on('a', kept);
        bus.removeListener('a', removed).removeListener('a', removedOnce);
        bus.send('a');
        bus.send('a');
        await delivered();
        expect(once).toHaveBeenCalledTimes(1);
        expect(removed).not.toHaveBeenCalled();
        expect(removedOnce).not.toHaveBeenCalled();
        expect(kept).toHaveBeenCalledTimes(2);
        bus.removeAllListeners('a');
        expect(bus.listenerCount('a')).toBe(0);
    });

    it('isolates the payload and turns class instances into plain objects', async () => {
        class Item {
            constructor () { this.values = [1]; }
        }
        const bus = createBus();
        const item = new Item();
        let received;
        bus.on('a', (event, data) => {
            data.item.values.push(2);
            received = data.item;
        });
        bus.send('a', { item });
        item.values.push(3);
        await delivered();
        expect(item.values).toEqual([1, 3]);
        expect(received.values).toEqual([1, 2]);
        expect(Object.getPrototypeOf(received)).toBe(Object.prototype);
        expect(() => bus.send('a', { callback: () => {} })).toThrow();
    });

    it('reports a failing listener and still calls the others', async () => {
        const onError = vi.fn();
        const bus = createBus(onError);
        const other = vi.fn();
        bus.on('a', () => { throw new Error('broken'); });
        bus.on('a', other);
        bus.send('a');
        await delivered();
        expect(onError).toHaveBeenCalledTimes(1);
        expect(other).toHaveBeenCalledTimes(1);
    });
});
