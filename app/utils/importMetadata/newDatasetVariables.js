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
import parseWhereClause, { withNewDataset } from 'utils/importMetadata/whereClauses.js';
import { validateWhereClauseLine } from 'utils/parseWhereClause.js';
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
    const { mdv, ignoreBlanks, changes, itemDefOids } = context;
    const { newItemDefs, updatedItemDefs, newItemRefs, newVlmItemRefs } = records;
    const itemRefOids = context.allItemGroups[itemGroupOid].itemRefOrder.slice();

    const view = () => withNewDataset(mdv, context.allItemGroups[itemGroupOid], records);
    const resolves = (/** @type {string} */ text) => !text || validateWhereClauseLine(text, view(), itemGroupOid);
    // Where clauses on variables of later rows, applied at the end with their messages in the place of the row
    /** @type {{ text: string, itemRef: any, sourceOid: string, errorIndex: number }[]} */
    const later = [];
    const applyWhereClause = (/** @type {string} */ text, /** @type {any} */ itemRef, /** @type {string} */ sourceOid,
        /** @type {import('utils/importMetadata/changes.js').ImportError[]} */ messages
    ) => {
        itemRef.whereClauseOid = parseWhereClause({
            text, whereClauseOid: itemRef.whereClauseOid, itemGroupOid, sourceOid, sourceType: 'valueLists', mdv: view(), changes, errors: messages,
        });
    };

    rows.forEach(row => {
        const item = handleBlankAttributes(row, ignoreBlanks);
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
            const canApply = item.whereClause !== undefined && resolves(item.whereClause);
            if (canApply) {
                applyWhereClause(item.whereClause, itemRef, valueListOid, errors);
            }
            newVlmItemRefs[valueListOid] = newVlmItemRefs[valueListOid] || {};
            newVlmItemRefs[valueListOid][itemRef.oid] = { ...itemRef };
            if (!canApply && item.whereClause !== undefined) {
                later.push({ text: item.whereClause, itemRef: newVlmItemRefs[valueListOid][itemRef.oid], sourceOid: valueListOid, errorIndex: errors.length });
            }
            itemDef.sources.valueLists = [valueListOid];
        } else {
            itemDef.sources.itemGroups = [itemGroupOid];
            newItemRefs[itemRef.oid] = { ...itemRef };
        }
        newItemDefs[itemDefOid] = { ...itemDef };
    });

    let inserted = 0;
    later.forEach(({ text, itemRef, sourceOid, errorIndex }) => {
        /** @type {import('utils/importMetadata/changes.js').ImportError[]} */
        const messages = [];
        applyWhereClause(text, itemRef, sourceOid, messages);
        errors.splice(errorIndex + inserted, 0, ...messages);
        inserted += messages.length;
    });
};

export default convertNewDatasetVariables;
