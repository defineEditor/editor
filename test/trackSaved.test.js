import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { ActionCreators } from 'store/undoable.js';
import { initStores } from 'platform/store.js';
import { UPD_CODELIST } from 'constants/action-types.js';

// The store reads the saved state when it is imported
let directory, store, addOdm, appSave, changePage, deleteCodeLists, loadSyntheticOdm;

const main = () => store.getState().present.ui.main;
const odm = () => store.getState().present.odm;
const rename = name => store.dispatch({ type: UPD_CODELIST, oid: 'CL.SEX', updateObj: { name } });
const save = (saved = odm()) => store.dispatch(appSave({ defineId: 'D', stats: {}, lastSaveHistoryIndex: store.getState().index, odm: saved }));

describe('unsaved changes', () => {
    beforeAll(async () => {
        directory = fs.mkdtempSync(path.join(os.tmpdir(), 'define-state-'));
        await initStores({ directory, names: ['state', 'stdConstantExtensions'] });
        store = (await import('store/index.js')).default;
        ({ addOdm, appSave, changePage, deleteCodeLists } = await import('actions/index.js'));
        ({ loadSyntheticOdm } = await import('./helpers/define.js'));
    });

    afterAll(() => { fs.rmSync(directory, { recursive: true, force: true }); });

    beforeEach(async () => {
        store.dispatch(changePage({ page: 'editor', defineId: 'D', studyId: 'S' }));
        store.dispatch(addOdm(await loadSyntheticOdm()));
        store.dispatch(ActionCreators.clearHistory());
        expect(main().isCurrentDefineSaved).toBe(true);
    });

    it('are counted from the opening of a document', () => {
        rename('A');
        store.dispatch(changePage({ page: 'editor', defineId: 'E', studyId: 'S' }));
        expect(store.getState().index - main().lastSaveHistoryIndex).toBe(0);
        expect(main().isCurrentDefineSaved).toBe(true);
        store.dispatch(ActionCreators.clearHistory());
        rename('B');
        expect(store.getState().index - main().lastSaveHistoryIndex).toBe(1);
    });

    it('include deleted codelists', () => {
        store.dispatch(deleteCodeLists({ codeListOids: ['CL.SEX'], itemDefOids: [], reviewCommentOids: {} }));
        expect(main().isCurrentDefineSaved).toBe(false);
    });

    it('are gone when everything is undone', () => {
        rename('A');
        expect(main().isCurrentDefineSaved).toBe(false);
        store.dispatch(ActionCreators.undo());
        expect(main().isCurrentDefineSaved).toBe(true);
        store.dispatch(ActionCreators.redo());
        expect(main().isCurrentDefineSaved).toBe(false);
    });

    it('include undoing what has been saved', () => {
        rename('A');
        save();
        expect(main().isCurrentDefineSaved).toBe(true);
        const { lastSaveHistoryIndex } = main();
        store.dispatch(ActionCreators.undo());
        expect(main().isCurrentDefineSaved).toBe(false);
        expect(main().lastSaveHistoryIndex).toBe(lastSaveHistoryIndex);
        store.dispatch(ActionCreators.redo());
        expect(main().isCurrentDefineSaved).toBe(true);
    });

    it('include changes made while the file is being written', () => {
        rename('A');
        const saved = odm();
        rename('B');
        save(saved);
        expect(main().isCurrentDefineSaved).toBe(false);
        store.dispatch(ActionCreators.undo());
        expect(main().isCurrentDefineSaved).toBe(true);
    });
});
