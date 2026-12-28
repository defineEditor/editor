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

import { ResultDisplay } from 'core/armStructure.js';
import getOid from 'utils/getOid.js';
import clone from 'utils/clone.js';
import getOidByName from 'utils/getOidByName.js';
import { handleBlankAttributes } from 'utils/importMetadata/blanks.js';
import { checkDuplicateKeys, isChanged, toSimpleObject } from 'utils/importMetadata/common.js';
import { getDocIdByName, setFirstDocument, updatePages } from 'utils/importMetadata/documents.js';

/** @typedef {{ newResultDisplays: Record<string, any>, updatedResultDisplays: Record<string, any> }} ResultDisplayResult */

// Applies the description, document and pages columns
const updateResultDisplay = (/** @type {any} */ resultDisplay, /** @type {any} */ row, /** @type {any} */ mdv,
    /** @type {import('utils/importMetadata/changes.js').ImportError[]} */ errors
) => {
    if (row.description !== undefined) {
        resultDisplay.setDescription(row.description);
        resultDisplay.descriptions = toSimpleObject(resultDisplay.descriptions);
    }
    if (row.document) {
        const docId = getDocIdByName(row.document, mdv);
        if (docId === undefined) {
            errors.push({
                id: 'additional',
                message: `Document **${row.document}** specified for result display **${row.resultDisplay}** does not exist. `
            });
        } else {
            setFirstDocument(resultDisplay.documents, docId);
        }
    } else if (row.document === '' && resultDisplay.documents.length > 0) {
        resultDisplay.documents = [];
    }
    if (row.pages !== undefined) {
        if (resultDisplay.documents.length === 0 && row.pages !== '') {
            errors.push({
                id: 'additional',
                message: `Pages were specified for result display **${row.resultDisplay}** which does not reference any document.`
            });
        } else if (resultDisplay.documents.length > 0) {
            resultDisplay.documents[0] = updatePages(row.pages, resultDisplay.documents[0]);
        }
    }
};

/**
 * @param {any[]} resultDisplayData
 * @param {{ mdv: any, ignoreBlanks?: boolean }} input
 */
const convertResultDisplays = (resultDisplayData, { mdv, ignoreBlanks }) => {
    /** @type {import('utils/importMetadata/changes.js').ImportError[]} */
    const errors = [];
    /** @type {ResultDisplayResult} */
    const resultDisplayResult = { newResultDisplays: {}, updatedResultDisplays: {} };
    if (!resultDisplayData || resultDisplayData.length === 0) {
        return { resultDisplayResult, errors };
    }
    const { resultDisplays } = mdv.analysisResultDisplays;
    /** @type {Record<string, string>} */
    const resultDisplayOids = {};
    const currentResultDisplayOids = Object.keys(resultDisplays);
    if (checkDuplicateKeys(resultDisplayData, ['resultDisplay'])) {
        errors.push({
            id: 'duplicateKeys',
            message: 'There are duplicate keys for result display metadata. Attribute **resultDisplay** values must be unique.'
        });
    }
    resultDisplayData.forEach(row => {
        let resultDisplayOid = getOidByName(mdv, 'resultDisplays', row.resultDisplay);
        if (resultDisplayOid === undefined) {
            resultDisplayOid = getOid('ResultDisplay', currentResultDisplayOids);
            currentResultDisplayOids.push(resultDisplayOid);
        }
        resultDisplayOids[row.resultDisplay] = resultDisplayOid;
    });
    // Create new or updated result displays
    Object.keys(resultDisplayOids).forEach(name => {
        const resultDisplayOid = resultDisplayOids[name];
        const row = handleBlankAttributes(resultDisplayData.filter(cl => cl.resultDisplay === name)[0], ignoreBlanks);
        const isNew = !Object.keys(resultDisplays).includes(resultDisplayOid);
        const resultDisplay = new ResultDisplay(isNew
            ? { ...row, oid: resultDisplayOid, name: row.resultDisplay }
            : { ...clone(resultDisplays[resultDisplayOid]), ...row });
        updateResultDisplay(resultDisplay, row, mdv, errors);
        if (isNew) {
            resultDisplayResult.newResultDisplays[resultDisplayOid] = { ...resultDisplay };
        } else if (isChanged(resultDisplays[resultDisplayOid], resultDisplay)) {
            resultDisplayResult.updatedResultDisplays[resultDisplayOid] = { ...resultDisplay };
        }
    });
    return { resultDisplayResult, errors };
};

export default convertResultDisplays;
