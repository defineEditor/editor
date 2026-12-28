/***********************************************************************************
* This file is part of Visual Define-XML Editor. A program which allows to review  *
* and edit XML files created using the CDISC Define-XML standard.                  *
* Copyright (C) 2018 Dmitry Kolosov                                                *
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

import {
    UPD_ITEMDEF,
    UPD_ITEMCLDF,
    UPD_ITEMSBULK,
    UPD_ITEMDESCRIPTION,
    UPD_NAMELABELWHERECLAUSE,
    ADD_VAR,
    ADD_VARS,
    DEL_VARS,
    DEL_CODELISTS,
    DEL_ITEMGROUPS,
    ADD_VALUELIST,
    ADD_VALUELISTFROMCODELIST,
    INSERT_VAR,
    INSERT_VALLVL,
    UPD_LOADACTUALDATA,
    ADD_ITEMGROUPS,
    UPD_LEAFS,
    ADD_REVIEWCOMMENT,
    DEL_REVIEWCOMMENT,
    ADD_IMPORTMETADATA,
    DEL_DUPLICATECOMMENTS,
} from 'constants/action-types';
import deepEqual from 'utils/equal.js';
import { ItemDef, TranslatedText, Origin } from 'core/defineStructure.js';
import { changedText, replaceInDescriptions } from 'utils/defineStructureUtils.js';
import createReplacement from 'utils/createReplacement.js';
import { deleteDuplicateComments } from 'utils/deleteDuplicateUtils.js';

/** @import * as T from '../core/defineTypes' */
/** @import { Reducer, Update } from '../reducers/reducerTypes' */
/** @typedef {T.ByOid<T.ItemDef>} State */

/** @type {Update<State>} */
const updateItemDef = (state, action) => {
    let newItemDef;
    if (action.updateObj.hasOwnProperty('name') && !action.updateObj.hasOwnProperty('fieldName')) {
        // Set fieldName to name
        newItemDef = { ...new ItemDef({ ...state[action.oid], ...action.updateObj, fieldName: action.updateObj.name }) };
    } else {
        newItemDef = { ...new ItemDef({ ...state[action.oid], ...action.updateObj }) };
    }
    return { ...state, [action.oid]: newItemDef };
};

/** @type {Update<State>} */
const updateItemCodeListDisplayFormat = (state, action) => {
    // If the codeList was removed and lengthAsCodeList is true, set it to false
    let lengthAsCodeList;
    if (action.updateObj.codeListOid === undefined && state[action.oid].lengthAsCodeList === true) {
        lengthAsCodeList = false;
    } else {
        lengthAsCodeList = state[action.oid].lengthAsCodeList;
    }
    let newItemDef = { ...new ItemDef({
        ...state[action.oid],
        codeListOid: action.updateObj.codeListOid,
        displayFormat: action.updateObj.displayFormat,
        lengthAsCodeList
    }) };
    return { ...state, [action.oid]: newItemDef };
};

/** @type {Update<State>} */
const updateItemDescription = (state, action) => {
    // Check if origin or comment has changed;
    let newState = { ...state };
    let changedFlag = false;
    let updatedProps = {};
    // Comment
    let previousCommentOid;
    if (action.prevObj.comment !== undefined) {
        previousCommentOid = action.prevObj.comment.oid;
    }
    let newCommentOid;
    if (action.updateObj.comment !== undefined) {
        newCommentOid = action.updateObj.comment.oid;
    }
    if (previousCommentOid !== newCommentOid) {
        updatedProps = { ...updatedProps, commentOid: newCommentOid };
        changedFlag = true;
    }
    // Origin
    if (!deepEqual(action.updateObj.origins, action.prevObj.origins)) {
        updatedProps = { ...updatedProps, origins: action.updateObj.origins };
        changedFlag = true;
    }
    // Programming note
    if (action.updateObj.note !== action.prevObj.note) {
        updatedProps = { ...updatedProps, note: action.updateObj.note };
        changedFlag = true;
    }

    if (changedFlag) {
        return { ...state, [action.source.oid]: { ...new ItemDef({ ...newState[action.source.oid], ...updatedProps }) } };
    } else {
        return state;
    }
};

/** @type {Update<State>} */
const updateNameLabel = (state, action) => {
    let newItemDef;
    if (action.updateObj.hasOwnProperty('name') && !action.updateObj.hasOwnProperty('fieldName')) {
        // Set fieldName to name
        newItemDef = { ...new ItemDef({ ...state[action.source.itemDefOid], ...action.updateObj, fieldName: action.updateObj.name }) };
    } else {
        newItemDef = { ...new ItemDef({ ...state[action.source.itemDefOid], ...action.updateObj }) };
    }
    return { ...state, [action.source.itemDefOid]: newItemDef };
};

/** @type {Update<State>} */
const addVariable = (state, action) => {
    return { ...state, [action.itemDef.oid]: action.itemDef };
};

/** @type {Update<State>} */
const addVariables = (state, action) => {
    return { ...state, ...action.updateObj.itemDefs };
};

/** @type {Update<State>} */
const deleteVariables = (state, action) => {
    // action.deleteObj.itemDefOids: [itemDefOid1, itemDefOid2, ...]
    // action.deleteObj.vlmItemDefOids: { valueListOid1: [itemDefOid1, itemDefOid2, ...], valueListOid2: [itemDefOid3, ...]
    let newState = Object.assign({}, state);
    // First go through itemDefs which are coming from the variable level;
    action.deleteObj.itemDefOids.forEach(itemDefOid => {
        // If it is referened only in 1 dataset, remove it
        let sourceNum = [].concat.apply([], Object.keys(state[itemDefOid].sources).map(type => (state[itemDefOid].sources[type]))).length;
        if (sourceNum === 1 &&
            state[itemDefOid].sources.itemGroups[0] === action.source.itemGroupOid) {
            delete newState[itemDefOid];
        } else if (state[itemDefOid].sources.itemGroups.includes(action.source.itemGroupOid)) {
            // Delete the dataset from the sources
            // TODO: Currently review comments are always removed, as in case a variable is removed, review comment is removed as well
            // TODO: Implement better review comment handling in the future
            let newSourcesForType = state[itemDefOid].sources.itemGroups.slice();
            newSourcesForType.splice(newSourcesForType.indexOf(action.source.itemGroupOid), 1);
            newState = {
                ...newState,
                [itemDefOid]: {
                    ...new ItemDef({
                        ...state[itemDefOid],
                        reviewCommentOids: [],
                        sources: { ...state[itemDefOid].sources, itemGroups: newSourcesForType }
                    })
                }
            };
        }
    });
    // Remove value levels
    Object.keys(action.deleteObj.vlmItemDefOids).forEach(valueListOid => {
        action.deleteObj.vlmItemDefOids[valueListOid].forEach(itemDefOid => {
            // It is possible that valueList was shared between different ItemDefs and already removed in this action
            if (newState.hasOwnProperty(itemDefOid)) {
                // If it is referened only in 1 dataset, remove it
                let sourceNum = [].concat.apply([], Object.keys(state[itemDefOid].sources).map(type => (state[itemDefOid].sources[type]))).length;
                if (sourceNum === 1 &&
                    state[itemDefOid].sources.valueLists[0] === valueListOid) {
                    delete newState[itemDefOid];
                } else if (state[itemDefOid].sources.valueLists.includes(valueListOid)) {
                    // Delete the dataset from the sources
                    // TODO: Currently review comments are always removed, as in case a variable is removed, review comment is removed as well
                    // TODO: Implement better review comment handling in the future
                    let newSourcesForType = state[itemDefOid].sources.valueLists.slice();
                    newSourcesForType.splice(newSourcesForType.indexOf(valueListOid), 1);
                    newState = {
                        ...newState,
                        [itemDefOid]: { ...new ItemDef({ ...state[itemDefOid],
                            reviewCommentOids: [],
                            sources: { ...state[itemDefOid].sources, valueLists: newSourcesForType }
                        }) }
                    };
                }
            }
        });
    });
    // When only value level is removed, delete reference to it
    Object.keys(action.deleteObj.valueListOids).forEach(itemDefOid => {
        if (newState.hasOwnProperty(itemDefOid)) {
            newState = {
                ...newState,
                [itemDefOid]: { ...new ItemDef({ ...newState[itemDefOid], valueListOid: undefined }) }
            };
        }
    });
    return newState;
};

/** @type {Update<State>} */
const deleteItemGroups = (state, action) => {
    // action.deleteObj.itemGroupData contains:
    // {[itemGroupOid] : itemDefOids: { [itemOid1, itemOid2, ...]}}
    // {[itemGroupOid] : vlmItemDefOids: { [itemOid1, itemOid2, ...]}}
    // {[itemGroupOid] : valueListOids: { [vlOid1, vlOid2, ...]}}
    let newState = { ...state };
    Object.keys(action.deleteObj.itemGroupData).forEach(itemGroupOid => {
        let subAction = { deleteObj: {}, source: { itemGroupOid } };
        subAction.deleteObj.itemDefOids = action.deleteObj.itemGroupData[itemGroupOid].itemDefOids;
        subAction.deleteObj.vlmItemDefOids = action.deleteObj.itemGroupData[itemGroupOid].vlmItemDefOids;
        subAction.deleteObj.valueListOids = action.deleteObj.itemGroupData[itemGroupOid].valueListOids;
        newState = deleteVariables(newState, subAction);
    });
    return newState;
};

/** @type {Update<State>} */
const deleteCodeLists = (state, action) => {
    // action.deleteObj - array of itemOids for which codelists should be removed
    let newState = { ...state };
    action.deleteObj.itemDefOids.forEach(itemDefOid => {
        let newItemDef = { ...new ItemDef({ ...state[itemDefOid], codeListOid: undefined }) };
        newState = { ...newState, [itemDefOid]: newItemDef };
    });

    return newState;
};

/** @type {Update<State>} */
const handleAddValueList = (state, action) => {
    // Create a new itemDef for the valueList
    let newItemDef = { ...new ItemDef({
        oid: action.itemDefOid,
        sources: { itemGroups: [], valueLists: [action.valueListOid] },
        parentItemDefOid: action.source.oid,
    }) };
    // Update existing itemDef to reference VLM
    let parentItemDef = { ...new ItemDef({
        ...state[action.source.oid],
        valueListOid: action.valueListOid,
    }) };
    return { ...state, [action.itemDefOid]: newItemDef, [action.source.oid]: parentItemDef };
};

/** @type {Update<State>} */
const handleAddValueListFromCodeList = (state, action) => {
    // create the first itemDef
    let firstVl = handleAddValueList(state, {
        source: {
            oid: action.updateObj.sourceOid,
        },
        valueListOid: action.updateObj.valueListOid,
        itemDefOid: action.updateObj.itemDefOids[0],
        whereClauseOid: action.updateObj.whereClauseOids[0],
    });

    // add subsequent itemDefs
    let subsequentVls = action.updateObj.itemDefOids.slice(1).reduce((object, value, key) => {
        return insertValueLevel(object, {
            type: INSERT_VALLVL,
            source: {
                oid: action.updateObj.sourceOid,
            },
            valueListOid: action.updateObj.valueListOid,
            parentItemDefOid: action.updateObj.sourceOid,
            itemDefOid: action.updateObj.itemDefOids.slice(1)[key],
            whereClauseOid: action.updateObj.whereClauseOids.slice(1)[key],
        });
    }, firstVl);

    // add names, labels, and additional attributes to all itemDefs
    let namedAndLabelledVls = action.updateObj.itemDefOids.reduce((object, value, key) => {
        return updateItemDef(object, {
            type: UPD_ITEMDEF,
            oid: value,
            updateObj: {
                name: action.updateObj.names[key],
                descriptions: action.updateObj.labels ? [{ ...new TranslatedText({
                    lang: action.updateObj.lang,
                    value: action.updateObj.labels[key],
                }) }] : undefined,
                ...action.updateObj.itemDefAttrs,
            },
        });
    }, subsequentVls);

    return namedAndLabelledVls;
};

/** @type {Update<State>} */
const insertVariable = (state, action) => {
    // Create a new itemDef
    let newItemDef = { ...new ItemDef({
        oid: action.itemDefOid,
        sources: { itemGroups: [action.itemGroupOid], valueLists: [] },
    }) };
    return { ...state, [action.itemDefOid]: newItemDef };
};

/** @type {Update<State>} */
const insertValueLevel = (state, action) => {
    // Create a new itemDef
    let newItemDef = { ...new ItemDef({
        oid: action.itemDefOid,
        sources: { itemGroups: [], valueLists: [action.valueListOid] },
        parentItemDefOid: action.parentItemDefOid,
    }) };
    return { ...state, [action.itemDefOid]: newItemDef };
};

/** @type {Update<State>} */
const handleActualData = (state, action) => {
    let updateType = action.updateObj.updateType;
    // Make the parsed data plain
    let data = {};
    Object.keys(action.updateObj.actualData.parsedData).forEach(itemGroupOid => {
        Object.keys(action.updateObj.actualData.parsedData[itemGroupOid]).forEach(itemOid => {
            data[itemOid] = action.updateObj.actualData.parsedData[itemGroupOid][itemOid];
        });
    });

    let newState = { ...state };
    let updatedItemDefOids = Object.keys(data);
    Object.keys(state).forEach(itemDefOid => {
        if (updatedItemDefOids.includes(itemDefOid) &&
            (updateType === 'all' || (state[itemDefOid].lengthAsData === true && updateType === 'actualData')) &&
            ['text', 'float', 'integer'].includes(state[itemDefOid].dataType || '') &&
            data[itemDefOid].length > 0
        ) {
            newState = { ...newState, [itemDefOid]: { ...new ItemDef({ ...state[itemDefOid], length: data[itemDefOid].length }) } };
        }
    });
    return newState;
};

/** @type {Update<State>} */
const updateItemsBulk = (state, action) => {
    // Check if the Bulk update is performed for one of the ItemDef attributes
    let field = action.updateObj.fields[0];
    // Get all itemDefs for update.
    let itemDefOids = action.updateObj.selectedItems.map(item => (item.itemDefOid));
    if (['name', 'label', 'dataType', 'codeListOid', 'origins', 'length', 'displayFormat'].includes(field.attr)) {
        let newState = { ...state };
        const { target, value } = field.updateValue;
        const replace = createReplacement(field.updateType === 'replace' ? field.updateValue : { source: '' });
        itemDefOids.forEach(itemDefOid => {
            let updatedItemDefs = {};
            if (field.updateType === 'set') {
                if (['name', 'dataType', 'codeListOid', 'length', 'displayFormat', 'origins'].includes(field.attr)) {
                    // For those attributes it is a simple set
                    updatedItemDefs[itemDefOid] = { ...new ItemDef({ ...state[itemDefOid], [field.attr]: value }) };
                } else if (field.attr === 'label') {
                    let descriptions = [changedText(state[itemDefOid].descriptions[0], value, action.updateObj.lang)];
                    updatedItemDefs[itemDefOid] = { ...new ItemDef({ ...state[itemDefOid], descriptions }) };
                }
            } else if (field.updateType === 'replace') {
                const itemDef = state[itemDefOid];
                /** @type {Partial<T.ItemDef>} */
                const changes = {};
                if (['name', 'dataType', 'length', 'displayFormat', 'codeListOid'].includes(field.attr)) {
                    // The length can be a number
                    const newValue = replace(String(itemDef[field.attr] ?? ''));
                    if (newValue !== undefined) {
                        // The target of a codelist is undefined when it is removed
                        changes[field.attr] = field.attr === 'codeListOid' && target === undefined ? undefined : newValue;
                    }
                } else if (field.attr === 'label') {
                    const descriptions = replaceInDescriptions(itemDef.descriptions, replace);
                    if (descriptions !== undefined) {
                        changes.descriptions = descriptions;
                    }
                } else if (field.attr === 'origins') {
                    // When replace is performed for origins, only types are replaced
                    const types = itemDef.origins.map(({ type }) => replace(type || ''));
                    if (types.some(type => type !== undefined)) {
                        changes.origins = itemDef.origins.map((origin, index) => (
                            types[index] === undefined ? origin : { ...new Origin({ ...origin, type: types[index] }) }
                        ));
                    }
                }
                if (Object.keys(changes).length > 0) {
                    updatedItemDefs[itemDefOid] = { ...new ItemDef({ ...itemDef, ...changes }) };
                }
            }
            // If name is changed, update fieldName
            if (field.attr === 'name') {
                Object.keys(updatedItemDefs).forEach(oid => {
                    if (updatedItemDefs[oid].name !== updatedItemDefs[oid].fieldName) {
                        updatedItemDefs[oid] = { ...new ItemDef({ ...updatedItemDefs[oid], fieldName: updatedItemDefs[oid].name }) };
                    }
                });
            }
            newState = { ...newState, ...updatedItemDefs };
        });
        return newState;
    } else if (field.attr === 'comment' && field.updateType === 'set') {
        let newState = { ...state };
        let updatedItemDefs = {};
        itemDefOids.forEach(itemDefOid => {
            // Check if comment OID has changed
            if (field.updateValue.value !== undefined && state[itemDefOid].commentOid !== field.updateValue.value.oid) {
                updatedItemDefs[itemDefOid] = { ...new ItemDef({ ...state[itemDefOid], commentOid: field.updateValue.value.oid }) };
            }
            // Check if comment was removed
            if (field.updateValue.value === undefined && state[itemDefOid].commentOid !== undefined) {
                updatedItemDefs[itemDefOid] = { ...new ItemDef({ ...state[itemDefOid], commentOid: undefined }) };
            }
            newState = { ...newState, ...updatedItemDefs };
        });
        return newState;
    } else {
        return state;
    }
};

/** @type {Update<State>} */
const handleAddItemGroups = (state, action) => {
    let allItemDefs = {};
    const { itemGroups } = action.updateObj;
    Object.values(itemGroups).forEach(itemGroupData => {
        allItemDefs = { ...allItemDefs, ...itemGroupData.itemDefs };
    });
    return { ...state, ...allItemDefs };
};

/** @type {Update<State>} */
const handleUpdatedLeafs = (state, action) => {
    // action.updateObj.removedLeafIds - list of removed leaf OIDs
    if (Object.keys(action.updateObj.removedLeafIds).length > 0) {
        let removedLeafIds = action.updateObj.removedLeafIds;
        // Find all items using removed documents
        let changedItems = {};
        Object.keys(state).forEach(itemOid => {
            let origins = state[itemOid].origins;
            let newOrigins = origins.slice();
            let itemChanged = false;
            origins.forEach((origin, index) => {
                if (origin.documents.length > 0) {
                    let newDocuments = origin.documents.filter(doc => (!removedLeafIds.includes(doc.leafId)));
                    if (newDocuments.length !== origin.documents.length) {
                        newOrigins.splice(index, 1, { ...origin, documents: newDocuments });
                        itemChanged = true;
                    }
                }
            });
            if (itemChanged) {
                changedItems[itemOid] = { ...state[itemOid], origins: newOrigins };
            }
        });
        if (Object.keys(changedItems).length > 0) {
            return { ...state, ...changedItems };
        } else {
            return state;
        }
    } else {
        return state;
    }
};

/** @type {Update<State>} */
const addReviewComment = (state, action) => {
    if (action.updateObj.sources.hasOwnProperty('itemDefs')) {
        let itemOid = action.updateObj.sources.itemDefs[0];
        return { ...state, [itemOid]: { ...state[itemOid], reviewCommentOids: state[itemOid].reviewCommentOids.concat([action.updateObj.oid]) } };
    } else {
        return state;
    }
};

/** @type {Update<State>} */
const deleteReviewComment = (state, action) => {
    if (action.deleteObj.sources.hasOwnProperty('itemDefs')) {
        let newState = { ...state };
        action.deleteObj.sources.itemDefs.forEach(oid => {
            let newReviewCommentOids = newState[oid].reviewCommentOids.slice();
            newReviewCommentOids.splice(newReviewCommentOids.indexOf(action.deleteObj.oid), 1);
            newState = { ...newState, [oid]: { ...newState[oid], reviewCommentOids: newReviewCommentOids } };
        });
        return newState;
    } else {
        return state;
    }
};

/** @type {Update<State>} */
const addImportMetadata = (state, action) => {
    let allNewItemDefs = {};
    Object.keys(action.updateObj.varResult).forEach(itemGroupOid => {
        let { newItemDefs, updatedItemDefs } = action.updateObj.varResult[itemGroupOid];
        if (newItemDefs) {
            allNewItemDefs = { ...allNewItemDefs, ...newItemDefs };
        }
        if (updatedItemDefs) {
            allNewItemDefs = { ...allNewItemDefs, ...updatedItemDefs };
        }
    });
    if (Object.keys(allNewItemDefs).length > 0) {
        return { ...state, ...allNewItemDefs };
    } else {
        return state;
    }
};

/** @type {Reducer<State>} */
const itemDefs = (state = {}, action) => {
    switch (action.type) {
        case UPD_ITEMDEF:
            return updateItemDef(state, action);
        case UPD_ITEMCLDF:
            return updateItemCodeListDisplayFormat(state, action);
        case UPD_ITEMDESCRIPTION:
            return updateItemDescription(state, action);
        case UPD_NAMELABELWHERECLAUSE:
            return updateNameLabel(state, action);
        case UPD_ITEMSBULK:
            return updateItemsBulk(state, action);
        case ADD_VAR:
            return addVariable(state, action);
        case ADD_VARS:
            return addVariables(state, action);
        case DEL_VARS:
            return deleteVariables(state, action);
        case ADD_ITEMGROUPS:
            return handleAddItemGroups(state, action);
        case DEL_ITEMGROUPS:
            return deleteItemGroups(state, action);
        case DEL_CODELISTS:
            return deleteCodeLists(state, action);
        case ADD_VALUELIST:
            return handleAddValueList(state, action);
        case ADD_VALUELISTFROMCODELIST:
            return handleAddValueListFromCodeList(state, action);
        case INSERT_VAR:
            return insertVariable(state, action);
        case INSERT_VALLVL:
            return insertValueLevel(state, action);
        case UPD_LOADACTUALDATA:
            return handleActualData(state, action);
        case UPD_LEAFS:
            return handleUpdatedLeafs(state, action);
        case ADD_REVIEWCOMMENT:
            return addReviewComment(state, action);
        case DEL_REVIEWCOMMENT:
            return deleteReviewComment(state, action);
        case ADD_IMPORTMETADATA:
            return addImportMetadata(state, action);
        case DEL_DUPLICATECOMMENTS:
            return deleteDuplicateComments(state, action);
        default:
            return state;
    }
};

export default itemDefs;
