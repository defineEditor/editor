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

import { CodeListItem, EnumeratedItem } from 'core/defineStructure.js';
import { changedText } from 'utils/defineStructureUtils.js';
import getOid from 'utils/getOid.js';
import clone from 'utils/clone.js';
import { handleBlankAttributes } from 'utils/importMetadata/blanks.js';

// Values of codelists based on a standard codelist get its aliases
const applyStandardTerm = (/** @type {any} */ newCodedValue, /** @type {any} */ cl, /** @type {any} */ stdCodeLists) => {
    if (cl.alias === undefined || cl.standardOid === undefined || cl.alias.context !== 'nci:ExtCodeID' ||
        !stdCodeLists.hasOwnProperty(cl.standardOid)
    ) {
        return;
    }
    const standard = stdCodeLists[cl.standardOid];
    const stdCodeList = standard.codeLists[standard.nciCodeOids[cl.alias.name]];
    const term = /** @type {any} */ (Object.values(stdCodeList.codeListItems)
        .find((/** @type {any} */ item) => item.codedValue === newCodedValue.codedValue));
    if (term !== undefined) {
        newCodedValue.alias = clone(term.alias);
    } else if (stdCodeList.codeListExtensible === 'No') {
        throw new Error(`Codelist ${cl.name} is not extensible and value '${newCodedValue.codedValue}' is not in the codelist.`);
    } else {
        newCodedValue.extendedValue = undefined;
    }
};

/**
 * Adds or updates the values of the rows in a codelist.
 * @param {any} cl a copy of the codelist, changed in place
 * @param {'codeListItems'|'enumeratedItems'} itemType
 * @param {any[]} rows
 * @param {{ ignoreBlanks?: boolean, stdCodeLists: any }} options
 * @returns {string[]} OIDs of the added values
 */
const applyCodedValueRows = (cl, itemType, rows, { ignoreBlanks, stdCodeLists }) => {
    /** @type {string[]} */
    const newOids = [];
    const isDecoded = cl.codeListType === 'decoded';
    const Item = /** @type {any} */ (isDecoded ? CodeListItem : EnumeratedItem);
    rows.forEach(row => {
        // A blank coded value is a value, also when blanks are ignored
        const item = { ...handleBlankAttributes(row, ignoreBlanks), codedValue: row.codedValue };
        let cvOid = Object.keys(cl[itemType]).find(oid => item.codedValue === cl[itemType][oid].codedValue);
        let newCodedValue;
        if (cvOid !== undefined) {
            newCodedValue = new Item({ ...clone(cl[itemType][cvOid]), ...item });
            if (item.decode !== undefined && isDecoded) {
                newCodedValue.setDecode(changedText(newCodedValue.decodes[0], item.decode));
            }
        } else {
            cvOid = getOid('CodeListItem', Object.keys(cl[itemType]));
            newOids.push(cvOid);
            newCodedValue = new Item(item);
            if (isDecoded) {
                newCodedValue.setDecode(changedText(undefined, item.decode !== undefined ? item.decode : ''));
            }
            applyStandardTerm(newCodedValue, cl, stdCodeLists);
        }
        cl[itemType] = { ...cl[itemType], [cvOid]: { ...newCodedValue } };
    });
    return newOids;
};

export default applyCodedValueRows;
