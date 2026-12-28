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
// @ts-check
import { RangeCheck } from 'core/defineStructure.js';
import getOidByName from 'utils/getOidByName.js';

// A quote within a value in the same quotes is doubled
const value = `(?:"(?:[^"]|"")*"|'(?:[^']|'')*'|[^'",\\s][^,\\s]*)`;
const variable = '(?:\\w+\\.)?\\w+';
// Name, comparator and value, or name, comparator and list of values; ends before the next AND or at the end
const rangeCheck = new RegExp(
    `(${variable})\\s+(?:(eq|ne|lt|le|gt|ge)\\s+(${value})|(in|notin)\\s+\\((\\s*${value}\\s*(?:,\\s*${value}\\s*)*)\\))(?:\\s+and\\s+(?=\\S)|\\s*$)`, 'iy'
);
const listValue = new RegExp(`\\s*(${value})\\s*(?:,|$)`, 'y');

/**
 * All matches of a sticky expression from the start to the end of the text
 * @param {RegExp} regex
 * @param {string} text
 * @returns {RegExpExecArray[] | undefined} undefined if something else is in the text
 */
const matchAll = (regex, text) => {
    const matches = [];
    let position = 0;
    while (position < text.length) {
        regex.lastIndex = position;
        const match = regex.exec(text);
        if (match === null) {
            return undefined;
        }
        matches.push(match);
        position = regex.lastIndex;
    }
    return matches;
};

const removeQuotes = (/** @type {string} */ text) => {
    const quote = text[0];
    return text.length > 1 && (quote === '"' || quote === "'") && text.endsWith(quote)
        ? text.slice(1, -1).replaceAll(quote + quote, quote)
        : text;
};

/**
 * @param {string} line
 * @returns {{ name: string, comparator: string, checkValues: string[] }[] | undefined} undefined if it is not a where clause
 */
const parseLine = (line) => (
    matchAll(rangeCheck, line.replace(/[\r\n\t]/g, ' ').trim())?.map(([, name, single, singleValue, multiple, list]) => ({
        name,
        comparator: (single || multiple).toUpperCase(),
        checkValues: (single ? [singleValue] : (matchAll(listValue, list.trim()) || []).map(match => match[1])).map(removeQuotes),
    }))
);

/**
 * OIDs of a variable, given as name or as dataset.name
 * @param {string} name
 * @param {any} mdv
 * @param {string} [datasetOid] dataset of the names without one
 */
const findVariable = (name, mdv, datasetOid) => {
    const [itemName, datasetName] = name.split('.').reverse();
    const itemGroupOid = datasetName === undefined ? datasetOid : getOidByName(mdv, 'itemGroups', datasetName);
    const itemOid = itemGroupOid === undefined ? undefined : getOidByName(mdv, 'ItemRefs', itemName, itemGroupOid);
    return { itemGroupOid, itemOid };
};

/**
 * @param {string} line
 * @param {any} mdv
 * @param {string} [datasetOid]
 * @param {boolean} [fixedDataset] only variables of datasetOid are allowed
 */
const validateWhereClauseLine = (line, mdv, datasetOid, fixedDataset) => {
    const rangeChecks = parseLine(line);
    return rangeChecks !== undefined && rangeChecks.every(({ name }) => {
        const { itemGroupOid, itemOid } = findVariable(name, mdv, datasetOid);
        return itemOid !== undefined && !(fixedDataset === true && itemGroupOid !== datasetOid);
    });
};

/**
 * @param {string} line a valid where clause
 * @param {any} mdv
 * @param {string} [datasetOid]
 */
const convertWhereClauseLineToRangeChecks = (line, mdv, datasetOid) => {
    const rangeChecks = parseLine(line);
    if (rangeChecks === undefined) {
        throw new Error(`Where Clause ${line} is invalid.`);
    }
    return rangeChecks.map(({ name, comparator, checkValues }) => (
        { ...new RangeCheck({ comparator, checkValues, ...findVariable(name, mdv, datasetOid) }) }
    ));
};

export { convertWhereClauseLineToRangeChecks, validateWhereClauseLine };
