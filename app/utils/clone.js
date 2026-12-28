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

// A deep copy which keeps the classes of the elements, which structuredClone does not. Objects used
// more than once in the source are also one object in the copy.
const copy = (source, copies) => {
    if (typeof source !== 'object' || source === null) return source;
    if (copies.has(source)) return copies.get(source);

    let result;
    if (Array.isArray(source)) {
        result = [];
    } else if (source instanceof Date) {
        result = new Date(source.getTime());
    } else if (source instanceof RegExp || source instanceof Map || source instanceof Set) {
        result = structuredClone(source);
    } else {
        result = Object.create(Object.getPrototypeOf(source));
    }
    copies.set(source, result);
    Object.keys(source).forEach(key => {
        result[key] = copy(source[key], copies);
    });
    return result;
};

const clone = source => copy(source, new Map());

export default clone;
