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

import { Documentation, ProgrammingCode } from 'core/armStructure.js';
import { getDescription, setDescription } from 'utils/defineStructureUtils.js';
import { toSimpleObject } from 'utils/importMetadata/common.js';
import { getDocIdByName, setFirstDocument, updatePages } from 'utils/importMetadata/documents.js';
import { addComment, addSource, updateComment } from 'utils/importMetadata/changes.js';

/** @typedef {import('utils/importMetadata/changes.js').ImportError} ImportError */

const missingDocument = (/** @type {string} */ document, /** @type {string} */ owner, /** @type {any} */ row) => ({
    id: 'analysisResult',
    message: `Document **${document}** specified for ${owner} **${row.description}** does not exist. `
});

/**
 * Documentation text, document and pages.
 * @param {any} analysisResult changed in place
 * @param {any} row
 * @param {any} mdv
 * @param {ImportError[]} errors
 */
export const updateDocumentation = (analysisResult, row, mdv, errors) => {
    if (row.documentation !== undefined) {
        if (analysisResult.documentation !== undefined) {
            setDescription(analysisResult.documentation, row.documentation);
        } else {
            const documentation = new Documentation({});
            documentation.setDescription(row.documentation);
            analysisResult.documentation = toSimpleObject(documentation);
        }
    }
    if (row.document) {
        const docId = getDocIdByName(row.document, mdv);
        if (docId === undefined) {
            errors.push(missingDocument(row.document, 'result display', row));
        } else if (analysisResult.documentation !== undefined) {
            setFirstDocument(analysisResult.documentation.documents, docId);
        } else {
            const documentation = new Documentation({});
            setFirstDocument(documentation.documents, docId);
            analysisResult.documentation = toSimpleObject(documentation);
        }
    } else if (row.document === '' && analysisResult.documentation && analysisResult.documentation.documents.length > 0) {
        analysisResult.documentation.documents = [];
    }
    const { documentation } = analysisResult;
    if (row.pages !== undefined && documentation) {
        if (documentation.documents.length === 0 && row.pages !== '') {
            errors.push({
                id: 'analysisResult',
                message: `Pages were specified for analysis result **${row.description}** which does not reference any document.`
            });
        } else if (documentation.documents.length > 0) {
            documentation.documents[0] = updatePages(row.pages, documentation.documents[0]);
        }
    }
    // Check if both description and documents were deleted, in this case remove the documentation
    if (documentation && getDescription(documentation) === '' && documentation.documents && documentation.documents.length === 0) {
        analysisResult.documentation = undefined;
    }
};

// A blank value unsets the attribute of an existing programming code
const setCodeAttribute = (/** @type {any} */ analysisResult, /** @type {'code'|'context'} */ name, /** @type {any} */ value) => {
    if (value) {
        analysisResult.programmingCode = { ...new ProgrammingCode({ ...analysisResult.programmingCode, [name]: value }) };
    } else if (value === '' && analysisResult.programmingCode !== undefined) {
        analysisResult.programmingCode = { ...new ProgrammingCode({ ...analysisResult.programmingCode, [name]: undefined }) };
    }
};

/**
 * Programming code, its context and document.
 * @param {any} analysisResult changed in place
 * @param {any} row
 * @param {any} mdv
 * @param {ImportError[]} errors
 */
export const updateProgrammingCode = (analysisResult, row, mdv, errors) => {
    setCodeAttribute(analysisResult, 'code', row.code);
    setCodeAttribute(analysisResult, 'context', row.context);
    if (row.codeDocument) {
        const docId = getDocIdByName(row.codeDocument, mdv);
        if (docId === undefined) {
            errors.push(missingDocument(row.codeDocument, 'analysis result', row));
        } else if (analysisResult.programmingCode !== undefined) {
            setFirstDocument(analysisResult.programmingCode.documents, docId);
        } else {
            const programmingCode = new ProgrammingCode({});
            setFirstDocument(programmingCode.documents, docId);
            analysisResult.programmingCode = toSimpleObject(programmingCode);
        }
    } else if (row.codeDocument === '' && analysisResult.programmingCode && analysisResult.programmingCode.documents.length > 0) {
        analysisResult.programmingCode.documents = [];
    }
    // Check if both programming code part is blank, in this case remove it
    const { programmingCode } = analysisResult;
    if (programmingCode &&
        programmingCode.code === undefined &&
        programmingCode.context === undefined &&
        programmingCode.documents && programmingCode.documents.length === 0
    ) {
        analysisResult.programmingCode = undefined;
    }
};

/**
 * The comment of the analysis datasets.
 * @param {any} analysisResult changed in place
 * @param {any} row
 * @param {any} mdv
 * @param {import('utils/importMetadata/changes.js').Changes} changes
 */
export const updateDatasetsComment = (analysisResult, row, mdv, changes) => {
    const commentOid = analysisResult.analysisDatasetsCommentOid;
    if (row.comment !== undefined) {
        if (commentOid === undefined) {
            analysisResult.analysisDatasetsCommentOid = addComment(changes, row.comment, 'analysisResults', analysisResult.oid);
        } else {
            updateComment(changes, mdv, commentOid, row.comment);
        }
    } else if (row.hasOwnProperty('comment') && commentOid !== undefined) {
        analysisResult.analysisDatasetsCommentOid = undefined;
        addSource(changes.removedSources.comments, commentOid, 'analysisResults', analysisResult.oid);
    }
};
