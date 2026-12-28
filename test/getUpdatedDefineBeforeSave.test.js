import { beforeAll, describe, expect, it, vi } from 'vitest';
import createDefine from 'core/createDefine.js';
import { getUpdatedDefineBeforeSave } from 'utils/getUpdatedDefineBeforeSave.js';
import { loadSyntheticOdm } from './helpers/define.js';

const state = {
    present: { settings: { editor: { removeUnusedCodeListsInDefineXml: true }, define: { sourceSystem: '' } } },
};
vi.mock('store/index.js', () => ({ default: { getState: () => state, dispatch: vi.fn() } }));

const codeListOids = odm => Object.keys(odm.study.metaDataVersion.codeLists);

describe('Define-XML before saving', () => {
    let odm;
    beforeAll(async () => { odm = await loadSyntheticOdm(); });

    it('keeps codelists which are used as role codelists', () => {
        const result = getUpdatedDefineBeforeSave(odm).odm;
        expect(codeListOids(odm)).toContain('CL.ROLE');
        expect(codeListOids(result)).toContain('CL.ROLE');
        const xml = createDefine(result, { version: '2.0.0' });
        const references = [...xml.matchAll(/(?:Role)?CodeListOID="([^"]+)"/g)].map(match => match[1]);
        references.forEach(oid => expect(xml).toContain(`<CodeList OID="${oid}"`));
    });

    it('removes unused codelists', () => {
        const mdv = odm.study.metaDataVersion;
        const unused = { ...mdv.codeLists['CL.ROLE'], oid: 'CL.UNUSED' };
        const changed = { ...odm, study: { ...odm.study, metaDataVersion: {
            ...mdv,
            codeLists: { ...mdv.codeLists, 'CL.UNUSED': unused },
            order: { ...mdv.order, codeListOrder: [...mdv.order.codeListOrder, 'CL.UNUSED'] },
        } } };
        const result = getUpdatedDefineBeforeSave(changed).odm;
        expect(codeListOids(result)).toEqual(codeListOids(odm));
        expect(result.study.metaDataVersion.order.codeListOrder).toEqual(mdv.order.codeListOrder);
    });

    it('does not write blank locations of datasets', () => {
        const xml = createDefine(getUpdatedDefineBeforeSave(odm).odm, { version: '2.0.0' });
        expect(xml).not.toMatch(/<def:leaf\s*\/>/);
        expect(xml).toContain('<def:leaf ID="LF.ADSL"');
    });
});
