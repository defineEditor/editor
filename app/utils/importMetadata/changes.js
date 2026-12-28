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

import { Comment, Method } from 'core/defineStructure.js';
import getOid from 'utils/getOid.js';
import clone from 'utils/clone.js';
import compareMethods from 'utils/compareMethods.js';
import compareComments from 'utils/compareComments.js';
import { toSimpleObject } from 'utils/importMetadata/common.js';

/** @typedef {{ id: string, message: string }} ImportError */

/**
 * What datasets, variables and analysis results all add to: comments, methods, where clauses and
 * the links which are added or removed. One object is passed through the whole import.
 * @param {any} mdv
 */
export const createChanges = (mdv) => ({
    /** @type {Record<string, any>} */
    commentResult: {},
    /** @type {Record<string, any>} */
    methodResult: {},
    commentOids: Object.keys(mdv.comments),
    methodOids: Object.keys(mdv.methods),
    /** @type {Record<string, any>} */
    newWhereClauses: {},
    /** @type {Record<string, any>} */
    updatedWhereClauses: {},
    /** @type {Record<string, any[]>} range checks of the present where clauses which are in the import */
    importedRangeChecks: {},
    addedSources: {
        /** @type {Record<string, string[]>} */
        codeLists: {},
    },
    removedSources: {
        /** @type {Record<string, any>} */
        comments: {},
        /** @type {Record<string, any>} */
        methods: {},
        /** @type {Record<string, any>} */
        codeLists: {},
        /** @type {Record<string, any>} */
        whereClauses: {},
        reviewComments: { analysisResults: /** @type {Record<string, any>} */ ({}) },
        /** @type {string[]} */
        analysisResults: [],
    },
});

/** @typedef {ReturnType<typeof createChanges>} Changes */

/**
 * Appends to map[oid][key]
 * @param {Record<string, any>} map
 * @param {string} oid
 * @param {string} key
 * @param {string} value
 */
export const addSource = (map, oid, key, value) => {
    if (map[oid] === undefined) {
        map[oid] = {};
    }
    if (map[oid][key] === undefined) {
        map[oid][key] = [value];
    } else {
        map[oid][key].push(value);
    }
};

const describe = (/** @type {any} */ object, /** @type {string} */ text) => {
    object.setDescription(text);
    object.descriptions = toSimpleObject(object.descriptions);
};

/**
 * @param {Changes} changes
 * @param {string} text
 * @param {'itemDefs'|'itemGroups'|'analysisResults'} sourceType
 * @param {string} sourceOid
 * @returns {string} OID of the new comment
 */
export const addComment = (changes, text, sourceType, sourceOid) => {
    const commentOid = getOid('Comment', changes.commentOids);
    changes.commentOids.push(commentOid);
    const comment = new Comment({ oid: commentOid });
    /** @type {any} */ (comment.sources)[sourceType] = [sourceOid];
    describe(comment, text);
    changes.commentResult[commentOid] = { ...comment };
    return commentOid;
};

/**
 * @param {Changes} changes
 * @param {any} mdv
 * @param {string} commentOid
 * @param {string} text
 * @param {{ name: string, errors: ImportError[] }} [check] report different texts for one comment within an import
 */
export const updateComment = (changes, mdv, commentOid, text, check) => {
    const comment = new Comment(clone(mdv.comments[commentOid]));
    describe(comment, text);
    if (check && changes.commentResult.hasOwnProperty(commentOid) &&
        compareMethods(changes.commentResult[commentOid], comment) === false
    ) {
        check.errors.push({
            id: 'inconsistentImport',
            message: `Comment for **${check.name}** is used by different items and is imported more than once with different attributes. Either use the same values or unlink the comment first.`
        });
    }
    if (compareComments(mdv.comments[commentOid], comment) === false) {
        changes.commentResult[commentOid] = { ...comment };
    }
};

/**
 * @param {Changes} changes
 * @param {{ method?: string, methodName?: string }} item
 * @param {(sources: any) => void} link sets the sources of the new method
 * @returns {string} OID of the new method
 */
export const addMethod = (changes, item, link) => {
    const methodOid = getOid('Method', changes.methodOids);
    changes.methodOids.push(methodOid);
    const method = new Method({ oid: methodOid });
    link(method.sources);
    if (item.method !== undefined) {
        describe(method, item.method);
    }
    if (item.methodName !== undefined) {
        method.name = item.methodName;
        method.autoMethodName = false;
    }
    changes.methodResult[methodOid] = { ...method };
    return methodOid;
};

/**
 * @param {Changes} changes
 * @param {any} mdv
 * @param {string} methodOid
 * @param {{ method?: string, methodName?: string }} item
 * @param {ImportError[]} errors
 */
export const updateMethod = (changes, mdv, methodOid, item, errors) => {
    const method = new Method(clone(mdv.methods[methodOid]));
    if (item.method !== undefined) {
        describe(method, item.method);
    }
    if (item.methodName !== undefined) {
        method.name = item.methodName;
    }
    // Check if method was already updated in this import;
    if (changes.methodResult.hasOwnProperty(methodOid) && compareMethods(changes.methodResult[methodOid], method) === false) {
        errors.push({
            id: 'inconsistentImport',
            message: `Method **${method.name || ''}** is used by different variables and is imported more than once with different attributes. Either use the same values or unlink the method first.`
        });
    }
    if (compareMethods(mdv.methods[methodOid], method) === false) {
        changes.methodResult[methodOid] = { ...method };
    }
};
