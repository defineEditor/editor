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

import clone from 'utils/clone.js';
import compareCodeLists from 'utils/compareCodeLists.js';
import validateCodeListItem from 'utils/importValidators/validateCodeListItem.js';
import { checkDuplicateKeys } from 'utils/importMetadata/common.js';
import applyCodedValueRows from 'utils/importMetadata/codedValueItems.js';

// Codelist OIDs by the names used in the rows
const findCodeLists = (/** @type {any[]} */ codedValueData, /** @type {Record<string, any>} */ allCodeLists,
    /** @type {import('utils/importMetadata/changes.js').ImportError[]} */ errors
) => {
    /** @type {Record<string, string>} */
    const codeListOids = {};
    codedValueData.forEach(codedValue => {
        errors.push(...validateCodeListItem(codedValue));
        if (!Object.keys(codeListOids).includes(codedValue.codeList)) {
            const codeList = Object.values(allCodeLists).find(candidate => candidate.name === codedValue.codeList);
            if (codeList === undefined) {
                throw new Error(`Codelist ${codedValue.codeList} is not defined.`);
            }
            if (codeList.codeListType === 'external') {
                throw new Error(`External codelist ${codedValue.codeList} cannot have coded values.`);
            }
            codeListOids[codedValue.codeList] = codeList.oid;
        }
    });
    return codeListOids;
};

// Linked codelists must be imported together
const checkLinkedCodeLists = (/** @type {Record<string, string>} */ codeListOids, /** @type {Record<string, any>} */ allCodeLists,
    /** @type {import('utils/importMetadata/changes.js').ImportError[]} */ errors
) => {
    Object.keys(codeListOids).forEach(clName => {
        const linkedOid = allCodeLists[codeListOids[clName]].linkedCodeListOid;
        if (linkedOid && !Object.values(codeListOids).includes(linkedOid)) {
            errors.push({
                id: 'codedValues',
                message: `Your are adding coded values to codelist **${clName}** which has a linked codelist and which is not present in the same import.` +
                ' Linked codelists are not automatically updated in the import and must be present and manually updated in the same import.' +
                ' Breaking a connection between linked codelists may result in unexpected issues.' +
                ' You can unlink the codelists, perform the import and then link the codelist again to avoid any issues.'
            });
        }
    });
};

/**
 * @param {any} original the codelist in the Define or created by this import
 * @param {any[]} rows rows of this codelist
 * @param {any[]} allRows rows of all codelists
 * @param {{ ignoreBlanks?: boolean, removeMissingCodedValues?: boolean, stdCodeLists: any }} options
 * @returns {any} the codelist with the rows applied
 */
const updateCodeList = (original, rows, allRows, options) => {
    const cl = clone(original);
    const itemType = cl.codeListType === 'decoded' ? 'codeListItems' : 'enumeratedItems';
    if (options.removeMissingCodedValues === true) {
        // Keep only coded values from the import
        const importedValues = allRows.map(item => item.codedValue);
        Object.keys(cl[itemType]).forEach(oid => {
            if (!importedValues.includes(cl[itemType][oid].codedValue)) {
                delete cl[itemType][oid];
            }
        });
        // The itemOrder will be updated later case once all values are added
        cl.itemOrder = Object.keys(cl[itemType]);
    }
    const newOids = applyCodedValueRows(cl, itemType, rows, options);
    if (options.removeMissingCodedValues === true) {
        // Use order from the imported data
        /** @type {Record<string, string>} */
        const codedValueOids = {};
        const currentValues = rows.map(item => item.codedValue);
        Object.keys(cl[itemType]).forEach(oid => {
            if (currentValues.includes(cl[itemType][oid].codedValue)) {
                codedValueOids[cl[itemType][oid].codedValue] = oid;
            } else {
                // Remove values which are not imported
                delete cl[itemType][oid];
            }
        });
        cl.itemOrder = rows.map(item => codedValueOids[item.codedValue]);
    } else if (newOids.length > 0) {
        cl.itemOrder = cl.itemOrder.concat(newOids);
    }
    return cl;
};

/**
 * @param {any[]} codedValueData
 * @param {{ mdv: any, stdCodeLists: any, ignoreBlanks?: boolean, removeMissingCodedValues?: boolean,
 *     codeListResult: import('utils/importMetadata/codeLists.js').CodeListResult }} input
 * @returns {{ codeListResult: import('utils/importMetadata/codeLists.js').CodeListResult,
 *     errors: import('utils/importMetadata/changes.js').ImportError[] }} codeListResult with the coded values
 */
const convertCodedValues = (codedValueData, { mdv, codeListResult, ...options }) => {
    /** @type {import('utils/importMetadata/changes.js').ImportError[]} */
    const errors = [];
    const result = {
        ...codeListResult,
        ...(codeListResult.newCodeLists && { newCodeLists: { ...codeListResult.newCodeLists } }),
        ...(codeListResult.updatedCodeLists && { updatedCodeLists: { ...codeListResult.updatedCodeLists } }),
    };
    if (!codedValueData || codedValueData.length === 0) {
        return { codeListResult: result, errors };
    }
    const allCodeLists = { ...mdv.codeLists, ...codeListResult.newCodeLists };
    if (checkDuplicateKeys(codedValueData, ['codeList', 'codedValue'])) {
        errors.push({
            id: 'duplicateKeys',
            message: 'There are duplicate keys for coded value metadata. Attribute **codelist** and **codedValue** values must be unique.'
        });
    }
    const codeListOids = findCodeLists(codedValueData, allCodeLists, errors);
    checkLinkedCodeLists(codeListOids, allCodeLists, errors);

    Object.keys(codeListOids).forEach(clName => {
        const clOid = codeListOids[clName];
        const rows = codedValueData.filter(codedValue => codedValue.codeList === clName);
        // With the changes of the codelist rows of this import, unless they change the type, which is reported
        const updated = result.updatedCodeLists?.[clOid];
        const base = updated && updated.codeListType === allCodeLists[clOid].codeListType ? updated : allCodeLists[clOid];
        // A new codelist without a valid type is reported too
        if (!['decoded', 'enumerated'].includes(base.codeListType)) {
            return;
        }
        const cl = updateCodeList(base, rows, codedValueData, options);
        if (result.newCodeLists && Object.keys(result.newCodeLists).includes(clOid)) {
            result.newCodeLists[clOid] = cl;
        } else {
            // Do not update if there are no changes
            const source = result.updatedCodeLists && result.updatedCodeLists.hasOwnProperty(clOid)
                ? result.updatedCodeLists[clOid]
                : mdv.codeLists[clOid];
            if (compareCodeLists(cl, source) === false) {
                result.updatedCodeLists = result.updatedCodeLists || {};
                result.updatedCodeLists[clOid] = cl;
            }
        }
    });
    return { codeListResult: result, errors };
};

export default convertCodedValues;
