import { fileURLToPath } from 'node:url';
import { readdirSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

const root = fileURLToPath(new URL('..', import.meta.url));
const appDir = `${root}app`;

// Same effect as webpack's resolve.modules: [app, node_modules]
const appFolders = readdirSync(appDir, { withFileTypes: true })
    .filter(entry => entry.isDirectory() && !['node_modules', 'dist'].includes(entry.name))
    .map(entry => entry.name);

export default defineConfig({
    root,
    resolve: {
        alias: [{ find: new RegExp(`^(${appFolders.join('|')})/`), replacement: `${appDir}/$1/` }],
    },
    test: {
        // Only our own directory: never collect from .claude/ worktrees or app/
        include: ['test/**/*.test.js'],
        environment: 'node',
        maxWorkers: 3,
    },
});
