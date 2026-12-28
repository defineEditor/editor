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

// Attributes without which a row cannot be imported
const tabs = {
    dsData: { kind: 'dataset', names: ['dataset'] },
    varData: { kind: 'variable', names: ['dataset', 'variable'] },
    codeListData: { kind: 'codelist', names: ['codeList'] },
    codedValueData: { kind: 'coded value', names: ['codeList', 'codedValue'] },
    resultDisplayData: { kind: 'result display', names: ['resultDisplay'] },
    analysisResultData: { kind: 'analysis result', names: ['resultDisplay', 'description'] },
};

const isBlank = (/** @type {unknown} */ value) => value === undefined || value === null || value === '';

/**
 * Removes the blank rows, changing the metadata, and reports the rows which cannot be imported.
 * @param {Record<string, any>} metadata rows of each tab
 * @returns {import('utils/importMetadata/changes.js').ImportError[]}
 */
const checkRows = (metadata) => {
    /** @type {import('utils/importMetadata/changes.js').ImportError[]} */
    const errors = [];
    Object.entries(tabs).forEach(([tab, { kind, names }]) => {
        if (!Array.isArray(metadata[tab])) {
            return;
        }
        metadata[tab] = metadata[tab].filter((/** @type {Record<string, any>} */ row, /** @type {number} */ index) => {
            if (Object.values(row).every(isBlank)) {
                return false;
            }
            // A blank coded value is a value
            const isMissing = (/** @type {string} */ name) => isBlank(row[name]) && !(name === 'codedValue' && row[name] === '');
            names.filter(isMissing).forEach(name => {
                errors.push({
                    id: 'missingName',
                    message: `Row ${index + 1} of ${kind} metadata has no value of attribute **${name}**.`
                });
            });
            const { type, codeListType } = row;
            if (tab === 'codeListData' && !isBlank(type) && !isBlank(codeListType) &&
                String(type).toLowerCase() !== String(codeListType).toLowerCase()
            ) {
                errors.push({
                    id: 'additional',
                    message: `Row ${index + 1} of ${kind} metadata has different values of attributes **type** and **codeListType**: "${type}" and "${codeListType}".`
                });
            }
            return true;
        });
    });
    return errors;
};

export default checkRows;
