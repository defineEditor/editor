// @ts-check
/***********************************************************************************
* This file is part of Visual Define-XML Editor. A program which allows to review  *
* and edit XML files created using the CDISC Define-XML standard.                  *
* Copyright (C) 2018, 2019 Dmitry Kolosov                                          *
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

import deepEqual from 'utils/equal.js';

const refSource = row => ({
    itemGroupOid: row.itemGroupOid,
    itemRefOid: row.itemRefOid,
    vlm: (row.vlmLevel === 1),
});

/**
 * The action which saves a cell of the Variables table and its arguments; undefined if there is nothing to do
 * @returns {{ action: string, args: any[] } | undefined}
 */
export function variableCellUpdate (row, cellName, cellValue, { allowSigDigitsForNonFloat }) {
    // For roleAttrs the reducers are called within the editor
    if (cellName === 'roleAttrs' || deepEqual(row[cellName], cellValue)) {
        return undefined;
    }
    /** @type {any} */
    let updateObj = {};
    if (cellName === 'dataType') {
        updateObj[cellName] = cellValue;
        // If the type is changed from float and SD was provided, reset it
        if (!allowSigDigitsForNonFloat &&
            row[cellName] === 'float' &&
            row.lengthAttrs &&
            row.lengthAttrs.fractionDigits !== undefined
        ) {
            updateObj.fractionDigits = undefined;
        }
    } else {
        updateObj = cellValue;
    }

    if (cellName === 'description') {
        return { action: 'updateItemDescription', args: [{ oid: row.oid, ...refSource(row) }, updateObj, row.description] };
    } else if (cellName === 'mandatory') {
        return { action: 'updateItemRef', args: [refSource(row), updateObj] };
    } else if (cellName === 'codeListFormatAttrs') {
        return { action: 'updateItemCodeListDisplayFormat', args: [row.oid, updateObj, row.codeListFormatAttrs] };
    } else if (cellName === 'keyOrder') {
        return { action: 'updateItemRefKeyOrder', args: [refSource(row), updateObj, row.keyOrder] };
    } else if (row.vlmLevel === 0 || (cellName !== 'nameLabelWhereClause')) {
        return { action: 'updateItemDef', args: [row.oid, updateObj] };
    } else if (row.vlmLevel === 1) {
        const { whereClause } = row.nameLabelWhereClause;
        // If WhereClause itself or attached comment did not change, then it is just itemDef update
        const oldWcComment = whereClause.commentOid !== undefined ? row.mdv.comments[whereClause.commentOid] : undefined;
        if (deepEqual(whereClause, cellValue.whereClause) && deepEqual(oldWcComment, cellValue.wcComment)) {
            return { action: 'updateItemDef', args: [row.oid, updateObj] };
        }
        updateObj.oldWcOid = whereClause.oid;
        updateObj.oldWcCommentOid = whereClause.commentOid;
        return {
            action: 'updateNameLabelWhereClause',
            args: [{ itemDefOid: row.oid, itemRefOid: row.itemRefOid, valueListOid: row.itemGroupOid }, updateObj],
        };
    }
    return undefined;
}
