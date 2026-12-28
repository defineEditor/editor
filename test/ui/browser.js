// The web part of the application in headless Chromium or Chrome, with a small stand-in for the Tauri commands
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const candidates = [
    process.env.CHROME, 'google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe',
];

const findBrowser = () => {
    const folders = (process.env.PATH || '').split(path.delimiter);
    const found = candidates.filter(Boolean).flatMap(name => (path.isAbsolute(name) ? [name] : folders.map(folder => path.join(folder, name))))
        .find(file => fs.existsSync(file));
    if (!found) {
        throw new Error('Chromium or Chrome was not found: set the environment variable CHROME to its path');
    }
    return found;
};

// Runs in the page
function standIn (files) {
    const store = new Map(Object.entries(files).map(([name, data]) => [name, Uint8Array.from(atob(data), c => c.charCodeAt(0))]));
    let callbacks = 0;
    window.readStoredFile = name => (store.has(name) ? new TextDecoder().decode(store.get(name)) : undefined);
    window.__TAURI_EVENT_PLUGIN_INTERNALS__ = { unregisterListener: () => {} };
    window.__TAURI_INTERNALS__ = {
        metadata: { currentWindow: { label: 'main' }, currentWebview: { label: 'main', windowLabel: 'main' } },
        transformCallback: callback => { window[`_${++callbacks}`] = callback; return callbacks; },
        unregisterCallback: () => {},
        convertFileSrc: name => name,
        async invoke (command, args, options) {
            const file = args?.path ?? decodeURIComponent(options?.headers?.path || '');
            switch (command) {
                case 'app_info':
                    return { version: '0.0.0', name: 'Visual Define-XML Editor', platform: 'linux', userName: 'test', dataDir: '/data', label: 'main' };
                case 'plugin:fs|exists':
                    return store.has(file);
                case 'plugin:fs|read_file':
                case 'plugin:fs|read_text_file':
                    if (!store.has(file)) throw new Error('No such file (os error 2)');
                    return store.get(file).slice().buffer;
                case 'write_user_file':
                case 'plugin:fs|write_file':
                case 'plugin:fs|write_text_file':
                    store.set(file, new Uint8Array(args));
                    return null;
                case 'plugin:fs|rename':
                    store.set(args.newPath, store.get(args.oldPath));
                    store.delete(args.oldPath);
                    return null;
                case 'plugin:fs|read_dir':
                    return [];
                // The file which the test wants to be chosen
                case 'plugin:dialog|open':
                case 'plugin:dialog|save':
                    return window.chosenFile ?? null;
                case 'plugin:event|listen':
                    return ++callbacks;
                default:
                    return null;
            }
        },
    };
}

/** @param {{ folder: string, files: Record<string, Uint8Array | string> }} options "files" of the application's data */
export const startBrowser = async ({ folder, files }) => {
    const server = http.createServer((request, response) => {
        const file = path.join(folder, decodeURIComponent(new URL(request.url, 'http://localhost').pathname));
        fs.readFile(file, (error, data) => {
            response.writeHead(error ? 404 : 200, { 'content-type': types[path.extname(file)] || 'application/octet-stream' });
            response.end(data);
        });
    });
    await new Promise(resolve => { server.listen(0, '127.0.0.1', () => resolve(undefined)); });
    const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'define-ui-'));
    const browser = spawn(findBrowser(), [
        '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--disable-gpu',
        '--disable-background-networking', '--disable-component-update', '--disable-sync',
        // The sandbox needs rights which containers do not give
        ...(process.env.CI ? ['--no-sandbox'] : []), 'about:blank',
    ], { stdio: 'ignore' });
    const closed = new Promise(resolve => { browser.on('exit', resolve); });

    const stop = async () => {
        browser.kill();
        server.close();
        await closed;
        fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    };

    let target;
    for (let i = 0; i < 150 && !target; i++) {
        await sleep(200);
        try {
            const [port] = fs.readFileSync(path.join(profile, 'DevToolsActivePort'), 'utf8').split('\n');
            const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
            target = targets.find(({ type }) => type === 'page');
        } catch {
            // Not started yet
        }
    }
    if (!target) {
        await stop();
        throw new Error('The browser did not start');
    }

    const socket = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise(resolve => { socket.onopen = resolve; });
    const errors = [];
    const pending = new Map();
    let lastId = 0;
    socket.onmessage = ({ data }) => {
        const { id, method, params, result, error } = JSON.parse(data);
        if (id) {
            const { resolve, reject } = pending.get(id);
            pending.delete(id);
            if (error) reject(new Error(error.message)); else resolve(result);
        } else if (method === 'Runtime.exceptionThrown') {
            errors.push(params.exceptionDetails.exception?.description || params.exceptionDetails.text);
        } else if (method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(params.type)) {
            errors.push(params.args.map(({ value, description }) => value ?? description).join(' '));
        }
    };
    const send = (method, params = {}) => new Promise((resolve, reject) => {
        pending.set(++lastId, { resolve, reject });
        socket.send(JSON.stringify({ id: lastId, method, params }));
    });

    await send('Runtime.enable');
    await send('Page.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 1400, height: 900, deviceScaleFactor: 1, mobile: false });
    await send('Emulation.setFocusEmulationEnabled', { enabled: true });
    const encoded = Object.fromEntries(Object.entries(files).map(([name, data]) => [name, Buffer.from(data).toString('base64')]));
    await send('Page.addScriptToEvaluateOnNewDocument', { source: `(${standIn})(${JSON.stringify(encoded)});` });
    const { port } = /** @type {import('node:net').AddressInfo} */ (server.address());
    await send('Page.navigate', { url: `http://127.0.0.1:${port}/index.html` });

    /** Runs a function in the page */
    const evaluate = async (callback, ...args) => {
        const { result, exceptionDetails } = await send('Runtime.evaluate', {
            expression: `(${callback})(...${JSON.stringify(args)})`, awaitPromise: true, returnByValue: true,
        });
        if (exceptionDetails) throw new Error(exceptionDetails.exception?.description || exceptionDetails.text);
        return result.value;
    };
    const until = async (callback, ...args) => {
        for (let i = 0; i < 100; i++) {
            const value = await evaluate(callback, ...args);
            if (value) return value;
            await sleep(100);
        }
        throw new Error(`Waited too long for ${callback} ${JSON.stringify(args)}. The page shows: ${await evaluate(() => window.document.body.innerText.slice(0, 500))}`);
    };
    const key = async (name, code, keyCode, { text = undefined, modifiers = 0 } = {}) => {
        const common = { key: name, code, windowsVirtualKeyCode: keyCode, modifiers };
        await send('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', text, ...common });
        await send('Input.dispatchKeyEvent', { type: 'keyUp', ...common });
    };
    const click = async (x, y, count = 1) => {
        for (let clickCount = 1; clickCount <= count; clickCount++) {
            for (const type of ['mousePressed', 'mouseReleased']) {
                await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount });
            }
        }
    };
    const type = text => send('Input.insertText', { text });
    const screenshot = async file => {
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, Buffer.from((await send('Page.captureScreenshot')).data, 'base64'));
    };
    return { errors, evaluate, until, key, click, type, screenshot, stop, sleep };
};
