import { cpSync } from 'node:fs';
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

// The webpack bundle of csvtojson looks for the global object with eval, which the content security
// policy blocks (and reports) when it is loaded
const noEval = {
    name: 'no-eval',
    transform (code, id) {
        return /csvtojson[\\/]browser[\\/]browser\.js$/.test(id) ? code.replace('new Function("return this")()', 'globalThis') : null;
    },
};

// The PDF.js viewer is served as it is (src-tauri/src/documents.rs takes it from the app's assets)
const pdfViewer = () => {
    const copy = () => cpSync(`${appDir}/static/pdfjs`, `${appDir}/../dist-web/pdfjs`, { recursive: true });
    return { name: 'pdf-viewer', configureServer: copy, closeBundle: copy };
};

const polyfills = () => nodePolyfills({ include: ['events', 'path', 'stream', 'string_decoder', 'timers', 'buffer', 'util'], globals: { Buffer: true, process: true } });

export default defineConfig({
    root: appDir,
    publicDir: false,
    plugins: [
        appSources,
        xportFs,
        noEval,
        pdfViewer(),
        // xml2js/sax and csvtojson expect Node's events, stream, string_decoder, timers, Buffer and util;
        // xport-js imports path (app code uses platform/path instead)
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
    build: {
        outDir: '../dist-web',
        emptyOutDir: true,
        target: 'es2021',
        chunkSizeWarningLimit: 4000,
        rolldownOptions: {
            // MUI's modules are marked "use client", which only matters for server rendering
            onLog: (level, log, handler) => { if (log.code !== 'MODULE_LEVEL_DIRECTIVE') handler(level, log); },
        },
    },
});
