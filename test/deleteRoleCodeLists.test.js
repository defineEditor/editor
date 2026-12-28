import { beforeAll, describe, expect, it, vi } from 'vitest';
import itemGroups from 'reducers/itemGroups.js';
import valueLists from 'reducers/valueLists.js';
import { deleteCodeLists } from 'actions/index.js';
import { getRoleCodeListOids } from 'utils/getUpdatedDefineBeforeSave.js';
import { loadSyntheticOdm } from './helpers/define.js';

vi.mock('store/index.js', () => ({ default: { getState: vi.fn(), dispatch: vi.fn() } }));

const remove = oid => deleteCodeLists({ codeListOids: [oid], itemDefOids: [] });

describe('deleting a role codelist', () => {
    let mdv;
    beforeAll(async () => { mdv = (await loadSyntheticOdm()).study.metaDataVersion; });

    it('removes the references of dataset variables and keeps their roles', () => {
        expect(getRoleCodeListOids(mdv)).toContain('CL.ROLE');
        const result = itemGroups(mdv.itemGroups, remove('CL.ROLE'));
        expect(getRoleCodeListOids({ itemGroups: result })).not.toContain('CL.ROLE');
        const roles = groups => Object.values(groups)
            .flatMap(group => Object.values(group.itemRefs).map(itemRef => itemRef.role));
        expect(roles(result)).toEqual(roles(mdv.itemGroups));
    });

    it('removes the references of value lists', () => {
        const lists = { VL: { oid: 'VL', itemRefs: { IR: { oid: 'IR', role: 'Topic', roleCodeListOid: 'CL.ROLE' } } } };
        expect(valueLists(lists, remove('CL.ROLE')).VL.itemRefs.IR)
            .toEqual({ oid: 'IR', role: 'Topic', roleCodeListOid: undefined });
    });

    it('changes nothing for other codelists', () => {
        expect(itemGroups(mdv.itemGroups, remove('CL.OTHER'))).toBe(mdv.itemGroups);
        expect(valueLists(mdv.valueLists, remove('CL.OTHER'))).toBe(mdv.valueLists);
    });
});
