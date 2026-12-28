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

/**
 * The variables which use a codelist, as { [name]: itemGroupOid }: the first ones are shown as
 * buttons, the others in a menu
 */
export function codeListUse (codeList, itemDefs, itemGroups, limit = 3) {
    /** @type {Record<string, string>} */
    let shown = {};
    /** @type {Record<string, string>} */
    let more = {};
    const add = (itemGroupOid, variableName) => {
        const target = Object.keys(shown).length < limit ? shown : more;
        target[itemGroups[itemGroupOid].name + '.' + variableName] = itemGroupOid;
    };

    codeList.sources.itemDefs.forEach(itemDefOid => {
        const itemDef = itemDefs[itemDefOid];
        itemDef.sources.itemGroups.forEach(itemGroupOid => {
            add(itemGroupOid, itemDef.name);
        });
        if (itemDef.parentItemDefOid !== undefined && Object.prototype.hasOwnProperty.call(itemDefs, itemDef.parentItemDefOid)) {
            const parentItemDef = itemDefs[itemDef.parentItemDefOid];
            parentItemDef.sources.itemGroups.forEach(itemGroupOid => {
                add(itemGroupOid, parentItemDef.name + '.' + itemDef.name);
            });
        }
    });

    // A menu is shown only when it would have more than one item
    if (Object.keys(more).length === 1) {
        shown = { ...shown, ...more };
        more = {};
    }
    return { shown, more };
}
