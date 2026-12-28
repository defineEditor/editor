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
import { handleBlankAttributes } from 'utils/importMetadata/blanks.js';
import { addValueList, getParentItemDef } from 'utils/importMetadata/valueLists.js';
import validateItemDef from 'utils/importValidators/validateItemDef.js';
import validateItemRef from 'utils/importValidators/validateItemRef.js';
import updateItem from 'utils/importMetadata/variableAttributes.js';

/**
 * Variables of a dataset which this import creates: every row is a new variable or value level.
 * @param {any[]} rows
 * @param {string} itemGroupOid
 * @param {import('utils/importMetadata/variables.js').VariableContext} context
 * @param {import('utils/importMetadata/variables.js').DatasetRecords} records filled by this function
 * @param {import('utils/importMetadata/changes.js').ImportError[]} errors
 */
const convertNewDatasetVariables = (rows, itemGroupOid, context, records, errors) => {
    const { mdv, stdConstants, ignoreBlanks, itemDefOids } = context;
    const { newItemDefs, updatedItemDefs, newItemRefs, newVlmItemRefs } = records;
    const itemRefOids = context.allItemGroups[itemGroupOid].itemRefOrder.slice();

    rows.forEach(row => {
        const item = handleBlankAttributes(row, ignoreBlanks);
        errors.push(...validateItemDef(item, stdConstants, mdv.model));
        errors.push(...validateItemRef(item, stdConstants, mdv.model));
        const itemDefOid = getOid('ItemDef', itemDefOids);
        itemDefOids.push(itemDefOid);
        const itemDef = /** @type {any} */ (new ItemDef({ ...item, name: item.variable, oid: itemDefOid }));
        const itemRefOid = getOid('ItemRef', itemRefOids);
        itemRefOids.push(itemRefOid);
        const itemRef = /** @type {any} */ (new ItemRef({ ...item, itemOid: itemDefOid, oid: itemRefOid }));
        const isVlm = /\S+\.\S+/.test(item.variable);
        /** @type {any} */
        let parentItemDef;
        /** @type {any} */
        let valueListOid;
        if (isVlm) {
            parentItemDef = getParentItemDef(item, { ...mdv.itemDefs, ...newItemDefs, ...updatedItemDefs }, itemGroupOid, errors);
            valueListOid = parentItemDef.valueListOid
                ? parentItemDef.valueListOid
                : addValueList(parentItemDef, context, records);
        }

        updateItem({ item, itemDef, itemRef, itemGroupOid, valueListOid }, context, errors);

        if (isVlm) {
            itemDef.parentItemDefOid = parentItemDef.oid;
            newVlmItemRefs[valueListOid] = newVlmItemRefs[valueListOid] || {};
            newVlmItemRefs[valueListOid][itemRef.oid] = { ...itemRef };
            if (item.whereClause !== undefined) {
                context.whereClauses.push({
                    text: item.whereClause, itemRef: newVlmItemRefs[valueListOid][itemRef.oid], itemGroupOid, valueListOid, errorIndex: errors.length,
                });
            }
            itemDef.sources.valueLists = [valueListOid];
        } else {
            itemDef.sources.itemGroups = [itemGroupOid];
            newItemRefs[itemRef.oid] = { ...itemRef };
        }
        newItemDefs[itemDefOid] = { ...itemDef };
    });
};

export default convertNewDatasetVariables;
