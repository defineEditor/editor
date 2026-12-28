import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import createDefine from 'core/createDefine.js';
import { ItemDef, TranslatedText } from 'core/defineStructure.js';
import { fixturePath, parseXmlString } from './helpers/define.js';

describe('the language of texts', () => {
    it('is kept when a file is opened and saved', async () => {
        const xml = fs.readFileSync(fixturePath, 'utf8').replaceAll('xml:lang="en"', 'xml:lang="de"');
        const saved = createDefine(JSON.parse(JSON.stringify(await parseXmlString(xml))), {});
        expect(new Set(saved.match(/xml:lang="\w+"/g))).toEqual(new Set(['xml:lang="de"']));
    });

    it('is kept when the text is changed', () => {
        const item = new ItemDef({ oid: 'IT.A', descriptions: [new TranslatedText({ lang: 'de', value: 'Alt' })] });
        item.setDescription('Neu');
        expect(item.descriptions).toEqual([{ lang: 'de', value: 'Neu' }]);
    });
});
