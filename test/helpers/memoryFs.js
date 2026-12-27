// In-memory backend for platform/fs, failing like plugin-fs does
export function createMemoryFs () {
    const files = new Map();
    const operations = [];
    const failures = {};
    const missing = file => new Error(`failed to open file at path: ${file} with error: No such file or directory (os error 2)`);
    const read = (file) => {
        if (!files.has(file)) {
            throw missing(file);
        }
        return files.get(file);
    };
    const run = (name, action) => async (...args) => {
        operations.push([name, ...args.filter(arg => typeof arg === 'string')]);
        if (failures[name]) {
            throw new Error(failures[name]);
        }
        return action(...args);
    };
    const backend = {
        readFile: run('readFile', file => read(file)),
        readTextFile: run('readTextFile', file => new TextDecoder().decode(read(file))),
        writeFile: run('writeFile', (file, data) => { files.set(file, new Uint8Array(data)); }),
        writeTextFile: run('writeTextFile', (file, data) => { files.set(file, new TextEncoder().encode(data)); }),
        mkdir: run('mkdir', () => {}),
        rename: run('rename', (from, to) => {
            files.set(to, read(from));
            files.delete(from);
        }),
        remove: run('remove', file => {
            read(file);
            files.delete(file);
        }),
        exists: run('exists', file => files.has(file)),
    };
    const text = file => new TextDecoder().decode(read(file));
    return { backend, files, operations, failures, text };
}
