import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadSyntheticOdm, normalise, parseXmlString } from '../helpers/define.js';
import { browser, click, expectNoErrors, openPage, openTab, shot, startApp, stopApp } from './app.js';

beforeAll(startApp);
afterAll(stopApp);

describe('a Define-XML file', () => {
    const label = 'Changed <label> & "more"';

    const importFile = async (file, name, count, unsaved = false) => {
        await openPage('Studies');
        await click('button:has([data-testid=AddIcon])');
        await click('[role=dialog] label', 'Import an existing Define-XML file');
        await browser.evaluate(chosen => { window.chosenFile = chosen; }, file);
        await click('[role=dialog] button:has([data-testid=FolderOpenIcon])');
        await browser.until(() => document.querySelector('[role=dialog]').innerText.includes('datasets'));
        await click('[role=dialog] button', 'Next');
        await click('[role=dialog] input, [role=dialog] textarea');
        await browser.key('a', 'KeyA', 65, { modifiers: 2 });
        await browser.type(name);
        await click('[role=dialog] button', 'Finish');
        await browser.until(() => !document.querySelector('[role=dialog]'));
        await click('button', `${count} Define-XML`);
        await click('[role=menuitem] .MuiListItemText-root', name);
        // Asked if the document opened before has changes
        if (unsaved) await click('[role=dialog] button', 'Save');
        await browser.until(() => !!document.querySelector('[role=tab]'));
        await openTab('Datasets');
    };
    const saveTo = async file => {
        await browser.evaluate(chosen => { window.chosenFile = chosen; }, file);
        await browser.key('F12', 'F12', 123);
        return browser.until(name => window.readStoredFile(name), file);
    };

    it('is imported, saved without a change, edited, saved and opened again', async () => {
        // The editor writes itself as the source system
        const original = { ...normalise(await loadSyntheticOdm()), sourceSystem: 'Visual Define-XML Editor', sourceSystemVersion: '0.0.0' };
        await importFile('/data/original.xml', 'Imported', 2);
        expect(normalise(await parseXmlString(await saveTo('/data/unchanged.xml')))).toEqual(original);

        const { oid, text } = await browser.evaluate(() => {
            const rows = [...document.querySelectorAll('thead th')].map(cell => cell.textContent.trim());
            const row = document.querySelector('tbody tr');
            return { oid: row.innerText, text: row.children[rows.indexOf('Description')].textContent.trim() };
        });
        const [group] = Object.values(original.study.metaDataVersion.itemGroups).filter(({ descriptions }) => descriptions[0]?.value === text);
        expect(oid).toContain(group.name);
        await click('tbody td', text, 2);
        await click('tbody textarea:not([aria-hidden]), tbody input[type=text]');
        await browser.key('a', 'KeyA', 65, { modifiers: 2 });
        await browser.type(label);
        await browser.key('Enter', 'Enter', 13);
        await browser.until(() => !document.querySelector('tbody textarea, tbody input[type=text]'));
        await browser.until(wanted => [...document.querySelectorAll('tbody td')].some(cell => cell.textContent.trim() === wanted), label);
        await shot('Edited');
        const expected = structuredClone(original);
        expected.study.metaDataVersion.itemGroups[group.oid].descriptions[0].value = label;
        expect(normalise(await parseXmlString(await saveTo('/data/changed.xml')))).toEqual(expected);

        await importFile('/data/changed.xml', 'Again', 3, true);
        await browser.until(wanted => [...document.querySelectorAll('tbody td')].some(cell => cell.textContent.trim() === wanted), label);
        await shot('Opened again');
        expectNoErrors('import and save');
    });
});
