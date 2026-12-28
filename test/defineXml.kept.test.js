import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import createDefine from 'core/createDefine.js';
import itemDefs from 'reducers/itemDefs.js';
import itemGroups from 'reducers/itemGroups.js';
import { changedText, setDescription } from 'utils/defineStructureUtils.js';
import { codedValueUpdate } from 'tabs/codedValues/saveCell.js';
import { UPD_ITEMSBULK, UPD_ITEMGROUP } from 'constants/action-types.js';
import { deepFreeze, fixturePath, parseXmlString } from './helpers/define.js';

const fixture = fs.readFileSync(fixturePath, 'utf8');
const open = async xml => JSON.parse(JSON.stringify(await parseXmlString(xml)));
const french = '<TranslatedText xml:lang="fr">Texte</TranslatedText>';
// What stands after the given text in the saved file, without the line breaks
const compact = xml => xml.replace(/>\s+</g, '><');
const inFrenchToo = element => fixture.replace(
    new RegExp(`(<${element} [^>]*>(?:\\s*<Description>|(?:(?!</${element}>)[^])*?<Decode>)\\s*<TranslatedText[^>]*>[^<]*</TranslatedText>)`, 'g'),
    `$1${french}`
);
const count = (text, part) => text.split(part).length - 1;

describe('parts of a file which the editor does not show are saved again', () => {
    it.each(['ItemGroupDef', 'ItemDef', 'CodeListItem', 'MethodDef', 'def:CommentDef'])('texts in other languages: %s', async element => {
        const xml = inFrenchToo(element);
        expect(count(xml, french)).toBeGreaterThan(0);
        expect(count(compact(createDefine(await open(xml), {})), french)).toBe(count(xml, french));
    });

    it('aliases of variables, and further aliases', async () => {
        const alias = name => `<Alias Context="own" Name="${name}"/>`;
        const xml = fixture
            .replace('</ItemDef>', `${alias('variable 1')}${alias('variable 2')}</ItemDef>`)
            .replace('</ItemGroupDef>', `${alias('dataset')}</ItemGroupDef>`)
            .replace('<Alias Context="nci:ExtCodeID" Name="C20197"/>', part => `${alias('value')}${part}`)
            .replace('</CodeList>', `${alias('codelist')}</CodeList>`);
        const odm = await open(xml);
        const saved = createDefine(odm, {});
        ['variable 1', 'variable 2', 'dataset', 'value', 'codelist'].forEach(name => expect(saved).toContain(alias(name)));
        expect(count(saved, '<Alias')).toBe(count(xml, '<Alias'));
        const items = Object.values(odm.study.metaDataVersion.codeLists).flatMap(({ codeListItems }) => Object.values(codeListItems || {}));
        expect(items.find(({ otherAliases }) => otherAliases !== undefined).alias).toEqual({ context: 'nci:ExtCodeID', name: 'C20197' });
    });

    it('descriptions of codelists', async () => {
        const description = '<Description><TranslatedText xml:lang="en">About the list</TranslatedText></Description>';
        const saved = createDefine(await open(fixture.replace(/(<CodeList [^>]*>)/, `$1${description}`)), {});
        expect(compact(saved)).toMatch(new RegExp(`<CodeList [^>]*>${description}`));
    });
});

describe('a text in several languages', () => {
    const translations = [{ lang: 'fr', value: 'Texte' }];
    const described = { descriptions: [{ lang: 'de', value: 'Alt', translations }] };

    it('keeps the other languages when it is changed', () => {
        const object = deepFreeze(structuredClone(described));
        const copy = { ...object };
        setDescription(copy, 'Neu');
        expect(copy.descriptions).toEqual([{ lang: 'de', value: 'Neu', translations }]);
        expect(changedText(undefined, 'New', 'en')).toEqual({ lang: 'en', value: 'New' });
    });

    it('keeps the other languages when it is made blank', async () => {
        const odm = await open(inFrenchToo('ItemGroupDef'));
        const groups = odm.study.metaDataVersion.itemGroups;
        Object.values(groups).forEach(group => setDescription(group, ''));
        const saved = compact(createDefine(odm, {}));
        expect(saved).toContain(`<Description>${french}</Description>`);
    });

    it('keeps the other languages in the tables', async () => {
        const { itemGroups: groups, itemDefs: items } = deepFreeze(
            await open(inFrenchToo('ItemGroupDef').replace(/(<ItemDef [^>]*>\s*<Description>\s*<TranslatedText[^>]*>[^<]*<\/TranslatedText>)/g, `$1${french}`))
        ).study.metaDataVersion;
        const expected = value => [{ lang: 'en', value, translations }];
        const groupOid = Object.keys(groups)[0];
        expect(itemGroups(groups, { type: UPD_ITEMGROUP, oid: groupOid, updateObj: { description: 'New' } })[groupOid].descriptions).toEqual(expected('New'));
        const [itemDefOid, item] = Object.entries(items).find(([, { descriptions }]) => descriptions[0]?.translations);
        const updateObj = {
            selectedItems: [{ itemGroupOid: item.sources.itemGroups[0], itemDefOid }],
            fields: [{ attr: 'label', updateType: 'set', updateValue: { value: 'New' } }],
            lang: 'en',
        };
        expect(itemDefs(items, { type: UPD_ITEMSBULK, updateObj })[itemDefOid].descriptions).toEqual(expected('New'));
        const codeList = { codeListItems: { 1: { decodes: [{ lang: 'en', value: 'Old', translations }] } } };
        expect(codedValueUpdate({ oid: '1', decode: 'Old' }, 'decode', 'New', { codeList, lang: 'en' }).update.decodes).toEqual(expected('New'));
    });
});
