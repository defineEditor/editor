/***********************************************************************************
 * This file is part of Visual Define-XML Editor. A program which allows to review  *
 * and edit XML files created using the CDISC Define-XML standard.                  *
 * Copyright (C) 2020 Dmitry Kolosov                                                *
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

import { handleBlankAttributes } from 'utils/importMetadata/blanks.js';
import deepEqual from 'utils/equal.js';

/**
 * Class instances are stored as plain objects
 * @param {any} object
 * @returns {any}
 */
export const toSimpleObject = (object) => {
    if (Array.isArray(object)) {
        return object.map(item => { return { ...item }; });
    } else {
        return { ...object };
    }
};

/**
 * Blank and missing attributes are not a difference
 * @param {any} original
 * @param {any} updated
 * @param {boolean} [recursive]
 */
export const isChanged = (original, updated, recursive = true) => (
    !deepEqual(handleBlankAttributes(original, false, recursive), handleBlankAttributes(updated, false, recursive))
);

/**
 * @param {Record<string, any>[]} data
 * @param {string[]} keys
 */
export const checkDuplicateKeys = (data, keys) => {
    const ids = data
        .map(row => keys.filter(key => row[key] !== undefined).map(key => row[key]).join('@#delmiter#@'))
        .filter(id => id !== '');
    return ids.some((id, index) => ids.indexOf(id) !== index);
};
