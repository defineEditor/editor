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

import { ItemDef, ItemRef } from 'core/defineStructure.js';
import getOid from 'utils/getOid.js';
import clone from 'utils/clone.js';
import getOidByName from 'utils/getOidByName.js';
import validateItemDef from 'utils/importValidators/validateItemDef.js';
import validateItemRef from 'utils/importValidators/validateItemRef.js';
import { handleBlankAttributes } from 'utils/importMetadata/blanks.js';
import { isChanged } from 'utils/importMetadata/common.js';
import { addValueList, getParentItemDef } from 'utils/importMetadata/valueLists.js';
import parseWhereClause from 'utils/importMetadata/whereClauses.js';
import updateItem from 'utils/importMetadata/variableAttributes.js';

/**
 * Variables of a dataset which the Define already has: rows update them or add new ones.
 * @param {any[]} rows
 * @param {string} itemGroupOid
 * @param {import('utils/importMetadata/variables.js').VariableContext} context
 * @param {import('utils/importMetadata/variables.js').DatasetRecords} records filled by this function
 * @param {import('utils/importMetadata/changes.js').ImportError[]} errors
 */
const convertExistingDatasetVariables = (rows, itemGroupOid, context, records, errors) => {
    const { mdv, stdConstants, ignoreBlanks, changes, newValueLists, itemDefOids } = context;
    const { newItemDefs, updatedItemDefs, newItemRefs, newVlmItemRefs, updatedItemRefs, updatedVlmItemRefs } = records;
    const itemRefOids = context.allItemGroups[itemGroupOid].itemRefOrder.slice();

    rows.forEach(row => {
        const item = handleBlankAttributes(row, ignoreBlanks);
        errors.push(...validateItemDef(item, stdConstants, mdv.model));
        errors.push(...validateItemRef(item, stdConstants, mdv.model));
        const isVlm = /\S+\.\S+/.test(item.variable);
        // Check if variable exists
        /** @type {string|undefined} */
        let itemDefOid;
        /** @type {any} */
        let parentItemDef;
        /** @type {string|undefined} */
        let valueListOid;
        const allValueLists = Object.keys(newValueLists).length > 0 ? { ...mdv.valueLists, ...newValueLists } : mdv.valueLists;
        if (isVlm) {
            parentItemDef = getParentItemDef(item, { ...mdv.itemDefs, ...newItemDefs, ...updatedItemDefs }, itemGroupOid, errors);
            if (parentItemDef.valueListOid) {
                const vlmName = item.variable.replace(/(\S+)\.(.*)/, '$2');
                valueListOid = parentItemDef.valueListOid;
                itemDefOid = getOidByName({ ...mdv, valueLists: allValueLists }, 'ValueLists', vlmName, parentItemDef.valueListOid);
            }
        } else {
            itemDefOid = getOidByName(mdv, 'ItemRefs', item.variable, itemGroupOid);
        }
        /** @type {any} */
        let itemDef;
        /** @type {any} */
        let itemRef;
        let isNewItem = false;
        const applyWhereClause = () => {
            if (item.whereClause !== undefined) {
                itemRef.whereClauseOid = parseWhereClause({
                    text: item.whereClause,
                    whereClauseOid: itemRef.whereClauseOid,
                    itemGroupOid,
                    sourceOid: /** @type {string} */ (valueListOid),
                    sourceType: 'valueLists',
                    mdv,
                    changes,
                    errors,
                });
            }
        };
        if (itemDefOid !== undefined) {
            const itemRefs = isVlm ? allValueLists[/** @type {string} */ (valueListOid)].itemRefs : mdv.itemGroups[itemGroupOid].itemRefs;
            Object.values(itemRefs).forEach(existingItemRef => {
                if (existingItemRef.itemOid === itemDefOid) {
                    itemRef = new ItemRef({ ...clone(existingItemRef), ...item });
                    if (isVlm) {
                        applyWhereClause();
                    }
                }
            });
            itemDef = new ItemDef({ ...clone(mdv.itemDefs[itemDefOid]), ...item });
            // A value level row above may have linked a new value list to this variable
            if (!isVlm && updatedItemDefs[itemDefOid]?.valueListOid !== undefined) {
                itemDef.valueListOid = updatedItemDefs[itemDefOid].valueListOid;
            }
        } else {
            // New variable
            isNewItem = true;
            itemDefOid = getOid('ItemDef', itemDefOids);
            itemDefOids.push(itemDefOid);
            itemDef = new ItemDef({ ...item, name: item.variable, oid: itemDefOid });
            if (isVlm) {
                itemDef.parentItemDefOid = parentItemDef.oid;
                if (parentItemDef.valueListOid !== undefined) {
                    valueListOid = parentItemDef.valueListOid;
                    itemDef.sources.valueLists = [valueListOid];
                } else {
                    valueListOid = addValueList(parentItemDef, context, records);
                    itemDef.sources.valueLists = [valueListOid];
                }
                const listOid = /** @type {string} */ (valueListOid);
                newVlmItemRefs[listOid] = newVlmItemRefs[listOid] || {};
            } else {
                itemDef.sources.itemGroups = [itemGroupOid];
            }
            const itemRefOid = getOid('ItemRef', itemRefOids);
            itemRefOids.push(itemRefOid);
            itemRef = new ItemRef({ ...item, itemOid: itemDefOid, oid: itemRefOid });
            if (isVlm) {
                applyWhereClause();
            }
        }
        updateItem({ item, itemDef, itemRef, itemGroupOid, valueListOid }, context, errors);
        const listOid = /** @type {string} */ (valueListOid);
        const defOid = /** @type {string} */ (itemDefOid);
        // Write results
        if (isNewItem) {
            newItemDefs[defOid] = { ...itemDef };
            if (isVlm) {
                newVlmItemRefs[listOid][itemRef.oid] = { ...itemRef };
            } else {
                newItemRefs[itemRef.oid] = { ...itemRef };
            }
        } else {
            if (isChanged(mdv.itemDefs[defOid], { ...itemDef })) {
                updatedItemDefs[defOid] = { ...itemDef };
            }
            const updatedRef = { ...itemRef };
            if (isVlm) {
                if (isChanged(mdv.valueLists[listOid].itemRefs[updatedRef.oid], updatedRef)) {
                    updatedVlmItemRefs[listOid] = updatedVlmItemRefs[listOid] || {};
                    updatedVlmItemRefs[listOid][updatedRef.oid] = updatedRef;
                }
            } else if (isChanged(mdv.itemGroups[itemGroupOid].itemRefs[updatedRef.oid], updatedRef)) {
                updatedItemRefs[updatedRef.oid] = updatedRef;
            }
        }
    });
};

export default convertExistingDatasetVariables;
