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

/** Whether the codelist is taken from a loaded controlled terminology */
export const isFromStandard = (codeList, stdCodeLists) => (codeList.alias !== undefined &&
    codeList.standardOid !== undefined &&
    codeList.alias.context === 'nci:ExtCodeID' &&
    Object.prototype.hasOwnProperty.call(stdCodeLists, codeList.standardOid));

export function standardCodeList (codeList, stdCodeLists) {
    if (!isFromStandard(codeList, stdCodeLists)) {
        return undefined;
    }
    const standard = stdCodeLists[codeList.standardOid];
    return standard.codeLists[standard.nciCodeOids[codeList.alias.name]];
}

/** An enumerated codelist which is linked to a decoded one is edited through the latter */
export const isLinkedEnumeration = codeList => codeList.codeListType === 'enumerated' && codeList.linkedCodeListOid !== undefined;

/** Whether the Add button and Ctrl+N add a value */
export const canAddCodedValue = (codeList, reviewMode) => !reviewMode && !isLinkedEnumeration(codeList);
