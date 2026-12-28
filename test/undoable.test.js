import { describe, expect, it } from 'vitest';
import undoable, { ActionCreators } from 'store/undoable.js';

// The expected histories are those of redux-undo 1.1.0, which this module replaced
const reducer = (state, action) => action.value === undefined ? state : action.value;
const history = undoable(reducer, { filter: action => action.type === 'EDIT' });
const edit = value => ({ type: 'EDIT', value });
const show = value => ({ type: 'UI', value });
const run = (...actions) => actions.reduce(history, 'a');
const shape = ({ past, present, future, _latestUnfiltered, index }) => [past.join(''), present, future.join(''), _latestUnfiltered, index];

describe('undo history', () => {
    it('starts from the preloaded state', () => {
        expect(shape(run({ type: '@@redux/INIT' }))).toEqual(['', 'a', '', 'a', 0]);
    });

    it('undoes, redoes and jumps', () => {
        const edited = run(edit('b'), edit('c'), edit('d'));
        expect(shape(edited)).toEqual(['abc', 'd', '', 'd', 3]);
        const back = history(edited, ActionCreators.jump(-2));
        expect(shape(back)).toEqual(['a', 'b', 'cd', 'b', 1]);
        expect(shape(history(back, ActionCreators.redo()))).toEqual(['ab', 'c', 'd', 'c', 2]);
        expect(shape(history(back, ActionCreators.jump(2)))).toEqual(['abc', 'd', '', 'd', 3]);
        expect(shape(history(back, ActionCreators.undo()))).toEqual(['', 'a', 'bcd', 'a', 0]);
        expect(shape(history(back, edit('e')))).toEqual(['ab', 'e', '', 'e', 2]);
    });

    it('returns the same history if there are not so many steps', () => {
        const edited = run(edit('b'));
        for (const steps of [-2, 0, 1]) {
            expect(history(edited, ActionCreators.jump(steps))).toBe(edited);
        }
    });

    it('does not store filtered actions, which undo drops', () => {
        const shown = run(edit('b'), show('B'));
        expect(shape(shown)).toEqual(['a', 'B', '', 'b', 1]);
        expect(shape(history(shown, ActionCreators.undo()))).toEqual(['', 'a', 'b', 'a', 0]);
        expect(shape(history(shown, edit('c')))).toEqual(['ab', 'c', '', 'c', 2]);
        // Filtered actions keep what can be redone
        expect(shape(run(edit('b'), ActionCreators.undo(), show('A')))).toEqual(['', 'A', 'b', 'a', 0]);
    });

    it('compares a new state with the latest stored one', () => {
        const shown = run(show('A'));
        expect(history(shown, show('a'))).toBe(shown);
        // An action which changes nothing is stored after a filtered one
        expect(shape(history(shown, edit(undefined)))).toEqual(['a', 'A', '', 'A', 1]);
    });

    it('clears the history', () => {
        expect(shape(run(edit('b'), show('B'), ActionCreators.clearHistory()))).toEqual(['', 'B', '', 'B', 0]);
    });
});
