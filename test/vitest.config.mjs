import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { appAliases } from '../vite.shared.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));

export default defineConfig({
    root,
    resolve: {
        alias: appAliases,
    },
    test: {
        // Only our own directory: never collect from .claude/ worktrees or app/
        include: ['test/**/*.test.js'],
        environment: 'node',
        setupFiles: ['test/setup.js'],
        maxWorkers: 3,
    },
});
