import { beforeEach, describe, expect, it } from 'vitest';
import { setFsBackend } from 'platform/fs.js';
import { flushStores, initStores, Store } from 'platform/store.js';
import { createMemoryFs } from './helpers/memoryFs.js';

const file = '/data/state.json';
const encode = text => new TextEncoder().encode(text);

describe('platform store', () => {
    let memory;
    const init = (options) => initStores({ directory: '/data', names: ['state'], ...options });

    beforeEach(() => {
        memory = createMemoryFs();
        setFsBackend(memory.backend);
    });

    it('reads the existing JSON and returns copies', async () => {
        memory.files.set(file, encode('{"a":{"b":1}}'));
        await init();
        const store = new Store({ name: 'state' });
        store.get().a.b = 2;
        expect(store.get()).toEqual({ a: { b: 1 } });
    });

    it('replaces the file through a temporary file, once for clear and set', async () => {
        memory.files.set(file, encode('{"old":1}'));
        await init();
        memory.operations.length = 0;
        const store = new Store({ name: 'state' });
        store.clear();
        store.set({ a: 1, skipped: undefined });
        await flushStores();
        const [write, rename, ...rest] = memory.operations;
        expect(write[0]).toBe('writeTextFile');
        expect(write[1]).not.toBe(file);
        expect(rename).toEqual(['rename', write[1], file]);
        expect(rest).toEqual([]);
        expect(JSON.parse(memory.text(file))).toEqual({ a: 1 });
    });

    it('serialises writes, the last state wins', async () => {
        await init();
        const store = new Store({ name: 'state' });
        store.set({ a: 1 });
        await Promise.resolve();
        store.set({ a: 2 });
        await flushStores();
        expect(JSON.parse(memory.text(file))).toEqual({ a: 2 });
        expect([...memory.files.keys()]).toEqual([file]);
    });

    it('keeps the old file and rejects the flush when writing fails', async () => {
        memory.files.set(file, encode('{"a":1}'));
        await init();
        memory.failures.rename = 'disk full';
        const store = new Store({ name: 'state' });
        store.set({ a: 2 });
        await expect(flushStores()).rejects.toThrow('Failed to save');
        expect([...memory.files.keys()]).toEqual([file]);
        expect(JSON.parse(memory.text(file))).toEqual({ a: 1 });
        delete memory.failures.rename;
        await flushStores();
        expect(JSON.parse(memory.text(file))).toEqual({ a: 2 });
    });

    it('moves a corrupt file aside instead of overwriting it', async () => {
        memory.files.set(file, encode('{"a":'));
        await init();
        const store = new Store({ name: 'state' });
        expect(store.get()).toEqual({});
        store.set({ b: 1 });
        await flushStores();
        const aside = [...memory.files.keys()].find(name => /state\.corrupt-\d+\.json$/.test(name));
        expect(memory.text(aside)).toBe('{"a":');
        expect(JSON.parse(memory.text(file))).toEqual({ b: 1 });
    });

    it('fails to initialise when an existing file cannot be read', async () => {
        memory.files.set(file, encode('{}'));
        memory.failures.readTextFile = 'Permission denied (os error 13)';
        await expect(init()).rejects.toThrow('Permission denied');
    });

    it('never writes in read only mode', async () => {
        await init({ readOnly: true });
        new Store({ name: 'state' }).set({ a: 1 });
        await flushStores();
        expect(memory.files.size).toBe(0);
    });
});
