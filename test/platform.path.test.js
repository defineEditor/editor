import nodePath from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { appInfo } from 'platform/appInfo.js';
import { path } from 'platform/path.js';
import { setHost } from 'platform/nodePath.js';

const samples = [
    '', '.', '..', '/', '\\', 'a', 'a/b', 'a\\b', '/a/b/c.xml', 'a/b/../c', './a', '../../a', 'a//b///', '/..',
    'file.tar.gz', '.hidden', 'a.', 'C:', 'C:\\', 'C:/Users/x/define.xml', 'c:\\data\\..\\d', 'C:relative\\a', 'D:\\a',
    '\\\\server\\share', '\\\\server\\share\\dir\\define.xml', '//server/share/a', '\\\\?\\C:\\a', '\\a\\b', 'CON', 'a:b',
    'ä b/ü.nogz', '...',
];
const oneArgument = ['basename', 'dirname', 'extname', 'isAbsolute', 'normalize', 'parse'];
const pairFunctions = ['join', 'relative', 'resolve'];

// The current folder as Node's path of that flavour sees it: on Windows path.posix drops the drive
const windows = process.platform === 'win32';
const currentFolder = flavour => windows && flavour === 'posix' ? nodePath.posix.resolve('') : process.cwd();

describe.each([['linux', 'posix'], ['win32', 'win32']])('platform path on %s behaves like Node path.%s', (platform, flavour) => {
    const reference = nodePath[flavour];
    beforeAll(() => {
        appInfo.platform = platform;
        setHost({ windows, cwd: currentFolder(flavour) });
    });
    afterAll(() => {
        appInfo.platform = 'linux';
    });

    it('matches for single arguments', () => {
        for (const value of samples) {
            for (const name of oneArgument) {
                expect([name, value, path[name](value)]).toEqual([name, value, reference[name](value)]);
            }
            expect(path.basename(value, '.xml')).toBe(reference.basename(value, '.xml'));
        }
        expect(path.sep).toBe(reference.sep);
    });

    it('matches for pairs of arguments', () => {
        for (const first of samples) {
            for (const second of samples) {
                for (const name of pairFunctions) {
                    expect([name, first, second, path[name](first, second)]).toEqual([name, first, second, reference[name](first, second)]);
                }
            }
        }
    });
});
