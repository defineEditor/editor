/***********************************************************************************
 * This file is part of Visual Define-XML Editor. A program which allows to review  *
 * and edit XML files created using the CDISC Define-XML standard.                  *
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
// The list after the item activeId has been dropped on the item overId. Items have a unique oid.
// The same list if nothing moved
export const moveItem = (items, activeId, overId) => {
    const from = items.findIndex(item => item.oid === activeId);
    const to = items.findIndex(item => item.oid === overId);
    if (from === -1 || to === -1 || from === to) return items;
    const result = items.slice();
    result.splice(to, 0, ...result.splice(from, 1));
    return result;
};
