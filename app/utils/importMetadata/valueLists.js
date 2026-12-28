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

import { ItemDef, ValueList } from 'core/defineStructure.js';
import getOid from 'utils/getOid.js';
import clone from 'utils/clone.js';

/**
 * The variable which a value level row "PARENT.NAME" belongs to.
 * @param {any} item
 * @param {Record<string, any>} allItemDefs
 * @param {string} itemGroupOid
 * @param {import('utils/importMetadata/changes.js').ImportError[]} errors
 * @returns {any} an empty object if there is none, which is reported
 */
export const getParentItemDef = (item, allItemDefs, itemGroupOid, errors) => {
    const parentName = item.variable.replace(/(\S+)\..*/, '$1');
    // Search for the name which has the required dataset in sources
    const parentItemDef = Object.values(allItemDefs).find(itemDef => (
        itemDef.name === parentName && itemDef.sources.itemGroups.includes(itemGroupOid)
    ));
    if (parentItemDef === undefined) {
        errors.push({
            id: 'additional',
            message: `VLM variable **${item.variable}** is referencing non-existent variable ${parentName}. It must exist in the dataset or be defined earlier in the import.`
        });
        return {};
    }
    return parentItemDef;
};

/**
 * Creates a value list and links the parent variable to it.
 * @param {any} parentItemDef
 * @param {{ mdv: any, newValueLists: Record<string, any> }} context newValueLists gets the new list
 * @param {{ newItemDefs: Record<string, any>, updatedItemDefs: Record<string, any> }} dataset
 * @returns {string} OID of the value list
 */
export const addValueList = (parentItemDef, { mdv, newValueLists }, { newItemDefs, updatedItemDefs }) => {
    const valueListOid = getOid('ValueList', Object.keys({ ...mdv.valueLists, ...newValueLists }));
    if (Object.keys({ ...newItemDefs, ...updatedItemDefs }).includes(parentItemDef.oid)) {
        parentItemDef.valueListOid = valueListOid;
    } else {
        // Add the parent itemDef to update, and specify a value list for it;
        updatedItemDefs[parentItemDef.oid] = { ...new ItemDef(/** @type {any} */ ({ ...clone(mdv.itemDefs[parentItemDef.oid]), valueListOid })) };
    }
    const valueList = new ValueList({ oid: valueListOid });
    /** @type {any} */ (valueList.sources).itemDefs = [parentItemDef.oid];
    newValueLists[valueListOid] = { ...valueList };
    return valueListOid;
};
