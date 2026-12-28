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

// Which value levels are expanded: { [itemOid]: 'expand' | 'collaps', global: ... }

const valueListItemOids = (dataset, itemDefs) => dataset.itemRefOrder
    .map(itemRefOid => dataset.itemRefs[itemRefOid].itemOid)
    .filter(itemOid => itemDefs[itemOid].valueListOid !== undefined);

export const hasValueLevels = (dataset, itemDefs) => valueListItemOids(dataset, itemDefs).length > 0;

/** The state after one variable is expanded or collapsed */
export function toggledVlmState (vlmState, itemOid) {
    /** @type {Record<string, string>} */
    const result = { ...vlmState };
    result[itemOid] = result[itemOid] === 'expand' ? 'collaps' : 'expand';
    // Check if all of the states became collapsed/expanded
    const states = Object.keys(result).filter(vlm => vlm !== 'global').map(vlm => result[vlm]);
    if (!states.includes('collaps')) {
        result.global = 'expand';
    } else if (!states.includes('expand')) {
        result.global = 'collaps';
    }
    return result;
}

/** The state after "Expand VLM" or "Collaps VLM" (type); undefined if all are so already */
export function allVlmState (dataset, itemDefs, vlmState = { global: 'collaps' }, type) {
    if (type === vlmState.global) {
        return undefined;
    }
    /** @type {Record<string, string>} */
    const result = { global: vlmState.global === 'expand' ? 'collaps' : 'expand' };
    valueListItemOids(dataset, itemDefs).forEach(itemOid => {
        result[itemOid] = type;
    });
    return result;
}
