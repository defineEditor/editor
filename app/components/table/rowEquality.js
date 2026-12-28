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

import deepEqual from 'fast-deep-equal';

// Whether a row would be shown in the same way. compare: functions for the properties for which
// the whole value does not matter, (previousValue, nextValue, previousRow, nextRow) => boolean
export function isSameRow (previous, next, compare = {}) {
    if (previous === next) {
        return true;
    }
    const keys = Object.keys(next);
    if (keys.length !== Object.keys(previous).length) {
        return false;
    }
    return keys.every(key => {
        const a = previous[key];
        const b = next[key];
        if (a === b) {
            return Object.prototype.hasOwnProperty.call(previous, key);
        }
        return compare[key] !== undefined ? compare[key](a, b, previous, next) : deepEqual(a, b);
    });
}
