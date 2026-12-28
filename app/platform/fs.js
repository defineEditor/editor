// @ts-check
// The small promise-based subset of Node's fs used by the app, over a replaceable backend
// (plugin-fs in the application, Node's fs in the unit tests).
let backend;

export const setFsBackend = (newBackend) => {
    backend = newBackend;
};

// plugin-fs rejects with a message ending in "(os error N)"
const windowsCodes = { 2: 'ENOENT', 3: 'ENOENT', 80: 'EEXIST', 183: 'EEXIST' };
const toError = (error) => {
    if (error instanceof Error && 'code' in error && error.code !== undefined) {
        return error;
    }
    const message = String((error && error.message) || error);
    const result = /** @type {Error & { code?: string }} */ (new Error(message));
    if (message.startsWith('forbidden path')) {
        result.code = 'EFORBIDDEN';
        return result;
    }
    const osError = message.match(/os error (\d+)/);
    if (osError !== null) {
        result.code = ({ 17: 'EEXIST', ...windowsCodes })[osError[1]];
    }
    return result;
};

const call = async (name, ...args) => {
    try {
        return await backend[name](...args);
    } catch (error) {
        throw toError(error);
    }
};

let counter = 0;

export const fs = {
    // With an encoding (only utf8 is supported) returns a string, otherwise a Uint8Array
    readFile: (file, encoding) => call(encoding ? 'readTextFile' : 'readFile', file),
    // Atomic: the data is written to a temporary file which then replaces the target
    async writeFile (file, data) {
        counter += 1;
        const temporary = `${file}.${Date.now().toString(36)}-${counter}.tmp`;
        try {
            await call(typeof data === 'string' ? 'writeTextFile' : 'writeFile', temporary, data);
            await call('rename', temporary, file);
        } catch (error) {
            await call('remove', temporary).catch(() => {});
            throw error;
        }
    },
    mkdir: (directory, options) => call('mkdir', directory, options),
    rename: (from, to) => call('rename', from, to),
    unlink: (file) => call('remove', file),
    exists: (file) => call('exists', file),
    // Entries as { name, isDirectory, isFile, isSymlink }
    readdir: (directory) => call('readDir', directory),
    // Removes a directory with its contents
    rm: (directory) => call('remove', directory, { recursive: true }),
};

// Node's createReadStream as far as xport-js needs it: chunks of the file from "start", read on demand
export async function * createReadStream (file, { start = 0, chunkSize = 512 * 1024 } = {}) {
    const handle = await call('open', file, { read: true });
    try {
        if (start > 0) {
            await handle.seek(start, 0);
        }
        while (true) {
            const chunk = new Uint8Array(chunkSize);
            const length = await handle.read(chunk);
            if (!length) {
                return;
            }
            yield Buffer.from(chunk.buffer, 0, length);
        }
    } finally {
        await handle.close();
    }
}
