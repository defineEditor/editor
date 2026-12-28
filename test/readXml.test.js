import { describe, expect, it } from 'vitest';
import createDefine from 'core/createDefine.js';
import { getStylesheetLocation } from 'utils/readXml.js';
import { loadSyntheticOdm, parseXmlString } from './helpers/define.js';

describe('the location of the stylesheet', () => {
    it.each([
        ['<?xml-stylesheet type="text/xsl" href="define2-0.xsl"?><ODM/>', 'define2-0.xsl'],
        ['<?xml-stylesheet href=\'a b.xsl\' type="text/xsl" ?><ODM/>', 'a b.xsl'],
        ['<?xml-stylesheet\n type="text/xsl"\n href="x?a=1&amp;amp;b=&quot;2&quot;"?><ODM/>', 'x?a=1&amp;b="2"'],
        ['<?xml-stylesheet type="text/xsl"?><ODM href="no"/>', undefined],
        ['<ODM/>', undefined],
    ])('of %s', (xml, location) => {
        expect(getStylesheetLocation(xml)).toBe(location);
    });

    it('is the same after saving', async () => {
        const location = './R&D "new" <1>?>.xsl';
        const xml = createDefine({ ...await loadSyntheticOdm(), stylesheetLocation: location }, {});
        expect((await parseXmlString(xml)).stylesheetLocation).toBe(location);
    });
});

describe('texts pasted from other programs', () => {
    it('do not make the file unreadable', async () => {
        const odm = await loadSyntheticOdm();
        odm.study.globalVariables.studyDescription = 'one\vtwo\u0002 \ud800three';
        const { study } = await parseXmlString(createDefine(odm, {}));
        expect(study.globalVariables.studyDescription).toBe('one\ntwo three');
    });
});
