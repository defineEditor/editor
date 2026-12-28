// Module resolution and source handling shared by the Vite build and the unit tests
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// With slashes also on Windows, as in Vite's module IDs
export const appDir = fileURLToPath(new URL('app', import.meta.url)).replaceAll('\\', '/');

// The folders of app/ are importable by their names (and listed in tsconfig.json and knip.json)
const appFolders = readdirSync(appDir, { withFileTypes: true })
    .filter(entry => entry.isDirectory() && !['node_modules', 'dist'].includes(entry.name))
    .map(entry => entry.name);

export const appAliases = [
    { find: new RegExp(`^(${appFolders.join('|')})/`), replacement: `${appDir}/$1/` },
    { find: /^platform$/, replacement: `${appDir}/platform/index.js` },
];
