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

import { WhereClause } from 'core/defineStructure.js';
import getOid from 'utils/getOid.js';
import clone from 'utils/clone.js';
import deepEqual from 'utils/equal.js';
import { getWhereClauseAsText } from 'utils/defineStructureUtils.js';
import { convertWhereClauseLineToRangeChecks, validateWhereClauseLine } from 'utils/parseWhereClause.js';
import { addSource } from 'utils/importMetadata/changes.js';
import { isChanged } from 'utils/importMetadata/common.js';

/**
 * Creates, updates or unlinks the where clause of a value level (sourceType "valueLists") or of
 * an analysis dataset ("analysisResults", the source is the analysis result).
 * @param {object} input
 * @param {string|undefined} input.text
 * @param {string|undefined} input.whereClauseOid the present one
 * @param {string} input.itemGroupOid
 * @param {string} input.sourceOid
 * @param {'valueLists'|'analysisResults'} input.sourceType
 * @param {any} input.mdv
 * @param {import('utils/importMetadata/changes.js').Changes} input.changes
 * @param {import('utils/importMetadata/changes.js').ImportError[]} input.errors
 * @returns {string|undefined} the where clause OID to use
 */
const parseWhereClause = ({ text, whereClauseOid, itemGroupOid, sourceOid, sourceType, mdv, changes, errors }) => {
    const { newWhereClauses, updatedWhereClauses, removedSources } = changes;
    const newOid = () => getOid('WhereClause', Object.keys({ ...mdv.whereClauses, ...newWhereClauses }));
    // A copy, as sources are added to it, with what earlier rows of this import changed
    const present = () => clone(updatedWhereClauses[/** @type {string} */ (whereClauseOid)] || mdv.whereClauses[/** @type {string} */ (whereClauseOid)]);
    // Several items can share a where clause: the last one would win
    const checkConsistency = (/** @type {any[]} */ rangeChecks) => {
        if (whereClauseOid === undefined) {
            return;
        }
        const imported = changes.importedRangeChecks[whereClauseOid];
        if (imported !== undefined && !deepEqual(imported, rangeChecks)) {
            errors.push({
                id: 'inconsistentImport',
                message: `Where Clause **${getWhereClauseAsText(mdv.whereClauses[whereClauseOid], mdv)}** is used by different items and is imported more than once with different conditions. Either use the same conditions or unlink the where clause first.`
            });
        }
        changes.importedRangeChecks[whereClauseOid] = rangeChecks;
    };
    if (text) {
        if (!validateWhereClauseLine(text, mdv, itemGroupOid)) {
            errors.push({
                id: 'additional',
                message: `Where Clause **${text}** is invalid.`
            });
            return undefined;
        }
        const rangeChecks = convertWhereClauseLineToRangeChecks(text, mdv, itemGroupOid);
        checkConsistency(rangeChecks);
        /** @type {any} */
        let whereClause;
        if (whereClauseOid === undefined) {
            const oid = newOid();
            whereClause = { ...new WhereClause({ oid, rangeChecks }) };
            if (sourceType === 'valueLists') {
                whereClause.sources[sourceType].push(sourceOid);
            } else if (sourceType === 'analysisResults') {
                whereClause.sources[sourceType][sourceOid] = [itemGroupOid];
            }
            newWhereClauses[oid] = { ...whereClause };
        } else {
            whereClause = { ...new WhereClause({ ...present(), rangeChecks }) };
            if (sourceType === 'valueLists') {
                if (whereClause.sources[sourceType] && !whereClause.sources[sourceType].includes(sourceOid)) {
                    whereClause.sources[sourceType].push(sourceOid);
                }
            } else if (sourceType === 'analysisResults') {
                const datasets = whereClause.sources[sourceType][sourceOid] || [];
                whereClause.sources[sourceType][sourceOid] = datasets.includes(itemGroupOid) ? datasets : datasets.concat(itemGroupOid);
            }
            if (isChanged(mdv.whereClauses[whereClauseOid], whereClause)) {
                updatedWhereClauses[whereClauseOid] = { ...whereClause };
            }
        }
        return whereClause.oid;
    } else if (text === '' && sourceType === 'valueLists') {
        // Keep the where clause and set it to blank
        checkConsistency([]);
        /** @type {any} */
        let whereClause;
        if (whereClauseOid === undefined) {
            const oid = newOid();
            whereClause = { ...new WhereClause({ oid }) };
            newWhereClauses[oid] = whereClause;
        } else {
            whereClause = { ...new WhereClause({ ...present(), rangeChecks: [] }) };
            if (mdv.whereClauses[whereClauseOid].rangeChecks.length > 0) {
                updatedWhereClauses[whereClauseOid] = whereClause;
            }
        }
        return whereClause.oid;
    } else if (text === '' && sourceType === 'analysisResults' && whereClauseOid !== undefined) {
        // Remove the where clause
        addSource(removedSources.whereClauses, whereClauseOid, sourceOid, itemGroupOid);
    }
    return undefined;
};

/**
 * The Define with the datasets and variables of this import, for the where clauses which name them.
 * @param {any} mdv
 * @param {Record<string, any>} allItemGroups including the datasets created by this import
 * @param {Record<string, { newItemDefs: Record<string, any>, newItemRefs: Record<string, any> }>} varResult
 */
export const withImported = (mdv, allItemGroups, varResult) => {
    const itemGroups = { ...allItemGroups };
    const itemDefs = { ...mdv.itemDefs };
    Object.entries(varResult).forEach(([oid, records]) => {
        itemGroups[oid] = { ...itemGroups[oid], itemRefs: { ...itemGroups[oid].itemRefs, ...records.newItemRefs } };
        Object.assign(itemDefs, records.newItemDefs);
    });
    return { ...mdv, itemGroups, itemDefs };
};

/**
 * @typedef {object} ValueLevelWhereClause
 * @property {string} text
 * @property {any} itemRef gets the OID of the where clause
 * @property {string} itemGroupOid
 * @property {string} valueListOid
 * @property {number} errorIndex the number of messages before those of the row
 * @property {() => void} [store] called when the ItemRef is complete
 */

/**
 * Where clauses of value levels, applied when all variables of the import are known. Their messages
 * are put where those of the row are.
 * @param {ValueLevelWhereClause[]} whereClauses in the order of the rows
 * @param {{ mdv: any, changes: import('utils/importMetadata/changes.js').Changes }} context
 * @param {import('utils/importMetadata/changes.js').ImportError[]} errors
 */
export const applyWhereClauses = (whereClauses, { mdv, changes }, errors) => {
    let inserted = 0;
    whereClauses.forEach(({ text, itemRef, itemGroupOid, valueListOid, errorIndex, store }) => {
        /** @type {import('utils/importMetadata/changes.js').ImportError[]} */
        const messages = [];
        itemRef.whereClauseOid = parseWhereClause({
            text,
            whereClauseOid: itemRef.whereClauseOid,
            itemGroupOid,
            sourceOid: valueListOid,
            sourceType: 'valueLists',
            mdv,
            changes,
            errors: messages,
        });
        errors.splice(errorIndex + inserted, 0, ...messages);
        inserted += messages.length;
        store?.();
    });
};

export default parseWhereClause;
