import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { browser, click, escape, expectNoErrors, openPage, openTab, shot, startApp, stopApp } from './app.js';

const tabs = [
    'Standards', 'Datasets', 'Variables', 'Codelists', 'Coded Values', 'Documents', 'Result Displays', 'Analysis Results',
    'Review Comments',
];
const pages = ['Studies', 'Controlled Terminology', 'Settings', 'About'];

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

beforeAll(startApp);
afterAll(stopApp);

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

describe('a where clause written as text', () => {
    const save = () => browser.key('s', 'KeyS', 83, { modifiers: 2 });
    const write = async text => {
        await click('[role=dialog] textarea:not([aria-hidden])');
        await browser.key('a', 'KeyA', 65, { modifiers: 2 });
        await browser.type(text);
    };

    it('is saved only when it is valid', async () => {
        await openTab('Analysis Results');
        await click('button:has([data-testid=EditIcon])');
        await click('[aria-label="Edit Selection Criteria"] button');
        await click('[role=dialog] label', 'Interactive Mode');
        await write('PARAMCD EQ "AL');
        await save();
        await browser.sleep(300);
        expectNoErrors('invalid where clause');
        expect(await browser.evaluate(() => document.querySelector('[role=dialog] textarea').value)).toBe('PARAMCD EQ "AL');
        await write('PARAMCD LE "5"" x"');
        await save();
        await browser.until(() => !document.querySelector('[role=dialog]'));
        await click('button', 'Save');
        await browser.until(() => !document.querySelector('[aria-label="Edit Selection Criteria"]'));
        await shot('Where clause');
        expect(await browser.evaluate(() => document.getElementById('root').innerText)).toContain('PARAMCD LE \'5" x\'');
        expectNoErrors('valid where clause');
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
        await openPage(name);
        await shot(name);
        expectNoErrors(name);
        expect(await browser.evaluate(() => document.getElementById('root').innerText.length)).toBeGreaterThan(20);
    });
});

describe('the licences', () => {
    it.each([['Licence of the editor', 'GNU AFFERO GENERAL PUBLIC LICENSE'], ['Software of others', 'Dmitry Kolosov, Sergei Krivtcov']])('%s', async (button, text) => {
        await openPage('About');
        await click('button', button);
        await browser.until(wanted => document.querySelector('[role=dialog] pre')?.textContent.includes(wanted), text);
        await shot(button);
        await click('[role=dialog] button', 'Close');
        await browser.until(() => !document.querySelector('[role=dialog]'));
        expectNoErrors(button);
    });
});
