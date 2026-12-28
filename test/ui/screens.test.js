import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { build } from 'vite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createNogz } from 'main/writeDefineObject.js';
import { loadSyntheticOdm } from '../helpers/define.js';
import { startBrowser } from './browser.js';

const screenshots = process.env.SCREENSHOTS;
const tabs = [
    'Standards', 'Datasets', 'Variables', 'Codelists', 'Coded Values', 'Documents', 'Result Displays', 'Analysis Results',
    'Review Comments',
];
const pages = ['Studies', 'Controlled Terminology', 'Settings', 'About'];

const state = {
    ui: { main: { currentPage: 'editor', currentDefineId: 'D1', currentStudyId: 'S1', appVersion: '0.0.0' } },
    studies: { byId: { S1: { id: 'S1', name: 'Synthetic study', defineIds: ['D1'] } }, allIds: ['S1'] },
    defines: {
        byId: { D1: { id: 'D1', name: 'Synthetic define', pathToFile: '', stats: {}, lastChanged: '2020-01-01T00:00:00' } },
        allIds: ['D1'],
    },
};

let folder;
let browser;

const escape = async () => {
    await browser.key('Escape', 'Escape', 27);
    await browser.key('Escape', 'Escape', 27);
};
const openTab = async name => {
    await browser.evaluate(text => [...document.querySelectorAll('[role=tab]')].find(tab => tab.textContent === text).click(), name);
    await browser.until(text => document.querySelector('[role=tab][aria-selected=true]')?.textContent === text, name);
    await browser.sleep(300);
};
const shot = name => screenshots && browser.screenshot(path.join(screenshots, `${name}.png`));

// One control of each kind which can be seen, without those which delete or leave
const controls = () => browser.evaluate(() => {
    const kinds = new Map();
    const selector = 'button, [role=button], [role=checkbox], [role=combobox], input, tbody tr:nth-child(1) td, tbody tr:nth-child(2) td';
    for (const element of document.querySelectorAll(selector)) {
        const { x, y, width, height, right, bottom } = element.getBoundingClientRect();
        const cell = element.closest('td');
        const label = element.getAttribute('aria-label') || element.title || element.textContent.slice(0, 20);
        const kind = element === cell ? `cell ${cell.cellIndex}` : `${element.tagName} ${label}`;
        const visible = width > 4 && height > 4 && x >= 0 && y > 50 && right <= innerWidth && bottom <= innerHeight;
        if (visible && !kinds.has(kind) && !/delete|remove|quit|exit|close/i.test(kind)) {
            kinds.set(kind, { kind, x: x + Math.min(width / 2, 60), y: y + Math.min(height / 2, 14), count: element === cell ? 2 : 1 });
        }
    }
    return [...kinds.values()];
});

const expectNoErrors = where => {
    expect(browser.errors.splice(0), where).toEqual([]);
};

beforeAll(async () => {
    folder = fs.mkdtempSync(path.join(os.tmpdir(), 'define-screens-'));
    // React only reports its warnings in a development build
    const environment = process.env.NODE_ENV;
    process.env.NODE_ENV = 'development';
    await build({ mode: 'development', logLevel: 'warn', build: { outDir: folder, emptyOutDir: true, minify: false } });
    process.env.NODE_ENV = environment;
    const define = await createNogz({
        odm: { ...await loadSyntheticOdm(), defineId: 'D1' }, defineId: 'D1', defineName: 'Synthetic define', studyId: 'S1', studyName: 'Synthetic study',
    });
    browser = await startBrowser({ folder, files: { '/data/state.json': JSON.stringify(state), '/data/defines/D1.nogz': define } });
    await browser.until(() => !!document.querySelector('[role=tab]'));
});

afterAll(async () => {
    await browser?.stop();
    if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

describe('the editor', () => {
    it('has all tabs', async () => {
        expect(await browser.evaluate(() => [...document.querySelectorAll('[role=tab]')].map(tab => tab.textContent))).toEqual(tabs);
        expectNoErrors('start');
    });

    it.each(tabs)('opens what is in the tab %s', async name => {
        await openTab(name);
        await shot(name);
        const found = await controls();
        expect(found.length).toBeGreaterThan(0);
        for (const { kind, x, y, count } of found) {
            await browser.click(x, y, count);
            await browser.sleep(80);
            await escape();
            await browser.sleep(40);
            expectNoErrors(kind);
            expect(await browser.evaluate(() => document.getElementById('root').childElementCount), kind).toBeGreaterThan(0);
            if (!await browser.evaluate(text => document.querySelector('[role=tab][aria-selected=true]')?.textContent === text, name)) {
                await openTab(name);
            }
        }
    });
});

describe('the menu of a row', () => {
    it('adds one row when an item is double-clicked', async () => {
        const rows = () => browser.evaluate(() => document.querySelectorAll('tbody tr').length);
        await openTab('Coded Values');
        const before = await rows();
        const button = await browser.evaluate(() => {
            const { x, y } = document.querySelector('tbody tr:nth-child(2) td button').getBoundingClientRect();
            return { x: x + 10, y: y + 10 };
        });
        await browser.click(button.x, button.y);
        await browser.sleep(400);
        const item = await browser.evaluate(() => {
            const { x, y } = [...document.querySelectorAll('[role=menuitem]')].find(({ textContent }) => textContent === 'Insert Above').getBoundingClientRect();
            return { x: x + 20, y: y + 10 };
        });
        await browser.click(item.x, item.y, 2);
        await browser.sleep(500);
        await escape();
        expectNoErrors('double click');
        expect(await rows()).toBe(before + 1);
    });
});

describe('the pages of the menu', () => {
    it.each(pages)('%s', async name => {
        await browser.click(22, 23);
        const place = await browser.until(text => {
            const item = [...document.querySelectorAll('.MuiDrawer-root li, .MuiDrawer-root [role=button]')].find(({ textContent }) => textContent.trim() === text);
            const { x, y, height } = item?.getBoundingClientRect() || {};
            return x >= 0 && { x: x + 60, y: y + height / 2 };
        }, name);
        await browser.click(place.x, place.y);
        // The page has replaced the editor, and the menu is closed
        await browser.until(() => !document.querySelector('.MuiDrawer-root .MuiBackdrop-root'));
        await browser.sleep(400);
        await shot(name);
        expectNoErrors(name);
        expect(await browser.evaluate(() => document.getElementById('root').innerText.length)).toBeGreaterThan(20);
    });
});
