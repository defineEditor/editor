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

import clone from 'utils/clone.js';
import deepEqual from 'utils/equal.js';
import getCodedValuesAsArray from 'utils/getCodedValuesAsArray.js';
import { getDecode } from 'utils/defineStructureUtils.js';
import { TranslatedText } from 'core/defineStructure.js';
import { isFromStandard, standardCodeList } from './standard.js';

/** A new coded value of an extensible standard codelist is marked as extended */
export function newExtendedValue (codeList, stdCodeLists) {
    if (isFromStandard(codeList, stdCodeLists) && standardCodeList(codeList, stdCodeLists).codeListExtensible === 'Yes') {
        return 'Yes';
    }
    return undefined;
}

/**
 * How a cell of the Coded Values table is saved: the update of the coded value, or the message of the error
 * which prevents it; undefined if the value did not change
 * @returns {{ update?: any, error?: { type: string, message: string, props?: object } } | undefined}
 */
export function codedValueUpdate (row, cellName, cellValue, { codeList, stdCodeLists, lang, stripWhitespaces, allowNonExtExtension }) {
    // The value which is saved is the one which is checked
    const value = cellName === 'value' && stripWhitespaces ? cellValue.trim() : cellValue;
    if (deepEqual(row[cellName], value)) {
        return undefined;
    }
    /** @type {any} */
    const update = {};
    if (cellName === 'decode') {
        update.decodes = [{ ...new TranslatedText({ value: cellValue, lang }) }];
    } else if (cellName !== 'value') {
        update[cellName] = cellValue;
    } else {
        update.codedValue = value;
        // Check if the same value already exists in the codelist
        if (getCodedValuesAsArray(codeList).includes(value)) {
            return { error: { type: 'error', message: `Value ${value} already exists` } };
        }
        if (isFromStandard(codeList, stdCodeLists)) {
            const stdCodeList = standardCodeList(codeList, stdCodeLists);
            // Search for the value in the standard codelist items
            const item = Object.values(stdCodeList.codeListItems).find(stdItem => stdItem.codedValue === value);
            const itemFound = item !== undefined;
            if (itemFound) {
                update.alias = clone(item.alias);
                // If the decode is not blank, set it
                if (codeList.codeListType === 'decoded' && getDecode(item) !== undefined) {
                    update.decodes = [clone(item.decodes[0])];
                }
            } else if (row.ccode !== undefined && row.ccode !== 'Extended') {
                // If item was not found, reset the code value and decode
                update.alias = undefined;
                update.decodes = [];
            }
            if ((stdCodeList.codeListExtensible === 'Yes' || allowNonExtExtension) && !itemFound) {
                update.extendedValue = 'Yes';
            }
            if (itemFound && row.ccode === 'Extended') {
                update.extendedValue = undefined;
            }
            if (stdCodeList.codeListExtensible !== 'Yes' && !itemFound && !allowNonExtExtension) {
                return {
                    error: {
                        type: 'error',
                        message: `Value ${value} cannot be added as the codelist is not extensible`,
                        props: { duration: 5000 },
                    }
                };
            }
        }
    }
    return { update };
}
