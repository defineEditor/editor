// @ts-check
/***********************************************************************************
 * This file is part of Visual Define-XML Editor. A program which allows to review  *
 * and edit XML files created using the CDISC Define-XML standard.                  *
 * Copyright (C) 2020 Dmitry Kolosov                                                *
 *                                                                                  *
 * Visual Define-XML Editor is free software: you can redistribute it and/or modify *
 * it under the terms of version 3 of the GNU Affero General Public License         *
 *                                                                                  *
 * Visual Define-XML Editor is distributed in the hope that it will be useful,      *
 * but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY   *
 * or FITNESS FOR A PARTICULAR PURPOSE. See the GNU Affero General Public License   *
 * version 3 (http://www.gnu.org/licenses/agpl-3.0.txt) for more details.           *
 ***********************************************************************************/

// Reader of pasted or typed CSV (delimiter ",") and Excel (tab) tables

const isBreak = char => char === '\n' || char === '\r';

/**
 * Rows of cells; lines without any character are left out.
 * @param {string} text
 */
const splitRows = (text, delimiter, trim) => {
    const length = text.length;
    const ends = position => position >= length || text[position] === delimiter || isBreak(text[position]);
    const skipSpaces = (position) => {
        while (trim && !ends(position) && /\s/.test(text[position])) {
            position++;
        }
        return position;
    };

    // Null if the text starting at "start" is not a quoted cell after all
    const readQuoted = (start) => {
        let value = '';
        let from = start + 1;
        let position = from;
        while (true) {
            const quote = text.indexOf('"', position);
            if (quote === -1) {
                throw new Error('Unclosed quote');
            }
            if (text[quote + 1] === '"') {
                value += text.slice(from, quote + 1);
                from = quote + 2;
                position = from;
                continue;
            }
            const end = skipSpaces(quote + 1);
            if (ends(end)) {
                return { value: value + text.slice(from, quote), end };
            }
            // A single quote in the middle: within one line and cell the quotes are taken literally
            const cell = text.slice(start + 1, quote);
            if (!cell.includes(delimiter) && !/[\r\n]/.test(cell)) {
                return null;
            }
            position = quote + 1;
        }
    };

    const readCell = (start) => {
        const content = skipSpaces(start);
        const quoted = text[content] === '"' ? readQuoted(content) : null;
        if (quoted !== null) {
            return quoted;
        }
        let end = start;
        while (!ends(end)) {
            end++;
        }
        const value = text.slice(start, end);
        return { value: trim ? value.trim() : value, end };
    };

    const rows = [];
    // Byte order mark
    let position = text.charCodeAt(0) === 0xfeff ? 1 : 0;
    while (position < length) {
        if (isBreak(text[position])) {
            position++;
            continue;
        }
        const cells = [];
        let cell = readCell(position);
        cells.push(cell.value);
        while (text[cell.end] === delimiter) {
            cell = readCell(cell.end + 1);
            cells.push(cell.value);
        }
        rows.push(cells);
        position = cell.end + 1;
    }
    return rows;
};

/**
 * The first row names the columns. Columns without a name and cells without a column are dropped,
 * a short row has no attributes for the missing cells.
 * @param {string} text
 * @param {{ delimiter?: string, trim?: boolean }} [options]
 * @returns {Record<string, string>[]}
 */
export const parseCsv = (text, { delimiter = ',', trim = false } = {}) => {
    const [header, ...rows] = splitRows(text, delimiter, trim);
    return rows.map(cells => Object.fromEntries(
        cells.map((value, index) => [header[index], value]).filter(([name]) => name !== undefined && name !== '')
    ));
};
