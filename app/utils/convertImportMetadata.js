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

import store from 'store/index.js';
import clone from 'utils/clone.js';
import checkRows from 'utils/importMetadata/rows.js';
import normaliseMetadata from 'utils/importMetadata/normalise.js';
import { createChanges } from 'utils/importMetadata/changes.js';
import convertDatasets from 'utils/importMetadata/datasets.js';
import convertCodeLists from 'utils/importMetadata/codeLists.js';
import convertCodedValues from 'utils/importMetadata/codedValues.js';
import convertVariables from 'utils/importMetadata/variables.js';
import convertResultDisplays from 'utils/importMetadata/resultDisplays.js';
import convertAnalysisResults from 'utils/importMetadata/analysisResults.js';

export { handleBlankAttributes, removeBlankAttributes } from 'utils/importMetadata/blanks.js';

/**
 * Converts imported rows into the changes of the current Define.
 * @param {any} metadata rows of datasets, variables, codelists, coded values, result displays and analysis results
 */
const convertImportMetadata = (metadata) => {
    const data = clone(metadata);
    const rowErrors = checkRows(data);
    if (rowErrors.length > 0) {
        throw new Error(rowErrors.map(error => error.message).join(' \n\n'));
    }
    normaliseMetadata(data);
    // Get Define and Standard data
    const currentState = /** @type {any} */ (store.getState()).present;
    const mdv = currentState.odm.study.metaDataVersion;
    const { removeMissingCodedValues, removeMissingAnalysisResults, ignoreBlanks } = currentState.ui.main.metadataImportOptions;
    const { stdConstants, stdCodeLists } = currentState;
    if (mdv === false) {
        return;
    }
    // The order matters: later parts refer to what the earlier ones create
    const changes = createChanges(mdv);
    const datasets = convertDatasets(data.dsData, { mdv, stdConstants, ignoreBlanks, changes });
    const { newItemGroups } = datasets.dsResult;
    const codeLists = convertCodeLists(data.codeListData, { mdv, ignoreBlanks });
    const codedValues = convertCodedValues(data.codedValueData, {
        mdv, stdCodeLists, ignoreBlanks, removeMissingCodedValues, codeListResult: codeLists.codeListResult,
    });
    const { codeListResult } = codedValues;
    const variables = convertVariables(data.varData, {
        mdv, stdConstants, ignoreBlanks, changes, newItemGroups, newCodeLists: codeListResult.newCodeLists,
    });
    const resultDisplays = convertResultDisplays(data.resultDisplayData, { mdv, ignoreBlanks });
    const analysisResults = convertAnalysisResults(data.analysisResultData, {
        mdv,
        ignoreBlanks,
        removeMissing: removeMissingAnalysisResults,
        changes,
        newItemGroups,
        varResult: variables.varResult,
        resultDisplayResult: resultDisplays.resultDisplayResult,
    });

    const errors = [datasets, codeLists, codedValues, variables, resultDisplays, analysisResults].flatMap(part => part.errors);
    if (errors.length > 0) {
        throw new Error(errors.map(error => error.message).join(' \n\n'));
    }
    const { commentResult, methodResult, removedSources, addedSources, newWhereClauses, updatedWhereClauses } = changes;
    return {
        dsResult: datasets.dsResult,
        varResult: variables.varResult,
        codeListResult,
        commentResult,
        methodResult,
        newValueLists: variables.newValueLists,
        removedSources,
        addedSources,
        newWhereClauses,
        updatedWhereClauses,
        resultDisplayResult: resultDisplays.resultDisplayResult,
        analysisResultResult: analysisResults.analysisResultResult,
    };
};

export default convertImportMetadata;
