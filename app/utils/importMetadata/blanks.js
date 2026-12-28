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

import { DatasetClass } from 'core/defineStructure.js';

// What a blank cell means when blank values are not ignored; later groups take precedence
const blankValues = new Map();
const setBlank = (value, attributes) => attributes.forEach(attribute => blankValues.set(attribute, value));
// Dataset (and some variable, analysisResult (comment)) attributes
setBlank(undefined, ['domain', 'comment', 'isReferenceData', 'isNonStandard', 'hasNoData', 'note', 'datasetName']);
setBlank('', ['dataset', 'label', 'domainDescription', 'purpose', 'repeating', 'structure', 'fileName', 'fileTitle']);
// Variable attributes
setBlank(undefined, ['length', 'fractionDigits', 'displayFormat', 'role', 'method', 'methodName', 'lengthAsData',
    'lengthAsCodeList', 'originType', 'originDescription', 'crfPages']);
setBlank('', ['variable', 'whereClause', 'fieldName', 'dataType', 'mandatory']);
// Codelist and coded value attributes
setBlank(undefined, ['formatName', 'rank']);
setBlank('', ['codeList', 'codeListType', 'decode', 'codedValue']);
// Result display and analysis result attributes
setBlank('', ['pages', 'description', 'document', 'datasets', 'criteria', 'variables', 'parameter', 'documentation',
    'context', 'code', 'codeDocument']);
setBlank(undefined, ['reason', 'purpose']);

/**
 * @param {any} obj
 * @param {boolean} [ignoreBlanks] remove blank attributes instead of resetting them
 * @param {boolean} [recursive]
 * @returns {any} a copy
 */
export const handleBlankAttributes = (obj, ignoreBlanks, recursive) => {
    if (ignoreBlanks === true) {
        return removeBlankAttributes(obj, recursive);
    } else if (Array.isArray(obj)) {
        // As removeBlankAttributes: elements are kept, only objects inside of them are processed
        return obj.map(item => (
            recursive === true && item !== null && typeof item === 'object' ? handleBlankAttributes(item, ignoreBlanks, recursive) : item
        ));
    }
    const result = { ...obj };
    Object.keys(result).forEach(attr => {
        if (result[attr] === '') {
            if (attr === 'datasetClass') {
                result[attr] = { ...new DatasetClass({ name: '' }) };
            } else if (blankValues.has(attr)) {
                result[attr] = blankValues.get(attr);
            }
        } else if (result[attr] === undefined) {
            delete result[attr];
        } else if (recursive === true && result[attr] !== null && typeof result[attr] === 'object') {
            result[attr] = handleBlankAttributes(result[attr], ignoreBlanks, recursive);
        }
    });
    return result;
};

/**
 * @param {any} obj
 * @param {boolean} [recursive]
 * @returns {any} a copy
 */
export const removeBlankAttributes = (obj, recursive) => {
    if (Array.isArray(obj)) {
        // Array elements are kept as they are, only objects inside of them are cleaned
        return obj.map(item => (
            recursive === true && item !== null && typeof item === 'object' ? removeBlankAttributes(item, recursive) : item
        ));
    }
    const result = { ...obj };
    Object.keys(result).forEach(attr => {
        if (result[attr] === '' || result[attr] === undefined) {
            delete result[attr];
        } else if (recursive === true && result[attr] !== null && typeof result[attr] === 'object') {
            result[attr] = removeBlankAttributes(result[attr], recursive);
        }
    });
    return result;
};
