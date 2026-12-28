/***********************************************************************************
* This file is part of Visual Define-XML Editor. A program which allows to review  *
* and edit XML files created using the CDISC Define-XML standard.                  *
* Copyright (C) 2019 Dmitry Kolosov                                                *
*                                                                                  *
* Visual Define-XML Editor is free software: you can redistribute it and/or modify *
* it under the terms of version 3 of the GNU Affero General Public License         *
*                                                                                  *
* Visual Define-XML Editor is distributed in the hope that it will be useful,      *
* but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY   *
* or FITNESS FOR A PARTICULAR PURPOSE. See the GNU Affero General Public License   *
* version 3 (http://www.gnu.org/licenses/agpl-3.0.txt) for more details.           *
***********************************************************************************/

// @ts-check

import {
    UI_CHANGECTVIEW,
    UI_CHANGECTSETTINGS,
    UI_TOGGLECTCDISCLIBRARY,
    STDCDL_DEL,
} from 'constants/action-types';
import { ui } from 'constants/initialValues.js';

/** @import { Reducer, Update } from '../../reducers/reducerTypes' */
/** @typedef {typeof initialState} State */

const initialState = ui.controlledTerminology;

/** @type {Update<State>} */
const changeCtView = (state, action) => {
    let newState = {
        ...state,
        currentView: action.updateObj.view,
    };

    if (action.updateObj.packageId !== undefined) {
        newState = { ...newState, codeLists: { ...newState.codeLists, packageId: action.updateObj.packageId } };
    }

    if (action.updateObj.codeListId !== undefined) {
        newState = { ...newState, codedValues: { ...newState.codedValues, codeListId: action.updateObj.codeListId } };
    }

    return newState;
};

/** @type {Update<State>} */
const changeCtSettings = (state, action) => {
    let newState = { ...state };
    let view = action.updateObj.view;
    newState = { ...newState, [view]: { ...newState[view], ...action.updateObj.settings } };

    return newState;
};

/** @type {Update<State>} */
const changeCtCdiscLibrary = (state, action) => {
    return {
        ...state,
        useCdiscLibrary: action.updateObj === undefined ? !state.useCdiscLibrary : action.updateObj.status,
    };
};

/** @type {Update<State>} */
const handleDeleteControlledTerminology = (state, action) => {
    if (state.currentView !== 'packages' && action.deleteObj.ctIds.includes(state.codeLists.packageId)) {
        return {
            ...state,
            currentView: 'packages',
            codeLists: { ...state.codeLists, packageId: undefined },
            codedValues: { ...state.codedValues, codeListId: undefined },
        };
    }
    return state;
};

/** @type {Reducer<State>} */
const tabs = (state = initialState, action) => {
    switch (action.type) {
        case UI_CHANGECTVIEW:
            return changeCtView(state, action);
        case UI_CHANGECTSETTINGS:
            return changeCtSettings(state, action);
        case UI_TOGGLECTCDISCLIBRARY:
            return changeCtCdiscLibrary(state, action);
        case STDCDL_DEL:
            return handleDeleteControlledTerminology(state, action);
        default:
            return state;
    }
};

export default tabs;
