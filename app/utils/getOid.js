// @ts-check
/***********************************************************************************
* This file is part of Visual Define-XML Editor. A program which allows to review  *
* and edit XML files created using the CDISC Define-XML standard.                  *
* Copyright (C) 2018, 2019 Dmitry Kolosov                                          *
*                                                                                  *
* Visual Define-XML Editor is free software: you can redistribute it and/or modify *
* it under the terms of version 3 of the GNU Affero General Public License         *
*                                                                                  *
* Visual Define-XML Editor is distributed in the hope that it will be useful,      *
* but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY   *
* or FITNESS FOR A PARTICULAR PURPOSE. See the GNU Affero General Public License   *
* version 3 (http://www.gnu.org/licenses/agpl-3.0.txt) for more details.           *
***********************************************************************************/

const prefix = {
    MetaDataVersion: 'MDV.',
    Standard: 'STD.',
    ValueList: 'VL.',
    WhereClause: 'WC.',
    ItemGroup: 'IG.',
    ItemDef: 'IT.',
    CodeList: 'CL.',
    Method: 'MT.',
    Comment: 'COM.',
    Leaf: 'LF.',
    ItemRef: 'NG.IR.',
    CodeListItem: 'NG.CI.',
    Study: 'NG.SDY.',
    Define: 'NG.DEF.',
    ResultDisplay: 'RD.',
    AnalysisResult: 'AR.',
    ReviewComment: 'RC.',
    File: 'FL.',
};

/**
 * A new OID, or the given one with the prefix of the type if it is not taken
 * @param {keyof typeof prefix} type
 * @param {string[]} [existingOids]
 * @param {string} [preDefinedOid]
 * @returns {string}
 */
function getOid (type, existingOids = [], preDefinedOid) {
    let oid;
    if (preDefinedOid !== undefined && !existingOids.includes(preDefinedOid)) {
        if (preDefinedOid.startsWith(prefix[type])) {
            oid = preDefinedOid;
        } else {
            oid = prefix[type] + preDefinedOid;
        }
    } else {
        // crypto.randomUUID is not available in every webview
        const digits = Array.from(crypto.getRandomValues(new Uint8Array(8)), byte => byte.toString(16).padStart(2, '0')).join('');
        const variant = '89ab'[parseInt(digits[8], 16) & 3];
        oid = `${prefix[type]}${digits.slice(0, 8)}-${variant}${digits.slice(9, 12)}-4${digits.slice(13)}`;
    }
    // Check if the OID is not unique and regenerate it
    if (existingOids.includes(oid)) {
        return getOid(type, existingOids, preDefinedOid);
    } else {
        return oid;
    }
}

export default getOid;
