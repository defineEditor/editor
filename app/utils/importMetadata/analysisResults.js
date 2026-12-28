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

import { AnalysisResult } from 'core/armStructure.js';
import getOid from 'utils/getOid.js';
import clone from 'utils/clone.js';
import getOidByName from 'utils/getOidByName.js';
import { getDescription, setDescription } from 'utils/defineStructureUtils.js';
import { handleBlankAttributes } from 'utils/importMetadata/blanks.js';
import { checkDuplicateKeys, isChanged } from 'utils/importMetadata/common.js';
import { updateCriteria, updateDatasets, updateParameter, updateVariables } from 'utils/importMetadata/analysisResultSelection.js';
import { updateDatasetsComment, updateDocumentation, updateProgrammingCode } from 'utils/importMetadata/analysisResultTexts.js';
import removeMissingAnalysisResults from 'utils/importMetadata/removeAnalysisResults.js';

/** @typedef {import('utils/importMetadata/changes.js').ImportError} ImportError */

const findResultDisplays = (/** @type {any[]} */ rows, /** @type {any} */ mdv, /** @type {Record<string, any>} */ newResultDisplays) => {
    /** @type {Record<string, string>} */
    const resultDisplayOids = {};
    rows.forEach(row => {
        let oid = getOidByName(mdv, 'resultDisplays', row.resultDisplay);
        if (oid === undefined) {
            oid = Object.values(newResultDisplays).find(resultDisplay => resultDisplay.name === row.resultDisplay)?.oid;
        }
        if (oid === undefined) {
            throw new Error(`Result Display ${row.resultDisplay} is not defined.`);
        }
        resultDisplayOids[row.resultDisplay] = oid;
    });
    return resultDisplayOids;
};

// The analysis result of the display with the description of the row, or a new one
const findOrCreate = (/** @type {any} */ row, /** @type {string} */ resultDisplayOid, /** @type {any} */ mdv,
    /** @type {string[]} */ usedOids
) => {
    const { analysisResults } = mdv.analysisResultDisplays;
    const existing = /** @type {any} */ (Object.values(analysisResults))
        .filter((/** @type {any} */ candidate) => candidate.sources.resultDisplays.includes(resultDisplayOid))
        .find((/** @type {any} */ candidate) => getDescription(candidate) === row.description);
    if (existing !== undefined) {
        const analysisResult = new AnalysisResult({ ...clone(analysisResults[existing.oid]) });
        return { oid: existing.oid, analysisResult: /** @type {any} */ (analysisResult), isNew: false };
    }
    const oid = getOid('AnalysisResult', usedOids);
    usedOids.push(oid);
    const analysisResult = /** @type {any} */ (new AnalysisResult({ ...row, oid, documentation: undefined }));
    analysisResult.sources.resultDisplays.push(resultDisplayOid);
    return { oid, analysisResult, isNew: true };
};

const applyRow = (/** @type {any} */ analysisResult, /** @type {any} */ row,
    /** @type {{ mdv: any, changes: import('utils/importMetadata/changes.js').Changes, allItemGroups: Record<string, any>, varResult: Record<string, any> }} */
    { mdv, changes, allItemGroups, varResult },
    /** @type {ImportError[]} */ errors
) => {
    if (row.description !== undefined) {
        setDescription(analysisResult, row.description);
    }
    if (row.reason !== undefined) {
        analysisResult.analysisReason = row.reason;
    }
    if (row.purpose !== undefined) {
        analysisResult.analysisPurpose = row.purpose;
    }
    updateDocumentation(analysisResult, row, mdv, errors);
    updateDatasets(analysisResult, row, allItemGroups, errors);
    updateVariables(analysisResult, row, mdv.itemDefs, varResult, errors);
    updateParameter(analysisResult, row, mdv, errors);
    updateCriteria(analysisResult, row, { mdv, changes, allItemGroups, varResult }, errors);
    updateProgrammingCode(analysisResult, row, mdv, errors);
    updateDatasetsComment(analysisResult, row, mdv, changes);
};

// Adds a new analysis result to its result display
const addToResultDisplay = (/** @type {string} */ analysisResultOid, /** @type {string} */ resultDisplayOid, /** @type {any} */ mdv,
    /** @type {import('utils/importMetadata/resultDisplays.js').ResultDisplayResult} */ { newResultDisplays, updatedResultDisplays }
) => {
    const present = mdv.analysisResultDisplays.resultDisplays[resultDisplayOid];
    if (updatedResultDisplays[resultDisplayOid] !== undefined) {
        updatedResultDisplays[resultDisplayOid].analysisResultOrder.push(analysisResultOid);
    } else if (newResultDisplays[resultDisplayOid] !== undefined) {
        newResultDisplays[resultDisplayOid].analysisResultOrder.push(analysisResultOid);
    } else if (present !== undefined) {
        updatedResultDisplays[resultDisplayOid] = clone(present);
        updatedResultDisplays[resultDisplayOid].analysisResultOrder.push(analysisResultOid);
    }
};

/**
 * @param {any[]} analysisResultData
 * @param {object} input
 * @param {any} input.mdv
 * @param {boolean} [input.ignoreBlanks]
 * @param {boolean} [input.removeMissing] remove analysis results of the imported displays which have no row
 * @param {import('utils/importMetadata/changes.js').Changes} input.changes
 * @param {Record<string, any>} [input.newItemGroups]
 * @param {Record<string, any>} input.varResult
 * @param {import('utils/importMetadata/resultDisplays.js').ResultDisplayResult} input.resultDisplayResult
 *     gets the changes of the order of analysis results
 */
const convertAnalysisResults = (analysisResultData, {
    mdv, ignoreBlanks, removeMissing, changes, newItemGroups, varResult, resultDisplayResult,
}) => {
    /** @type {ImportError[]} */
    const errors = [];
    if (!analysisResultData || analysisResultData.length === 0) {
        return { analysisResultResult: {}, errors };
    }
    /** @type {Record<string, any>} */
    const newAnalysisResults = {};
    /** @type {Record<string, any>} */
    const updatedAnalysisResults = {};
    const usedOids = Object.keys(mdv.analysisResultDisplays.analysisResults);
    if (checkDuplicateKeys(analysisResultData, ['resultDisplay', 'description'])) {
        errors.push({
            id: 'duplicateKeys',
            message: 'There are duplicate keys for analysis result metadata. Attribute **resultDisplay, description** values must be unique.'
        });
    }
    const resultDisplayOids = findResultDisplays(analysisResultData, mdv, resultDisplayResult.newResultDisplays);
    const context = { mdv, changes, allItemGroups: { ...mdv.itemGroups, ...newItemGroups }, varResult };

    Object.keys(resultDisplayOids).forEach(name => {
        const resultDisplayOid = resultDisplayOids[name];
        const rows = analysisResultData.filter(row => row.resultDisplay === name);
        rows.forEach(rawRow => {
            const row = handleBlankAttributes(rawRow, ignoreBlanks);
            const { oid, analysisResult, isNew } = findOrCreate(row, resultDisplayOid, mdv, usedOids);
            applyRow(analysisResult, row, context, errors);
            if (isNew) {
                newAnalysisResults[oid] = { ...analysisResult };
                addToResultDisplay(analysisResult.oid, resultDisplayOid, mdv, resultDisplayResult);
            } else if (isChanged(mdv.analysisResultDisplays.analysisResults[oid], analysisResult)) {
                updatedAnalysisResults[oid] = { ...analysisResult };
            }
        });
        if (removeMissing === true && mdv.analysisResultDisplays.resultDisplays[resultDisplayOid] !== undefined) {
            removeMissingAnalysisResults(resultDisplayOid, rows, mdv, changes, resultDisplayResult.updatedResultDisplays);
        }
    });
    return { analysisResultResult: { newAnalysisResults, updatedAnalysisResults }, errors };
};

export default convertAnalysisResults;
