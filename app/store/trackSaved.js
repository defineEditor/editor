/***********************************************************************************
* This file is part of Visual Define-XML Editor. A program which allows to review  *
* and edit XML files created using the CDISC Define-XML standard.                  *
* Copyright (C) 2026 Dmitry Kolosov                                                *
*                                                                                  *
* Visual Define-XML Editor is free software: you can redistribute it and/or modify *
* it under the terms of version 3 of the GNU Affero General Public License         *
*                                                                                  *
* Visual Define-XML Editor is distributed in the hope that it will be useful,      *
* but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY   *
* or FITNESS FOR A PARTICULAR PURPOSE. See the GNU Affero General Public License   *
* version 3 (http://www.gnu.org/licenses/agpl-3.0.txt) for more details.           *
***********************************************************************************/

import { ActionTypes } from 'redux-undo';
import { APP_SAVE, UI_CHANGEPAGE } from 'constants/action-types.js';

const { UNDO, REDO, JUMP, JUMP_TO_PAST, JUMP_TO_FUTURE, CLEAR_HISTORY } = ActionTypes;

// Wraps the reducer of the history. Whether the current Define-XML is saved is part of the state which undo
// and redo restore, but the file does not change with them. So the saved document is kept beside the history,
// and compared with the current one.
const trackSaved = reducer => (state, action) => {
    let next = reducer(state, action);
    let savedOdm = state && state.savedOdm;
    const { odm } = next.present;
    const mark = main => {
        next = { ...next, present: { ...next.present, ui: { ...next.present.ui, main: { ...next.present.ui.main, ...main } } } };
    };

    if (action.type === CLEAR_HISTORY) {
        // A document has been loaded
        savedOdm = odm;
        mark({ lastSaveHistoryIndex: 0 });
    } else if (action.type === UI_CHANGEPAGE && action.updateObj.page === 'editor' && action.updateObj.defineId) {
        // A new document is opened without being loaded again, so what created it is still in the history
        savedOdm = odm;
        mark({ lastSaveHistoryIndex: next.index });
    } else if (action.type === APP_SAVE && action.updateObj.odm !== undefined) {
        // It may have been changed while the file was being written
        savedOdm = action.updateObj.odm;
        mark({ isCurrentDefineSaved: odm === savedOdm });
    } else if ([UNDO, REDO, JUMP, JUMP_TO_PAST, JUMP_TO_FUTURE].includes(action.type) && next !== state) {
        mark({
            isCurrentDefineSaved: odm === savedOdm,
            lastSaveHistoryIndex: state.present.ui.main.lastSaveHistoryIndex,
        });
    }
    return next.savedOdm === savedOdm ? next : { ...next, savedOdm };
};

export default trackSaved;
