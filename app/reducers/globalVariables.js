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
    UPD_GLOBALVARSSTOID,
    ADD_REVIEWCOMMENT,
    DEL_REVIEWCOMMENT,
} from 'constants/action-types';

/** @import * as T from '../core/defineTypes' */
/** @import { Reducer, Update } from '../reducers/reducerTypes' */
/** @typedef {T.GlobalVariables} State */

const initialState = {
    studyName: '',
    protocolName: '',
    studyDescription: '',
    reviewCommentOids: [],
};

/** @type {Update<State>} */
const updateGlobalVariables = (state, action) => {
    // The OID belongs to the study
    const { studyOid, ...newGlobalVariables } = action.updateObj;
    return { ...state, ...newGlobalVariables };
};

/** @type {Update<State>} */
const addReviewComment = (state, action) => {
    if (action.updateObj.sources.hasOwnProperty('globalVariables')) {
        return { ...state, reviewCommentOids: state.reviewCommentOids.concat([action.updateObj.oid]) };
    } else {
        return state;
    }
};

/** @type {Update<State>} */
const deleteReviewComment = (state, action) => {
    if (action.deleteObj.sources.hasOwnProperty('globalVariables')) {
        let newReviewCommentOids = state.reviewCommentOids.slice();
        newReviewCommentOids.splice(newReviewCommentOids.indexOf(action.deleteObj.oid), 1);
        return { ...state, reviewCommentOids: newReviewCommentOids };
    } else {
        return state;
    }
};

/** @type {Reducer<State>} */
const globalVariables = (state = initialState, action) => {
    switch (action.type) {
        case UPD_GLOBALVARSSTOID:
            return updateGlobalVariables(state, action);
        case ADD_REVIEWCOMMENT:
            return addReviewComment(state, action);
        case DEL_REVIEWCOMMENT:
            return deleteReviewComment(state, action);
        default:
            return state;
    }
};

export default globalVariables;
