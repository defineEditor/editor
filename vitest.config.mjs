import { defineConfig } from 'vitest/config';
import { appAliases } from './vite.shared.mjs';

export default defineConfig({
    resolve: {
        alias: appAliases,
    },
    test: {
        // Only our own directory: never collect from .claude/ worktrees or app/
        include: ['test/**/*.test.js'],
        exclude: ['test/ui/**'],
        environment: 'node',
        setupFiles: ['test/setup.js'],
        maxWorkers: 3,
    },
});
