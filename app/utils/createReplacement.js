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

/**
 * Search and replace of the bulk update of variables
 * @param {object} options
 * @param {string} options.source text to find, or a regular expression
 * @param {string} [options.target] with a regular expression, $1 is its first group
 * @param {boolean} [options.regex]
 * @param {boolean} [options.matchCase]
 * @param {boolean} [options.wholeWord]
 * @param {boolean} [options.replaceWholeString] only texts equal to the source
 * @returns {(text: string) => string | undefined} the changed text, undefined if the source is not in it
 */
const createReplacement = ({ source, target = '', regex, matchCase, wholeWord, replaceWholeString }) => {
    let pattern = source;
    if (!regex) {
        pattern = source.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        if (wholeWord) {
            pattern = `\\b${pattern}\\b`;
        }
        if (replaceWholeString) {
            pattern = `^${pattern}$`;
        }
    }
    const regExp = new RegExp(pattern, matchCase ? 'g' : 'gi');
    return text => {
        // Unlike test(), search() always starts at the beginning
        if (text.search(regExp) === -1) {
            return undefined;
        }
        return regex ? text.replace(regExp, target) : text.replace(regExp, () => target);
    };
};

export default createReplacement;
