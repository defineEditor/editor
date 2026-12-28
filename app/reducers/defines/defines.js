/***********************************************************************************
* This file is part of Visual Define-XML Editor. A program which allows to review  *
* and edit XML files created using the CDISC Define-XML standard.                  *
* Copyright (C) 2018 Dmitry Kolosov                                                *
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
    DEFINE_ADD,
    DEFINE_DEL,
    DEFINE_UPD,
    STUDY_IMPORT,
    APP_SAVE,
    STUDY_DEL
} from 'constants/action-types';
import { defines as initialState } from 'constants/initialValues.js';

/** @import { Reducer, Update } from '../../reducers/reducerTypes' */
/** @typedef {typeof initialState} State */

/** @type {Update<State>} */
const addDefine = (state, action) => {
    // In case the Define is replaced, update only the define info
    if (state.allIds.includes(action.updateObj.define.id)) {
        return {
            ...state,
            byId: {
                ...state.byId,
                [action.updateObj.define.id]: action.updateObj.define
            },
        };
    } else {
        return {
            byId: {
                ...state.byId,
                [action.updateObj.define.id]: action.updateObj.define
            },
            allIds: [...state.allIds, action.updateObj.define.id]
        };
    }
};

/** @type {Update<State>} */
const deleteStudy = (state, action) => {
    let idExists = action.deleteObj.defineIds.some(defineId => {
        return state.allIds.includes(defineId);
    });
    if (idExists) {
        let newState = {
            byId: { ...state.byId },
            allIds: [...state.allIds]
        };

        action.deleteObj.defineIds.forEach(defineId => {
            if (newState.allIds.includes(defineId)) {
                delete newState.byId[defineId];
                newState.allIds.splice(newState.allIds.indexOf(defineId), 1);
            }
        });

        return newState;
    } else {
        return state;
    }
};

/** @type {Update<State>} */
const updateDefine = (state, action) => {
    if (state.byId.hasOwnProperty(action.updateObj.defineId)) {
        let newState = { ...state };
        newState.byId = {
            ...newState.byId,
            [action.updateObj.defineId]: {
                ...newState.byId[action.updateObj.defineId],
                ...action.updateObj.properties
            }
        };
        return newState;
    } else {
        return state;
    }
};

/** @type {Update<State>} */
const deleteDefine = (state, action) => {
    if (state.allIds.includes(action.deleteObj.defineId)) {
        let newState = {
            byId: { ...state.byId },
            allIds: [...state.allIds]
        };

        delete newState.byId[action.deleteObj.defineId];
        newState.allIds.splice(
            newState.allIds.indexOf(action.deleteObj.defineId),
            1
        );

        return newState;
    } else {
        return state;
    }
};

/** @type {Update<State>} */
const appSave = (state, action) => {
    if (state.allIds.includes(action.updateObj.defineId)) {
        let newById = {
            ...state.byId,
            [action.updateObj.defineId]: {
                ...state.byId[action.updateObj.defineId],
                stats: action.updateObj.stats || state.byId[action.updateObj.defineId].stats,
                lastChanged: new Date().toISOString(),
            }
        };
        return { ...state, byId: newById };
    } else {
        return state;
    }
};

/** @type {Update<State>} */
const handleImportStudy = (state, action) => {
    return {
        ...state,
        byId: { ...state.byId, ...action.updateObj.defines },
        allIds: state.allIds.concat(Object.keys(action.updateObj.defines)),
    };
};

/** @type {Reducer<State>} */
const defines = (state = initialState, action) => {
    switch (action.type) {
        case DEFINE_ADD:
            return addDefine(state, action);
        case DEFINE_UPD:
            return updateDefine(state, action);
        case DEFINE_DEL:
            return deleteDefine(state, action);
        case STUDY_DEL:
            return deleteStudy(state, action);
        case STUDY_IMPORT:
            return handleImportStudy(state, action);
        case APP_SAVE:
            return appSave(state, action);
        default:
            return state;
    }
};

export default defines;
