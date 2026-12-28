// The built application in a browser, with one study, and what the screen tests do with it
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { build } from 'vite';
import { expect } from 'vitest';
import { createNogz } from 'main/writeDefineObject.js';
import { fixturePath, loadSyntheticOdm } from '../helpers/define.js';
import { startBrowser } from './browser.js';

const screenshots = process.env.SCREENSHOTS;

const state = {
    ui: { main: { currentPage: 'editor', currentDefineId: 'D1', currentStudyId: 'S1', appVersion: '0.0.0' } },
    studies: { byId: { S1: { id: 'S1', name: 'Synthetic study', defineIds: ['D1'] } }, allIds: ['S1'] },
    defines: {
        byId: { D1: { id: 'D1', name: 'Synthetic define', pathToFile: '', stats: {}, lastChanged: '2020-01-01T00:00:00' } },
        allIds: ['D1'],
    },
};

let folder;
/** @type {any} */
export let browser;

export const escape = async () => {
    await browser.key('Escape', 'Escape', 27);
    await browser.key('Escape', 'Escape', 27);
};
export const openTab = async name => {
    await browser.evaluate(text => [...document.querySelectorAll('[role=tab]')].find(tab => tab.textContent === text).click(), name);
    await browser.until(text => document.querySelector('[role=tab][aria-selected=true]')?.textContent === text, name);
    await browser.sleep(300);
};
// Clicks the last of the visible elements with this text or icon, waiting for it to appear and to stand still
export const click = async (selector, text = '', count = 1) => {
    const place = () => browser.until((query, wanted) => {
        const element = [...document.querySelectorAll(query)].filter(item => (
            item.getClientRects().length > 0 && !item.disabled && (wanted === '' || item.textContent.trim() === wanted)
        )).pop();
        element?.scrollIntoView({ block: 'nearest' });
        const { x, y, width, height } = element?.getBoundingClientRect() || {};
        return element && { x: x + width / 2, y: y + height / 2 };
    }, selector, text);
    let last;
    let next = await place();
    while (last?.x !== next.x || last?.y !== next.y) {
        last = next;
        await browser.sleep(100);
        next = await place();
    }
    await browser.click(next.x, next.y, count);
};
export const openPage = async name => {
    await browser.click(22, 23);
    await click('.MuiDrawer-root li, .MuiDrawer-root [role=button]', name);
    // The page has replaced the editor, and the menu is closed
    await browser.until(() => !document.querySelector('.MuiDrawer-root .MuiBackdrop-root'));
    await browser.sleep(400);
};
export const shot = name => screenshots && browser.screenshot(path.join(screenshots, `${name}.png`));

export const expectNoErrors = where => {
    expect(browser.errors.splice(0), where).toEqual([]);
};

export const startApp = async () => {
    folder = fs.mkdtempSync(path.join(os.tmpdir(), 'define-screens-'));
    // React only reports its warnings in a development build
    const environment = process.env.NODE_ENV;
    process.env.NODE_ENV = 'development';
    await build({ mode: 'development', logLevel: 'warn', build: { outDir: folder, emptyOutDir: true, minify: false } });
    process.env.NODE_ENV = environment;
    const define = await createNogz({
        odm: { ...await loadSyntheticOdm(), defineId: 'D1' }, defineId: 'D1', defineName: 'Synthetic define', studyId: 'S1', studyName: 'Synthetic study',
    });
    browser = await startBrowser({ folder, files: {
        '/data/state.json': JSON.stringify(state), '/data/defines/D1.nogz': define, '/data/original.xml': fs.readFileSync(fixturePath),
    } });
    await browser.until(() => !!document.querySelector('[role=tab]'));
    // The dialogs are loaded a second after the start
    await browser.until(() => performance.getEntriesByType('resource').some(({ name }) => name.includes('modalHelp')));
    await browser.sleep(300);
};

export const stopApp = async () => {
    await browser?.stop();
    if (folder) fs.rmSync(folder, { recursive: true, force: true });
};
