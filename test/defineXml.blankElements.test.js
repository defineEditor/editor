import { describe, expect, it } from 'vitest';
import createDefine from 'core/createDefine.js';
import { loadSyntheticOdm, parseXmlString } from './helpers/define.js';

// What the editor can leave empty must not make the saved file impossible to open
const saveAndOpen = async change => {
    const odm = await loadSyntheticOdm();
    change(odm.study.metaDataVersion);
    const xml = createDefine(odm, {});
    const reopened = await parseXmlString(xml);
    return { xml, odm: reopened, mdv: reopened.study.metaDataVersion };
};
const first = object => Object.values(object)[0];
const decoded = mdv => Object.values(mdv.codeLists).find(codeList => codeList.codeListItems);

describe('a saved Define-XML with blank parts can be opened', () => {
    it.each([
        ['a dataset without a label', m => { m.itemGroups['IG.ADSL'].descriptions = []; }],
        ['no datasets', m => { m.order.itemGroupOrder = []; }],
        ['no variables', m => { m.itemDefs = {}; }],
        ['a method without a description', m => { first(m.methods).descriptions = []; }],
        ['a comment without a description', m => { first(m.comments).descriptions = []; }],
        ['a coded value without a decode', m => { first(decoded(m).codeListItems).decodes = []; }],
        ['an origin without anything', m => { first(m.itemDefs).origins = [{ descriptions: [], documents: [] }]; }],
        ['a document without a file', m => { first(m.comments).documents = [{ pdfPageRefs: [] }]; }],
        ['a page reference without pages', m => { first(m.comments).documents = [{ leafId: 'LF', pdfPageRefs: [{}] }]; }],
        ['an alias without a name', m => { m.itemGroups['IG.ADLB'].alias = {}; }],
    ])('%s', async (title, change) => {
        const { xml, odm } = await saveAndOpen(change);
        const strip = text => text.replace(/CreationDateTime="[^"]*"/, '');
        expect(strip(createDefine(odm, {}))).toBe(strip(xml));
    });

    it('an empty value list', async () => {
        const { mdv } = await saveAndOpen(m => Object.assign(first(m.valueLists), { itemRefs: {}, itemRefOrder: [], keyOrder: [] }));
        expect(first(mdv.valueLists).itemRefOrder).toEqual([]);
    });

    it('a result display without results', async () => {
        const { mdv } = await saveAndOpen(m => { first(m.analysisResultDisplays.resultDisplays).analysisResultOrder = []; });
        expect(first(mdv.analysisResultDisplays.resultDisplays).analysisResultOrder).toEqual([]);
    });

    it('programming code without a context', async () => {
        const result = m => Object.values(m.analysisResultDisplays.analysisResults).find(r => r.programmingCode);
        const { mdv } = await saveAndOpen(m => { delete result(m).programmingCode.context; });
        expect(result(mdv).programmingCode.code).toContain('proc means');
    });

    it('a formal expression which is not filled in yet', async () => {
        const { mdv } = await saveAndOpen(m => { first(m.methods).formalExpressions = [{}]; });
        expect(first(mdv.methods).formalExpressions).toEqual([{ context: '', value: '' }]);
    });

    it('a formal expression of a file without its context', async () => {
        const { xml } = await saveAndOpen(m => { first(m.methods).formalExpressions = [{ context: 'SAS', value: 'x = 1;' }]; });
        const odm = await parseXmlString(xml.replace(' Context="SAS"', ''));
        expect(first(odm.study.metaDataVersion.methods).formalExpressions).toEqual([{ value: 'x = 1;' }]);
    });

    it('a blank coded value stays blank', async () => {
        const { xml, mdv } = await saveAndOpen(m => { first(decoded(m).codeListItems).codedValue = ''; });
        expect(xml).toContain('CodedValue=""');
        expect(Object.values(decoded(mdv).codeListItems).map(item => item.codedValue)).toContain('');
    });
});
