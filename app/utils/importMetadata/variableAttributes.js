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

import { toSimpleObject } from 'utils/importMetadata/common.js';
import { addComment, addMethod, addSource, updateComment, updateMethod } from 'utils/importMetadata/changes.js';
import updateOrigin from 'utils/importMetadata/origin.js';

const updateItemComment = (itemDef, item, mdv, changes, errors) => {
    if (item.comment !== undefined) {
        if (itemDef.commentOid === undefined) {
            itemDef.commentOid = addComment(changes, item.comment, 'itemDefs', itemDef.oid);
        } else {
            updateComment(changes, mdv, itemDef.commentOid, item.comment, { name: itemDef.name || '', errors });
        }
    } else if (item.hasOwnProperty('comment') && itemDef.commentOid !== undefined) {
        addSource(changes.removedSources.comments, itemDef.commentOid, 'itemDefs', itemDef.oid);
        itemDef.commentOid = undefined;
    }
};

const updateItemMethod = ({ item, itemRef, isVlm, itemGroupOid, valueListOid }, mdv, changes, errors) => {
    if (item.method !== undefined || item.methodName !== undefined) {
        if (itemRef.methodOid === undefined) {
            itemRef.methodOid = addMethod(changes, item, sources => {
                if (isVlm) {
                    sources.valueLists[valueListOid] = [itemRef.oid];
                } else {
                    sources.itemGroups[itemGroupOid] = [itemRef.oid];
                }
            });
        } else {
            updateMethod(changes, mdv, itemRef.methodOid, item, errors);
        }
    } else if (item.hasOwnProperty('method') && itemRef.methodOid !== undefined) {
        // Remove method
        const methodOid = itemRef.methodOid;
        const { methods } = changes.removedSources;
        methods[methodOid] = methods[methodOid] || {};
        methods[methodOid].itemGroups = methods[methodOid].itemGroups || {};
        const groups = methods[methodOid].itemGroups;
        groups[itemGroupOid] = groups[itemGroupOid] || [];
        groups[itemGroupOid].push(itemRef.oid);
        itemRef.methodOid = undefined;
    }
};

const updateItemCodeList = (itemDef, item, mdv, newCodeLists, changes, errors) => {
    if (item.codeList === undefined || (item.codeList === '' && itemDef.codeListOid === undefined)) {
        return;
    }
    const { removedSources, addedSources } = changes;
    if (item.codeList === '') {
        // Remove the codelist
        removedSources.codeLists[itemDef.codeListOid] = removedSources.codeLists[itemDef.codeListOid] || [];
        removedSources.codeLists[itemDef.codeListOid].push(itemDef.oid);
        itemDef.codeListOid = undefined;
        return;
    }
    const codeList = /** @type {any} */ (Object.values({ ...mdv.codeLists, ...newCodeLists })
        .find((/** @type {any} */ candidate) => candidate.name === item.codeList));
    if (codeList === undefined) {
        errors.push({
            id: 'inconsistentImport',
            message: `Codelist "**${item.codeList}**" was not found for ${item.dataset + item.variable}`,
        });
    } else if (itemDef.codeListOid !== codeList.oid) {
        // Remove source from the previous codelist
        if (itemDef.codeListOid !== undefined) {
            removedSources.codeLists[itemDef.codeListOid] = removedSources.codeLists[itemDef.codeListOid] || [];
            removedSources.codeLists[itemDef.codeListOid].push(itemDef.oid);
        }
        // Add source to the new codelist
        addedSources.codeLists[codeList.oid] = addedSources.codeLists[codeList.oid] || [];
        addedSources.codeLists[codeList.oid].push(itemDef.oid);
        itemDef.codeListOid = codeList.oid;
    }
};

/**
 * Applies the columns of a variable or value level row to its ItemDef and ItemRef.
 * @param {object} row
 * @param {any} row.item
 * @param {any} row.itemDef changed in place
 * @param {any} row.itemRef changed in place
 * @param {string} row.itemGroupOid
 * @param {string|undefined} row.valueListOid
 * @param {import('utils/importMetadata/variables.js').VariableContext} context
 * @param {import('utils/importMetadata/changes.js').ImportError[]} errors
 */
const updateItem = ({ item, itemDef, itemRef, itemGroupOid, valueListOid }, context, errors) => {
    const { mdv, changes, newCodeLists } = context;
    // If it is a VLM, update the name to use only the second part (first part is the parent variable)
    const isVlm = /\S+\.\S+/.test(item.variable);
    if (isVlm) {
        itemDef.name = item.variable.replace(/(\S+)\.(.*)/, '$2');
    }
    // SAS Field name
    if (item.fieldName === undefined) {
        itemDef.fieldName = itemDef.name.slice(0, 8);
    }
    // Label
    if (item.label !== undefined) {
        itemDef.setDescription(item.label);
        itemDef.descriptions = toSimpleObject(itemDef.descriptions);
    }
    updateOrigin(itemDef, item, context, errors);
    updateItemComment(itemDef, item, mdv, changes, errors);
    updateItemMethod({ item, itemRef, isVlm, itemGroupOid, valueListOid }, mdv, changes, errors);
    updateItemCodeList(itemDef, item, mdv, newCodeLists, changes, errors);
};

export default updateItem;
