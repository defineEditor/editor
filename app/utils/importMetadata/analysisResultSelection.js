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

import { AnalysisDataset } from 'core/armStructure.js';
import clone from 'utils/clone.js';
import getOidByName from 'utils/getOidByName.js';
import { addSource } from 'utils/importMetadata/changes.js';
import parseWhereClause, { withNewDataset } from 'utils/importMetadata/whereClauses.js';

/** @typedef {import('utils/importMetadata/changes.js').ImportError} ImportError */

/**
 * The comma separated list of datasets.
 * @param {any} analysisResult changed in place
 * @param {any} row
 * @param {Record<string, any>} allItemGroups
 * @param {ImportError[]} errors
 */
export const updateDatasets = (analysisResult, row, allItemGroups, errors) => {
    if (row.datasets === '') {
        analysisResult.analysisDatasets = {};
        analysisResult.analysisDatasetOrder = [];
        return;
    }
    if (row.datasets === undefined) {
        return;
    }
    const datasets = row.datasets.split(',').map((/** @type {string} */ item) => item.trim());
    const analysisDatasets = clone(analysisResult.analysisDatasets);
    const analysisDatasetOrder = analysisResult.analysisDatasetOrder.slice();
    /** @type {string[]} */
    const itemGroupOids = [];
    datasets.forEach((/** @type {string} */ dataset) => {
        Object.values(allItemGroups).forEach(itemGroup => {
            if (itemGroup.name.toUpperCase() === dataset.toUpperCase()) {
                itemGroupOids.push(itemGroup.oid);
            }
        });
    });
    if (datasets.length !== itemGroupOids.length) {
        errors.push({
            id: 'analysisResult',
            message: `Some of values in datasets **${row.datasets}** specified for analysis result **${row.description}** could not be found.`
        });
    } else {
        // Remove datasets, which are not listed
        Object.keys(analysisDatasets).forEach(oid => {
            if (!itemGroupOids.includes(oid)) {
                delete analysisDatasets[oid];
                analysisDatasetOrder.splice(analysisDatasetOrder.indexOf(oid), 1);
            }
        });
        itemGroupOids.forEach(itemGroupOid => {
            if (!analysisDatasetOrder.includes(itemGroupOid)) {
                analysisDatasetOrder.push(itemGroupOid);
                analysisDatasets[itemGroupOid] = new AnalysisDataset({ itemGroupOid });
            }
        });
    }
    analysisResult.analysisDatasets = analysisDatasets;
    analysisResult.analysisDatasetOrder = analysisDatasetOrder;
};

/**
 * Space separated variables, one comma separated group per dataset.
 * @param {any} analysisResult changed in place
 * @param {any} row
 * @param {Record<string, any>} itemDefs variables of the Define
 * @param {Record<string, any>} varResult variables of this import by dataset
 * @param {ImportError[]} errors
 */
export const updateVariables = (analysisResult, row, itemDefs, varResult, errors) => {
    if (row.variables === '') {
        analysisResult.analysisDatasetOrder.forEach((/** @type {string} */ oid) => {
            analysisResult.analysisDatasets[oid].analysisVariableOids = [];
        });
        return;
    }
    if (row.variables === undefined) {
        return;
    }
    const variables = row.variables.split(',');
    const analysisDatasets = clone(analysisResult.analysisDatasets);
    analysisResult.analysisDatasetOrder.forEach((/** @type {string} */ oid, /** @type {number} */ index) => {
        // There can be several datasets, but variables specified without comma -> means it will be used only for the first dataset
        if (variables[index] === undefined) {
            return;
        }
        if (variables[index].trim() === '') {
            analysisDatasets[oid].analysisVariableOids = [];
            return;
        }
        // Variables are expected to be space separated, remove repeating spaces
        const dsVariables = variables[index].trim().replace(/\s+/g, ' ').split(' ');
        const allItemDefs = varResult[oid] !== undefined
            ? { ...itemDefs, ...varResult[oid].newItemDefs, ...varResult[oid].updatedItemDefs }
            : { ...itemDefs };
        /** @type {Record<string, string>} */
        const dsNameOids = {};
        Object.values(allItemDefs)
            .filter(itemDef => itemDef.sources?.itemGroups?.includes(oid))
            .forEach(itemDef => {
                dsNameOids[itemDef.name.toUpperCase()] = itemDef.oid;
            });
        /** @type {string[]} */
        const analysisVariableOids = [];
        dsVariables.forEach((/** @type {string} */ varName) => {
            if (Object.keys(dsNameOids).includes(varName.toUpperCase())) {
                analysisVariableOids.push(dsNameOids[varName.toUpperCase()]);
            } else {
                errors.push({
                    id: 'analysisResult',
                    message: `Variable **${varName}** specified for analysis result **${row.description}** could not be found.`
                });
            }
        });
        analysisDatasets[oid].analysisVariableOids = analysisVariableOids;
    });
    analysisResult.analysisDatasets = analysisDatasets;
};

/**
 * The parameter in DATASET.VARIABLE form.
 * @param {any} analysisResult changed in place
 * @param {any} row
 * @param {any} mdv
 * @param {ImportError[]} errors
 */
export const updateParameter = (analysisResult, row, mdv, errors) => {
    if (row.parameter === '') {
        analysisResult.parameterOid = '';
        return;
    }
    if (row.parameter === undefined) {
        return;
    }
    const parameter = row.parameter.trim();
    if (!/^\w+\.\w+$/.test(parameter)) {
        errors.push({
            id: 'analysisResult',
            message: `Parameter **${parameter}** is not in format DS.VAR for analysis result **${row.description}**.`
        });
        return;
    }
    const dsName = parameter.replace(/^(\w+)\.\w+$/, '$1');
    const varName = parameter.replace(/^(\w+)\.(\w+)$/, '$2');
    const itemGroupOid = getOidByName(mdv, 'itemGroups', dsName);
    const itemOid = itemGroupOid === undefined ? undefined : getOidByName(mdv, 'ItemRefs', varName, itemGroupOid);
    if (itemOid === undefined) {
        errors.push({
            id: 'analysisResult',
            message: `Could not find parameter **${parameter}** for analysis result **${row.description}**.`
        });
    } else {
        analysisResult.parameterOid = itemOid;
    }
};

/**
 * Selection criteria, one line per dataset.
 * @param {any} analysisResult changed in place
 * @param {any} row
 * @param {{ mdv: any, changes: import('utils/importMetadata/changes.js').Changes, allItemGroups: Record<string, any>,
 *     varResult: Record<string, any> }} context
 * @param {ImportError[]} errors
 */
export const updateCriteria = (analysisResult, row, { mdv, changes, allItemGroups, varResult }, errors) => {
    if (row.criteria === '') {
        analysisResult.analysisDatasetOrder.forEach((/** @type {string} */ oid) => {
            const whereClauseOid = analysisResult.analysisDatasets[oid].whereClauseOid;
            if (whereClauseOid !== undefined) {
                analysisResult.analysisDatasets[oid].whereClauseOid = undefined;
                addSource(changes.removedSources.whereClauses, whereClauseOid, analysisResult.oid, oid);
            }
        });
        return;
    }
    if (row.criteria === undefined) {
        return;
    }
    const criteria = row.criteria.split('\n');
    const analysisDatasets = clone(analysisResult.analysisDatasets);
    analysisResult.analysisDatasetOrder.forEach((/** @type {string} */ oid, /** @type {number} */ index) => {
        // There can be several datasets, but criteria specified without comma -> means it will be used only for the first dataset
        if (criteria[index] !== undefined) {
            analysisDatasets[oid].whereClauseOid = parseWhereClause({
                text: criteria[index].trim(),
                whereClauseOid: analysisDatasets[oid].whereClauseOid,
                itemGroupOid: oid,
                sourceOid: analysisResult.oid,
                sourceType: 'analysisResults',
                // The variables of a dataset which this import creates are not in the Define yet
                mdv: mdv.itemGroups[oid] ? mdv : withNewDataset(mdv, allItemGroups[oid], varResult[oid]),
                changes,
                errors,
            });
        }
    });
    analysisResult.analysisDatasets = analysisDatasets;
};
