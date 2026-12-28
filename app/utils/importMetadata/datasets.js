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

import { Alias, ItemGroup, Leaf, TranslatedText } from 'core/defineStructure.js';
import getOid from 'utils/getOid.js';
import clone from 'utils/clone.js';
import validateItemGroupDef from 'utils/importValidators/validateItemGroupDef.js';
import { getDescription } from 'utils/defineStructureUtils.js';
import { handleBlankAttributes } from 'utils/importMetadata/blanks.js';
import { checkDuplicateKeys, isChanged, toSimpleObject } from 'utils/importMetadata/common.js';
import { addComment, addSource, updateComment } from 'utils/importMetadata/changes.js';

const domainDescription = (/** @type {string} */ name) => ({ ...new Alias({ context: 'DomainDescription', name }) });

const newLeaf = (/** @type {any} */ ds) => {
    const id = getOid('Leaf', [], ds.dataset);
    return { ...new Leaf({ id, href: ds.fileName, title: ds.fileTitle }) };
};

const updateLeaf = (/** @type {any} */ itemGroup, /** @type {any} */ ds) => {
    if (ds.fileName === undefined && ds.fileTitle === undefined) {
        return;
    }
    if (itemGroup.leaf === undefined) {
        itemGroup.leaf = newLeaf(ds);
        itemGroup.archiveLocationId = itemGroup.leaf.id;
        return;
    }
    const updates = {
        ...(ds.fileName !== undefined && { href: ds.fileName }),
        ...(ds.fileTitle !== undefined && { title: ds.fileTitle }),
    };
    itemGroup.leaf = { ...new Leaf({ ...itemGroup.leaf, ...updates }) };
};

/**
 * @param {any} itemGroup present dataset
 * @param {any} ds row
 * @param {any} mdv
 * @param {import('utils/importMetadata/changes.js').Changes} changes
 * @param {import('utils/importMetadata/changes.js').ImportError[]} errors
 * @returns {any} the dataset with the row applied
 */
const updateDataset = (itemGroup, ds, mdv, changes, errors) => {
    const newItemGroup = /** @type {any} */ (new ItemGroup({ ...clone(itemGroup), ...ds }));
    if (ds.datasetName === undefined) {
        newItemGroup.datasetName = itemGroup.name.slice(0, 8);
    }
    if (ds.label !== undefined && ds.label !== getDescription(itemGroup)) {
        newItemGroup.setDescription(ds.label);
        newItemGroup.descriptions = toSimpleObject(newItemGroup.descriptions);
    }
    if (ds.datasetClass && ds.datasetClass.name !== itemGroup.datasetClass.name) {
        newItemGroup.datasetClass.name = ds.datasetClass.name;
    }
    if (ds.domainDescription) {
        newItemGroup.alias = domainDescription(ds.domainDescription);
    } else if (ds.domainDescription === '' && newItemGroup.alias !== undefined) {
        newItemGroup.alias = undefined;
    }
    updateLeaf(newItemGroup, ds);
    // Comment
    if (ds.comment !== undefined) {
        if (newItemGroup.commentOid === undefined) {
            newItemGroup.commentOid = addComment(changes, ds.comment, 'itemGroups', newItemGroup.oid);
        } else {
            updateComment(changes, mdv, newItemGroup.commentOid, ds.comment, { name: newItemGroup.name || '', errors });
        }
    } else if (ds.hasOwnProperty('comment') && itemGroup.commentOid !== undefined) {
        newItemGroup.commentOid = undefined;
        addSource(changes.removedSources.comments, itemGroup.commentOid, 'itemGroups', newItemGroup.oid);
    }
    return { ...newItemGroup };
};

const createDataset = (/** @type {any} */ ds, /** @type {string} */ oid, /** @type {string} */ model,
    /** @type {import('utils/importMetadata/changes.js').Changes} */ changes
) => {
    const attrs = { ...ds };
    if (!ds.purpose) {
        attrs.purpose = model === 'ADaM' ? 'Analysis' : 'Tabulation';
    }
    if (ds.datasetName === undefined) {
        attrs.datasetName = ds.dataset;
    }
    if (ds.fileName !== undefined || ds.fileTitle !== undefined) {
        attrs.leaf = newLeaf(ds);
        attrs.archiveLocationId = attrs.leaf.id;
    }
    if (ds.domainDescription) {
        attrs.alias = domainDescription(ds.domainDescription);
    } else if (ds.domainDescription === '') {
        attrs.alias = undefined;
    }
    const newItemGroup = /** @type {any} */ (new ItemGroup({ ...attrs, oid, name: ds.dataset }));
    if (ds.label !== undefined) {
        newItemGroup.addDescription({ ...new TranslatedText({ value: ds.label }) });
    }
    if (ds.comment !== undefined) {
        newItemGroup.commentOid = addComment(changes, ds.comment, 'itemGroups', newItemGroup.oid);
    }
    return { ...newItemGroup };
};

/**
 * @param {any[]} dsData
 * @param {{ mdv: any, stdConstants: any, ignoreBlanks?: boolean, changes: import('utils/importMetadata/changes.js').Changes }} input
 */
const convertDatasets = (dsData, { mdv, stdConstants, ignoreBlanks, changes }) => {
    /** @type {import('utils/importMetadata/changes.js').ImportError[]} */
    const errors = [];
    if (!dsData || dsData.length === 0) {
        return { dsResult: /** @type {{ newItemGroups?: Record<string, any>, updatedItemGroups?: Record<string, any> }} */ ({}), errors };
    }
    /** @type {Record<string, any>} */
    const newItemGroups = {};
    /** @type {Record<string, any>} */
    const updatedItemGroups = {};
    const currentGroupOids = Object.keys(mdv.itemGroups);
    if (checkDuplicateKeys(dsData, ['dataset'])) {
        errors.push({
            id: 'duplicateKeys',
            message: 'There are duplicate keys for dataset metadata. Attribute **dataset** values must be unique.'
        });
    }
    dsData.forEach(row => {
        const ds = handleBlankAttributes(row, ignoreBlanks);
        errors.push(...validateItemGroupDef(ds, stdConstants, mdv.model));
        const itemGroup = /** @type {any} */ (Object.values(mdv.itemGroups)
            .find((/** @type {any} */ group) => ds.dataset === group.name));
        if (itemGroup !== undefined) {
            const newItemGroup = updateDataset(itemGroup, ds, mdv, changes, errors);
            if (isChanged(itemGroup, newItemGroup, false)) {
                updatedItemGroups[itemGroup.oid] = newItemGroup;
            }
        } else {
            const itemGroupOid = getOid('ItemGroup', currentGroupOids);
            currentGroupOids.push(itemGroupOid);
            newItemGroups[itemGroupOid] = createDataset(ds, itemGroupOid, mdv.model, changes);
        }
    });
    return { dsResult: { newItemGroups, updatedItemGroups }, errors };
};

export default convertDatasets;
