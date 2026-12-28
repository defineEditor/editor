// @ts-check
// Node's path: path.posix on Linux/macOS, path.win32 on Windows
import { appInfo } from './appInfo.js';
import { posix, win32 } from './nodePath.js';

const current = () => appInfo.platform === 'win32' ? win32 : posix;
const delegate = name => (...args) => current()[name](...args);

export const path = {
    basename: delegate('basename'),
    dirname: delegate('dirname'),
    extname: delegate('extname'),
    format: delegate('format'),
    isAbsolute: delegate('isAbsolute'),
    join: delegate('join'),
    normalize: delegate('normalize'),
    parse: delegate('parse'),
    relative: delegate('relative'),
    resolve: delegate('resolve'),
    get sep () {
        return current().sep;
    },
    get delimiter () {
        return current().delimiter;
    },
    posix,
    win32,
};
