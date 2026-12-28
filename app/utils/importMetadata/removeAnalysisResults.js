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

import clone from 'utils/clone.js';
import { getDescription } from 'utils/defineStructureUtils.js';
import { addSource } from 'utils/importMetadata/changes.js';

/**
 * Unlinks the analysis results of a result display which are not in the import.
 * @param {string} resultDisplayOid
 * @param {any[]} rows rows of this result display
 * @param {any} mdv
 * @param {import('utils/importMetadata/changes.js').Changes} changes gets the removed links
 * @param {Record<string, any>} updatedResultDisplays gets the result display without the removed results
 */
const removeMissingAnalysisResults = (resultDisplayOid, rows, mdv, changes, updatedResultDisplays) => {
    const { resultDisplays, analysisResults } = mdv.analysisResultDisplays;
    const { removedSources } = changes;
    const importDescriptions = rows.map(row => row.description);
    // No need to go through updated result display, because we are searching for exisiting analysis results
    resultDisplays[resultDisplayOid].analysisResultOrder.forEach((/** @type {string} */ arOid) => {
        const analysisResult = analysisResults[arOid];
        if (importDescriptions.includes(getDescription(analysisResult))) {
            return;
        }
        if (analysisResult.analysisDatasetsCommentOid !== undefined) {
            addSource(removedSources.comments, analysisResult.analysisDatasetsCommentOid, 'analysisResults', arOid);
        }
        Object.values(analysisResult.analysisDatasets).forEach(anDs => {
            if (anDs.whereClauseOid !== undefined) {
                addSource(removedSources.whereClauses, anDs.whereClauseOid, arOid, anDs.itemGroupOid);
            }
        });
        if (analysisResult.reviewCommentOids.length > 0) {
            removedSources.reviewComments.analysisResults[arOid] = analysisResult.reviewCommentOids;
        }
        if (updatedResultDisplays[resultDisplayOid] === undefined) {
            updatedResultDisplays[resultDisplayOid] = clone(resultDisplays[resultDisplayOid]);
        }
        const { analysisResultOrder } = updatedResultDisplays[resultDisplayOid];
        analysisResultOrder.splice(analysisResultOrder.indexOf(arOid), 1);
        if (!removedSources.analysisResults.includes(arOid)) {
            removedSources.analysisResults.push(arOid);
        }
    });
};

export default removeMissingAnalysisResults;
