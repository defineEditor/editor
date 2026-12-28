import { describe, expect, it } from 'vitest';
import reducer from 'reducers/ui/controlledTerminology.js';
import { deepFreeze } from './helpers/define.js';
import { STDCDL_DEL } from 'constants/action-types.js';

describe('deleting terminology', () => {
    const state = deepFreeze({
        ...reducer(undefined, { type: 'none' }), currentView: 'codedValues', codeLists: { packageId: 'CT1' }, codedValues: { codeListId: 'CL1' },
    });

    it('leaves the views of a deleted package', () => {
        expect(reducer(state, { type: STDCDL_DEL, deleteObj: { ctIds: ['CT1'] } })).toEqual({
            ...state, currentView: 'packages', codeLists: { packageId: undefined }, codedValues: { codeListId: undefined },
        });
    });

    it('keeps the view of another package', () => {
        expect(reducer(state, { type: STDCDL_DEL, deleteObj: { ctIds: ['CT2'] } })).toBe(state);
    });
});
