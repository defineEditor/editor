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

import { CodeList } from 'core/defineStructure.js';
import getOid from 'utils/getOid.js';
import clone from 'utils/clone.js';
import getOidByName from 'utils/getOidByName.js';
import compareCodeLists from 'utils/compareCodeLists.js';
import validateCodeList from 'utils/importValidators/validateCodeList.js';
import { handleBlankAttributes } from 'utils/importMetadata/blanks.js';
import { checkDuplicateKeys } from 'utils/importMetadata/common.js';

/** @typedef {{ newCodeLists?: Record<string, any>, updatedCodeLists?: Record<string, any> }} CodeListResult */

/**
 * @param {any[]} codeListData
 * @param {{ mdv: any, ignoreBlanks?: boolean }} input
 */
const convertCodeLists = (codeListData, { mdv, ignoreBlanks }) => {
    /** @type {import('utils/importMetadata/changes.js').ImportError[]} */
    const errors = [];
    if (!codeListData || codeListData.length === 0) {
        return { codeListResult: /** @type {CodeListResult} */ ({}), errors };
    }
    /** @type {Record<string, any>} */
    const newCodeLists = {};
    /** @type {Record<string, any>} */
    const updatedCodeLists = {};
    /** @type {Record<string, string>} */
    const codeListOids = {};
    const currentCodeListOids = Object.keys(mdv.codeLists);
    if (checkDuplicateKeys(codeListData, ['codeList'])) {
        errors.push({
            id: 'duplicateKeys',
            message: 'There are duplicate keys for codelist metadata. Attribute **codeList** values must be unique.'
        });
    }
    codeListData.forEach(codeList => {
        let codeListOid = getOidByName(mdv, 'codeLists', codeList.codeList);
        if (codeListOid === undefined) {
            codeListOid = getOid('CodeList', currentCodeListOids);
            currentCodeListOids.push(codeListOid);
        }
        codeListOids[codeList.codeList] = codeListOid;
    });
    // Create new or updated codelists
    Object.keys(codeListOids).forEach(codeListName => {
        const codeListOid = codeListOids[codeListName];
        const row = handleBlankAttributes(codeListData.filter(cl => cl.codeList === codeListName)[0], ignoreBlanks);
        errors.push(...validateCodeList(row));
        if (Object.keys(mdv.codeLists).includes(codeListOid)) {
            const codeList = new CodeList({ ...clone(mdv.codeLists[codeListOid]), ...row });
            // Codelist types should not be changed in import metadata, because it is a complex operation
            if (mdv.codeLists[codeListOid].codeListType !== codeList.codeListType) {
                errors.push({
                    id: 'additional',
                    message: `Codelist type was changed for existing codelist **${codeList.name}**. Codelist types for existing codelists cannot be changed in import metadata and need to be changed in the Codelist tab due to complexity of this operation.`
                });
            }
            // Do not update if there are no changes
            if (compareCodeLists(codeList, mdv.codeLists[codeListOid]) === false) {
                updatedCodeLists[codeListOid] = { ...codeList };
            }
        } else {
            const codeList = new CodeList({ ...row, oid: codeListOid, name: row.codeList });
            if (!codeList.codeListType) {
                errors.push({
                    id: 'additional',
                    message: `Type must be provided for codelist ${codeList.name}.`
                });
            }
            newCodeLists[codeListOid] = { ...codeList };
        }
    });
    return { codeListResult: /** @type {CodeListResult} */ ({ newCodeLists, updatedCodeLists }), errors };
};

export default convertCodeLists;
