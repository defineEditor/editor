/***********************************************************************************
 * This file is part of Visual Define-XML Editor. A program which allows to review  *
 * and edit XML files created using the CDISC Define-XML standard.                  *
 * Copyright (C) 2026 Visual Define-XML Editor contributors                         *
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
// Undo history of a reducer. It replaces the redux-undo package and keeps its action types, the fields of the
// history which are read and what happens with the actions which are not stored.

export const ActionTypes = Object.freeze({
    UNDO: '@@redux-undo/UNDO',
    REDO: '@@redux-undo/REDO',
    JUMP: '@@redux-undo/JUMP',
    CLEAR_HISTORY: '@@redux-undo/CLEAR_HISTORY',
});

export const ActionCreators = Object.freeze({
    undo: () => ({ type: ActionTypes.UNDO }),
    redo: () => ({ type: ActionTypes.REDO }),
    /** @param {number} index steps forward, or back if negative */
    jump: index => ({ type: ActionTypes.JUMP, index }),
    clearHistory: () => ({ type: ActionTypes.CLEAR_HISTORY }),
});

/**
 * @typedef {object} History
 * @property {any[]} past
 * @property {any} present
 * @property {any[]} future
 * @property {any} _latestUnfiltered The state which undo and redo move from: the present one without the changes
 *     of the actions which are not stored
 * @property {number} index Length of the past
 */

/** @returns {History} */
const newHistory = (past, present, future, latestUnfiltered = present) =>
    ({ past, present, future, _latestUnfiltered: latestUnfiltered, index: past.length });

// The same history if there are not so many steps
const jump = (history, steps) => {
    const { past, future, _latestUnfiltered } = history;
    if (steps > 0 && steps <= future.length) {
        return newHistory(
            [...past, _latestUnfiltered, ...future.slice(0, steps - 1)],
            future[steps - 1],
            future.slice(steps),
        );
    }
    const index = past.length + steps;
    if (steps < 0 && index >= 0) {
        return newHistory(past.slice(0, index), past[index], [...past.slice(index + 1), _latestUnfiltered, ...future]);
    }
    return history;
};

/**
 * @param {(state: any, action: any) => any} reducer
 * @param {{ filter: (action: any) => boolean }} options The changes of the actions for which the filter
 *     is false are not stored in the history
 * @returns {(state: any, action: any) => History}
 */
const undoable = (reducer, { filter }) => (state, action) => {
    if (state === undefined) {
        return newHistory([], reducer(undefined, { type: '@@redux-undo/CREATE_HISTORY' }), []);
    }
    // The preloaded state is not a history yet
    const history = state._latestUnfiltered === undefined ? newHistory([], state, []) : state;

    switch (action.type) {
        case ActionTypes.UNDO:
            return jump(history, -1);
        case ActionTypes.REDO:
            return jump(history, 1);
        case ActionTypes.JUMP:
            return jump(history, action.index);
        case ActionTypes.CLEAR_HISTORY:
            return newHistory([], history.present, []);
        default: {
            const present = reducer(history.present, action);
            // Compared with the latest stored state, not with the present one
            if (present === history._latestUnfiltered) {
                return history;
            }
            if (!filter(action)) {
                return newHistory(history.past, present, history.future, history._latestUnfiltered);
            }
            return newHistory([...history.past, history._latestUnfiltered], present, []);
        }
    }
};

export default undoable;
