import path from 'node:path';
import { defineConfig, transformWithOxc } from 'vite';
import { nodePolyfills } from 'vite-plugin-node-polyfills';
import { appAliases, appDir } from './vite.shared.mjs';

// The app's .js files contain JSX
const appSources = {
    name: 'app-sources',
    enforce: 'pre',
    async transform (code, id) {
        if (!id.startsWith(appDir + path.sep) && !id.startsWith(appDir + '/')) return null;
        if (!id.endsWith('.js')) return null;
        return transformWithOxc(code, id, { lang: 'jsx', jsx: { runtime: 'classic' } });
    },
};

// xport-js reads files with Node's fs: give it, and only it, the platform's replacement
const xportFs = {
    name: 'xport-fs',
    enforce: 'pre',
    resolveId (source, importer) {
        return source === 'fs' && /[\\/]xport-js[\\/]/.test(importer || '') ? `${appDir}/platform/xportFs.js` : null;
    },
};

const polyfills = () => nodePolyfills({ include: ['events', 'path', 'stream', 'string_decoder', 'timers', 'buffer', 'util'], globals: { Buffer: true, process: true } });

export default defineConfig({
    root: appDir,
    publicDir: false,
    plugins: [
        appSources,
        xportFs,
        // xml2js/sax and csvtojson expect Node's events, stream, string_decoder, timers, Buffer and util;
        // react-markdown's vfile imports path (app code uses platform/path instead)
        polyfills(),
    ],
    resolve: {
        alias: [
            // cla-wrapper's HTTP client only exists for Node
            { find: /^request$/, replacement: `${appDir}/platform/requestShim.js` },
            ...appAliases,
        ],
        dedupe: ['react', 'react-dom'],
    },
    optimizeDeps: { rolldownOptions: { moduleTypes: { '.js': 'jsx' }, plugins: [xportFs] } },
    worker: { format: 'es', plugins: () => [appSources, polyfills()] },
    clearScreen: false,
    server: { port: 1420, strictPort: true },
    build: { outDir: '../dist-web', emptyOutDir: true, target: 'es2021', chunkSizeWarningLimit: 4000 },
});
