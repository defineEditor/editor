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
// The geometry of dragging an item of a vertical list. Items are given by their top and height, measured
// once, without transforms. Pure functions: no DOM

/** @typedef {{ top: number, height: number }} Span */

/**
 * The index of the item whose centre is nearest to y, the first one of two equally near ones.
 * The items are in the order of the list, so only a few of them are looked at
 * @param {Span[]} spans
 * @param {number} y
 */
export const closestIndex = (spans, y) => {
    const centre = index => spans[index].top + spans[index].height / 2;
    let low = 0;
    let high = spans.length - 1;
    while (low < high) {
        const middle = (low + high) >> 1;
        if (centre(middle) < y) {
            low = middle + 1;
        } else {
            high = middle;
        }
    }
    return low > 0 && y - centre(low - 1) <= centre(low) - y ? low - 1 : low;
};

/**
 * How far the item at index is drawn from its place while the item at from is over the one at over
 * @param {Span[]} spans
 * @param {number} from
 * @param {number} over
 * @param {number} index
 */
export const shift = (spans, from, over, index) => {
    const bottom = i => spans[i].top + spans[i].height;
    if (index === from) {
        return over > from ? bottom(over) - bottom(from) : spans[over].top - spans[from].top;
    }
    if (index > from && index <= over) {
        return -(spans[from].height + spans[index].top - bottom(index - 1));
    }
    if (index < from && index >= over) {
        return spans[from].height + spans[index + 1].top - bottom(index);
    }
    return 0;
};

// The part of a scrolled box at each of its ends in which it scrolls by itself, and the pixels per step
const EDGE = 0.2;
const SPEED = 10;

/**
 * The speed of the automatic scrolling in one direction: negative towards the start, 0 away from the ends.
 * It grows with the depth of the pointer in the edge, also beyond the box
 * @param {number} pointer
 * @param {number} start of the box on the screen
 * @param {number} size of the box
 */
export const edgeSpeed = (pointer, start, size) => {
    const edge = size * EDGE;
    if (edge <= 0) return 0;
    if (pointer <= start + edge) return -SPEED * (start + edge - pointer) / edge;
    if (pointer >= start + size - edge) return SPEED * (pointer - (start + size - edge)) / edge;
    return 0;
};

/**
 * How far a box is scrolled when the arrows move the dragged item from top to newTop on the screen: the item
 * is not moved beyond the middle of the box as long as the box can be scrolled instead
 * @param {number} top
 * @param {number} newTop
 * @param {{ top: number, height: number }} box on the screen
 * @param {number} scrolled
 * @param {number} maxScroll
 */
export const keyboardScroll = (top, newTop, box, scrolled, maxScroll) => {
    const delta = newTop - top;
    const middle = box.top + box.height / 2;
    const bottom = box.top + box.height;
    const beyond = delta > 0 ? newTop > middle || newTop < box.top : delta < 0 && (newTop < middle || newTop > bottom);
    if (!beyond) return 0;
    return Math.min(maxScroll, Math.max(0, scrolled + delta)) - scrolled;
};
