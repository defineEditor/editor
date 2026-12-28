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

import { checkDuplicateKeys } from 'utils/importMetadata/common.js';
import { applyWhereClauses, withImported } from 'utils/importMetadata/whereClauses.js';
import convertExistingDatasetVariables from 'utils/importMetadata/existingDatasetVariables.js';
import convertNewDatasetVariables from 'utils/importMetadata/newDatasetVariables.js';

/**
 * @typedef {object} VariableContext
 * @property {any} mdv
 * @property {any} stdConstants
 * @property {boolean} [ignoreBlanks]
 * @property {import('utils/importMetadata/changes.js').Changes} changes
 * @property {Record<string, any>} [newCodeLists] codelists created by this import
 * @property {Record<string, any>} allItemGroups including the datasets created by this import
 * @property {Record<string, any>} newValueLists filled during the conversion
 * @property {string[]} itemDefOids OIDs in use
 * @property {import('utils/importMetadata/whereClauses.js').ValueLevelWhereClause[]} whereClauses filled during the conversion
 */

/**
 * @typedef {Record<'newItemDefs'|'updatedItemDefs'|'newItemRefs'|'updatedItemRefs'|'newVlmItemRefs'|'updatedVlmItemRefs', Record<string, any>>} DatasetRecords
 */

const findItemGroups = (/** @type {any[]} */ varData, /** @type {Record<string, any>} */ allItemGroups) => {
    /** @type {Record<string, string>} */
    const itemGroupOids = {};
    varData.forEach(item => {
        if (!Object.keys(itemGroupOids).includes(item.dataset)) {
            const itemGroup = Object.values(allItemGroups).find(group => group.name === item.dataset);
            if (itemGroup === undefined) {
                throw new Error(`Dataset ${item.dataset} is not defined.`);
            }
            itemGroupOids[item.dataset] = itemGroup.oid;
        }
    });
    return itemGroupOids;
};

/**
 * Variables and value levels, by dataset.
 * @param {any[]} varData
 * @param {{ mdv: any, stdConstants: any, ignoreBlanks?: boolean, changes: import('utils/importMetadata/changes.js').Changes,
 *     newItemGroups?: Record<string, any>, newCodeLists?: Record<string, any> }} input
 */
const convertVariables = (varData, { mdv, stdConstants, ignoreBlanks, changes, newItemGroups, newCodeLists }) => {
    /** @type {Record<string, DatasetRecords>} */
    const varResult = {};
    /** @type {Record<string, any>} */
    const newValueLists = {};
    /** @type {import('utils/importMetadata/changes.js').ImportError[]} */
    const errors = [];
    if (!varData || varData.length === 0) {
        return { varResult, newValueLists, errors };
    }
    const allItemGroups = { ...mdv.itemGroups, ...newItemGroups };
    if (checkDuplicateKeys(varData, ['dataset', 'variable'])) {
        errors.push({
            id: 'duplicateKeys',
            message: 'There are duplicate keys for variable metadata. Attribute **dataset** and **variable** values must be unique.'
        });
    }
    const itemGroupOids = findItemGroups(varData, allItemGroups);
    /** @type {VariableContext} */
    const context = {
        mdv, stdConstants, ignoreBlanks, changes, newCodeLists, allItemGroups, newValueLists, itemDefOids: Object.keys(mdv.itemDefs), whereClauses: [],
    };

    /** @type {Record<string, DatasetRecords>} */
    const allRecords = {};
    Object.keys(itemGroupOids).forEach(dsName => {
        const itemGroupOid = itemGroupOids[dsName];
        const rows = varData.filter(item => dsName === item.dataset);
        /** @type {DatasetRecords} */
        const records = {
            newItemDefs: {}, updatedItemDefs: {}, newItemRefs: {}, updatedItemRefs: {}, newVlmItemRefs: {}, updatedVlmItemRefs: {},
        };
        const convert = Object.keys(mdv.itemGroups).includes(itemGroupOid) ? convertExistingDatasetVariables : convertNewDatasetVariables;
        convert(rows, itemGroupOid, context, records, errors);
        allRecords[itemGroupOid] = records;
    });
    applyWhereClauses(context.whereClauses, { mdv: withImported(mdv, allItemGroups, allRecords), changes }, errors);
    Object.entries(allRecords).forEach(([itemGroupOid, records]) => {
        if (Object.values(records).some(record => Object.keys(record).length > 0)) {
            varResult[itemGroupOid] = records;
        }
    });
    return { varResult, newValueLists, errors };
};

export default convertVariables;
