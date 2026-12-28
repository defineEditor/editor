import { defineConfig } from 'vitest/config';
import { appAliases } from './vite.shared.mjs';

// Opens the application in a real browser: pnpm test:ui
export default defineConfig({
    resolve: { alias: appAliases },
    test: {
        include: ['test/ui/**/*.test.js'],
        environment: 'node',
        setupFiles: ['test/setup.js'],
        testTimeout: 60000,
        hookTimeout: 120000,
        fileParallelism: false,
    },
});
