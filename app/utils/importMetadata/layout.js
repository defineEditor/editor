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

// Conversions of the imported metadata between its layouts: a table (array of rows), CSV text and
// the tab separated text of Excel. The text is read by utils/csv.js.
import { parseCsv } from 'utils/csv.js';

/** @typedef {'table'|'csv'|'excel'} Layout */

const delimiterOf = (/** @type {string} */ layout) => (layout === 'csv' ? ',' : '\t');

const isEmpty = (/** @type {any} */ data) => !data || (typeof data === 'object' && Object.keys(data).length === 0);

/**
 * @param {Record<string, any>[]} rows
 * @param {boolean} [definedOnly] leave out the columns without any value
 * @returns {string[]} the columns of all rows in the order of their first appearance
 */
const columnsOf = (rows, definedOnly) => {
    /** @type {Set<string>} */
    const columns = new Set();
    rows.forEach(row => {
        Object.keys(row).filter(name => !definedOnly || row[name] !== undefined).forEach(name => columns.add(name));
    });
    return [...columns];
};

/**
 * @param {Record<string, any>[]} rows
 * @param {string} delimiter
 * @param {string[]} [names] columns, by default those with a value in some row
 * @returns {string} a header with the columns, then the rows
 */
export const toCsv = (rows, delimiter, names = columnsOf(rows, true)) => {
    const toCell = (/** @type {unknown} */ value) => {
        const text = value === undefined || value === null ? '' : String(value);
        return text.includes(delimiter) || /["\r\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
    };
    const toLine = (/** @type {unknown[]} */ values) => {
        const line = values.map(toCell).join(delimiter);
        // Blank lines are skipped when reading
        return line === '' && values.length === 1 ? '""' : line;
    };
    return [toLine(names), ...rows.map(row => toLine(names.map(name => row[name])))].join('\n');
};

/**
 * CSV of the rows which the dialogs load from XPT files and from the Define. A column stays also
 * if it is blank in every row.
 * @param {Record<string, any>[]} rows
 * @param {string[]} [columns] by default the columns of all rows
 * @returns {string} blank if there are no rows
 */
export const rowsToCsv = (rows, columns = columnsOf(rows)) => (rows.length > 0 ? toCsv(rows, ',', columns) : '');

/**
 * @param {any} data
 * @param {Layout} layout
 * @param {Layout} newLayout
 * @param {{ trimValues?: boolean }} options
 * @returns {any} the data in the new layout, false if it cannot be converted
 */
export const convertLayout = (data, layout, newLayout, options) => {
    try {
        if (layout === newLayout) {
            return data;
        } else if (isEmpty(data)) {
            return newLayout === 'table' ? [] : '';
        }
        let rows = data;
        if (layout !== 'table') {
            rows = parseCsv(data, { delimiter: delimiterOf(layout), trim: options.trimValues });
            if (rows.length === 0) {
                return false;
            }
        }
        return newLayout === 'table' ? rows : toCsv(rows, delimiterOf(newLayout));
    } catch (error) {
        return false;
    }
};

/**
 * @param {any[]} tabs data of each tab
 * @param {Layout} layout
 * @param {Layout} newLayout
 * @param {{ trimValues?: boolean }} options
 * @returns {{ data: any[], failed: number[] }} failed lists the tabs which cannot be converted
 */
export const convertTabs = (tabs, layout, newLayout, options) => {
    const data = tabs.map(tab => convertLayout(tab, layout, newLayout, options));
    return { data, failed: data.flatMap((tab, index) => (tab === false ? [index] : [])) };
};

/**
 * Removes the blank rows of copied cells and the line breaks at the end.
 * @param {string} text
 * @param {'csv'|'excel'} layout
 */
export const cleanPastedText = (text, layout) => {
    const delimiter = delimiterOf(layout);
    const delimiterCount = text.slice(0, text.indexOf('\n')).split(delimiter).length - 1;
    // Excel on Windows ends the lines with CR LF
    return text
        .replace(new RegExp(`^${delimiter}{${delimiterCount}}(?=\r?$)`, 'gm'), '')
        .replace(/[\r\n]*$/, '');
};
