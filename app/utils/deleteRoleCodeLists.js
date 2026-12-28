/***********************************************************************************
* This file is part of Visual Define-XML Editor. A program which allows to review  *
* and edit XML files created using the CDISC Define-XML standard.                  *
* Copyright (C) 2021 Dmitry Kolosov                                                *
*                                                                                  *
* Visual Define-XML Editor is free software: you can redistribute it and/or modify *
* it under the terms of version 3 of the GNU Affero General Public License         *
*                                                                                  *
* Visual Define-XML Editor is distributed in the hope that it will be useful,      *
* but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY   *
* or FITNESS FOR A PARTICULAR PURPOSE. See the GNU Affero General Public License   *
* version 3 (http://www.gnu.org/licenses/agpl-3.0.txt) for more details.           *
***********************************************************************************/

// Remove references to deleted codelists from the roles of variables.
// Groups are datasets or value lists; the objects which do not change are kept.
const deleteRoleCodeLists = (groups, codeListOids) => {
    const deletedOids = new Set(codeListOids);
    const newGroups = { ...groups };
    let changed = false;
    Object.entries(groups).forEach(([groupOid, group]) => {
        const updated = Object.entries(group.itemRefs)
            .filter(([, itemRef]) => deletedOids.has(itemRef.roleCodeListOid))
            .map(([oid, itemRef]) => [oid, { ...itemRef, roleCodeListOid: undefined }]);
        if (updated.length > 0) {
            newGroups[groupOid] = { ...group, itemRefs: { ...group.itemRefs, ...Object.fromEntries(updated) } };
            changed = true;
        }
    });
    return changed ? newGroups : groups;
};

export default deleteRoleCodeLists;
