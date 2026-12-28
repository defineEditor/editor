import { describe, expect, it } from 'vitest';
import defines from 'reducers/defines/defines.js';
import { APP_SAVE } from 'constants/action-types';

const appSave = updateObj => ({ type: APP_SAVE, updateObj });

describe('saving a Define-XML', () => {
    const state = { byId: { D1: { id: 'D1', stats: { datasets: 4 } } }, allIds: ['D1'] };

    it('stores the statistics', () => {
        const stats = { datasets: 5 };
        expect(defines(state, appSave({ defineId: 'D1', stats })).byId.D1.stats).toEqual(stats);
    });

    it('keeps the statistics if none are given', () => {
        expect(defines(state, appSave({ defineId: 'D1' })).byId.D1.stats).toEqual({ datasets: 4 });
    });
});
