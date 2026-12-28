import { cpSync } from 'node:fs';
import { defineConfig, transformWithOxc } from 'vite';
import { appAliases, appDir } from './vite.shared.mjs';

// The app's .js files contain JSX
const appSources = {
    name: 'app-sources',
    enforce: 'pre',
    async transform (code, id) {
        if (!id.startsWith(`${appDir}/`)) return null;
        if (!id.endsWith('.js')) return null;
        return transformWithOxc(code, id, { lang: 'jsx', jsx: { runtime: 'classic' } });
    },
};

// The PDF.js viewer is served as it is (src-tauri/src/documents.rs takes it from the app's assets)
const pdfViewer = () => {
    const copy = () => cpSync(`${appDir}/static/pdfjs`, `${appDir}/../dist-web/pdfjs`, { recursive: true });
    return { name: 'pdf-viewer', configureServer: copy, closeBundle: copy };
};

// xml2js and its parser are written for Node
const node = `${appDir}/platform/node`;
const nodeAliases = [
    { find: /^events$/, replacement: `${node}/events.js` },
    { find: /^timers$/, replacement: `${node}/timers.js` },
    { find: /^(stream|string_decoder)$/, replacement: `${node}/none.js` },
];

export default defineConfig({
    root: appDir,
    publicDir: false,
    plugins: [appSources, pdfViewer()],
    resolve: {
        alias: [...nodeAliases, ...appAliases],
        dedupe: ['react', 'react-dom'],
    },
    optimizeDeps: { rolldownOptions: { moduleTypes: { '.js': 'jsx' } } },
    worker: { format: 'es', plugins: () => [appSources] },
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
