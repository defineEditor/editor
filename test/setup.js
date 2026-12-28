// The app's platform layer runs on Node's fs in the tests
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { setFsBackend } from 'platform/fs.js';

setFsBackend({
    readFile: async file => new Uint8Array(await fs.readFile(file)),
    readTextFile: file => fs.readFile(file, 'utf8'),
    writeFile: (file, data) => fs.writeFile(file, data),
    writeTextFile: (file, data) => fs.writeFile(file, data),
    mkdir: (directory, options) => fs.mkdir(directory, options),
    rename: (from, to) => fs.rename(from, to),
    remove: file => fs.unlink(file),
    exists: async file => existsSync(file),
});
