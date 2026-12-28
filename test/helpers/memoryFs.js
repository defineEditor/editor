// In-memory backend for platform/fs, failing like plugin-fs does
export function createMemoryFs () {
    const files = new Map();
    const directories = new Set();
    const operations = [];
    // Message per operation name, or a function of the arguments returning a message or nothing
    const failures = {};
    // Paths outside of the fs scope
    const access = { forbidden: () => false };
    const missing = file => new Error(`failed to open file at path: ${file} with error: No such file or directory (os error 2)`);
    const read = (file) => {
        if (!files.has(file)) {
            throw missing(file);
        }
        return files.get(file);
    };
    const inside = (directory, file) => file.startsWith(directory + '/');
    const isDirectory = directory => directories.has(directory) || [...files.keys()].some(file => inside(directory, file));
    const run = (name, action) => async (...args) => {
        const paths = args.filter(arg => typeof arg === 'string');
        operations.push([name, ...paths]);
        const checked = name === 'writeTextFile' ? paths.slice(0, 1) : paths;
        const forbidden = checked.find(file => access.forbidden(file));
        if (forbidden !== undefined) {
            throw new Error(`forbidden path: ${forbidden}, maybe it is not allowed on the scope`);
        }
        const failure = typeof failures[name] === 'function' ? failures[name](...args) : failures[name];
        if (failure) {
            throw new Error(failure);
        }
        return action(...args);
    };
    const move = (from, to) => {
        if (files.has(from)) {
            files.set(to, files.get(from));
            files.delete(from);
            return;
        }
        if (!isDirectory(from)) {
            throw missing(from);
        }
        [...files.keys()].filter(file => inside(from, file)).forEach(file => move(file, to + file.slice(from.length)));
        [...directories].filter(dir => dir === from || inside(from, dir)).forEach(dir => {
            directories.delete(dir);
            directories.add(to + dir.slice(from.length));
        });
    };
    const backend = {
        readFile: run('readFile', file => new Uint8Array(read(file))),
        readTextFile: run('readTextFile', file => new TextDecoder().decode(read(file))),
        writeFile: run('writeFile', (file, data) => { files.set(file, new Uint8Array(data)); }),
        writeTextFile: run('writeTextFile', (file, data) => { files.set(file, new TextEncoder().encode(data)); }),
        mkdir: run('mkdir', directory => { directories.add(directory); }),
        rename: run('rename', move),
        remove: run('remove', (file, options) => {
            if (files.has(file)) {
                files.delete(file);
                return;
            }
            if (!isDirectory(file) || !(options && options.recursive)) {
                throw missing(file);
            }
            [...files.keys()].filter(name => inside(file, name)).forEach(name => files.delete(name));
            [...directories].filter(dir => dir === file || inside(file, dir)).forEach(dir => directories.delete(dir));
        }),
        exists: run('exists', file => files.has(file) || isDirectory(file)),
        readDir: run('readDir', directory => {
            if (!isDirectory(directory)) {
                throw missing(directory);
            }
            const entries = new Map();
            [...files.keys(), ...directories].filter(name => inside(directory, name)).forEach(name => {
                const [first, ...rest] = name.slice(directory.length + 1).split('/');
                const folder = rest.length > 0 || directories.has(name);
                entries.set(first, { name: first, isDirectory: folder, isFile: !folder, isSymlink: false });
            });
            return [...entries.values()];
        }),
        open: run('open', file => {
            const data = read(file);
            let position = 0;
            return {
                seek: async offset => { position = offset; },
                read: async buffer => {
                    const chunk = data.subarray(position, position + buffer.length);
                    buffer.set(chunk);
                    position += chunk.length;
                    operations.push(['read', file, chunk.length]);
                    return chunk.length || null;
                },
                close: async () => { operations.push(['close', file]); },
            };
        }),
    };
    const text = file => new TextDecoder().decode(read(file));
    return { backend, files, directories, operations, failures, access, text };
}
