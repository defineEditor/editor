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

    it('is set in the properties of the study when all texts have the same', async () => {
        const german = fs.readFileSync(fixturePath, 'utf8').replaceAll('xml:lang="en"', 'xml:lang="de"');
        const language = async xml => (await parseXmlString(xml)).study.metaDataVersion.lang;
        expect(await language(german)).toBe('de');
        expect(await language(german.replace('xml:lang="de"', 'xml:lang="fr"'))).toBe('');
    });

    it('is changed by the setting, except for translations', async () => {
        const xml = fs.readFileSync(fixturePath, 'utf8').replace('</TranslatedText>', '</TranslatedText><TranslatedText xml:lang="fr">Texte</TranslatedText>');
        const odm = JSON.parse(JSON.stringify(await parseXmlString(xml)));
        odm.study.metaDataVersion.lang = 'de';
        expect(new Set(createDefine(odm, {}).match(/xml:lang="\w+"/g))).toEqual(new Set(['xml:lang="de"', 'xml:lang="fr"']));
        // The text which has a translation to the new language keeps its own
        odm.study.metaDataVersion.lang = 'fr';
        expect(createDefine(odm, {}).match(/xml:lang="en"/g)).toHaveLength(1);
    });

    it('stays blank when the setting is blank, new texts are in English', async () => {
        const xml = fs.readFileSync(fixturePath, 'utf8').replace('xml:lang="en"', 'xml:lang="de"');
        const odm = JSON.parse(JSON.stringify(await parseXmlString(xml)));
        Object.values(odm.study.metaDataVersion.comments)[0].descriptions = [{ lang: '', value: 'New' }];
        const saved = createDefine(odm, {});
        expect(saved.match(/xml:lang="de"/g)).toHaveLength(1);
        expect(saved).toContain('<TranslatedText xml:lang="en">New<');
    });

    it('is kept when the text is changed', () => {
        const item = new ItemDef({ oid: 'IT.A', descriptions: [new TranslatedText({ lang: 'de', value: 'Alt' })] });
        item.setDescription('Neu');
        expect(item.descriptions).toEqual([{ lang: 'de', value: 'Neu' }]);
    });
});
