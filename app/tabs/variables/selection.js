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

// Variables are selected by their ItemRef oid, value levels also by the oid of their value list
import { withSelected } from 'tabs/shared/selection.js';

/** @typedef {{ selectedRows: string[], selectedVlmRows: Record<string, string[]> }} Selection */

/** @param {Selection} selection */
export const isVariableSelected = (selection, row) => (row.vlmLevel === 0
    ? selection.selectedRows.includes(row.itemRefOid)
    : (selection.selectedVlmRows[row.itemGroupOid] || []).includes(row.itemRefOid));

export const hasSelection = ({ selectedRows, selectedVlmRows }) => selectedRows.length > 0 || Object.keys(selectedVlmRows).length > 0;

/**
 * The changed part of the selection
 * @param {Selection} selection
 * @returns {Partial<Selection>}
 */
export function withVariableSelected ({ selectedRows, selectedVlmRows }, row, isSelected) {
    if (row.vlmLevel === 0) {
        return { selectedRows: withSelected(selectedRows, row.itemRefOid, isSelected) };
    }
    const valueListOid = row.itemGroupOid;
    const list = selectedVlmRows[valueListOid];
    if (list === undefined && isSelected !== true) {
        return { selectedVlmRows };
    }
    return { selectedVlmRows: { ...selectedVlmRows, [valueListOid]: withSelected(list || [], row.itemRefOid, isSelected) } };
}

/**
 * Selection after all rows shown are selected or deselected
 * @returns {Selection}
 */
export function allVariablesSelected (rows, isSelected) {
    /** @type {Selection} */
    const result = { selectedRows: [], selectedVlmRows: {} };
    if (isSelected !== true) {
        return result;
    }
    rows.forEach(row => {
        if (row.vlmLevel === 0) {
            result.selectedRows.push(row.itemRefOid);
        } else if (row.vlmLevel === 1) {
            (result.selectedVlmRows[row.itemGroupOid] ||= []).push(row.itemRefOid);
        }
    });
    return result;
}

/**
 * The selected records for the Update Form; undefined when nothing is selected
 * @param {Selection} selection
 */
export function selectedItems (mdv, itemGroupOid, selection) {
    if (!hasSelection(selection)) {
        return undefined;
    }
    const dataset = mdv.itemGroups[itemGroupOid];
    const variables = selection.selectedRows.map(itemRefOid => ({ itemGroupOid, itemDefOid: dataset.itemRefs[itemRefOid].itemOid }));
    const valueLevels = Object.keys(selection.selectedVlmRows).flatMap(valueListOid => selection.selectedVlmRows[valueListOid]
        .map(itemRefOid => ({ itemGroupOid, valueListOid, itemDefOid: mdv.valueLists[valueListOid].itemRefs[itemRefOid].itemOid })));
    return [...variables, ...valueLevels];
}
