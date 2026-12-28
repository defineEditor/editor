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
    if (text) {
        if (!validateWhereClauseLine(text, mdv, itemGroupOid)) {
            errors.push({
                id: 'additional',
                message: `Where Clause **${text}** is invalid.`
            });
            return undefined;
        }
        const rangeChecks = convertWhereClauseLineToRangeChecks(text, mdv, itemGroupOid);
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
                whereClause.sources[sourceType][sourceOid] = [itemGroupOid];
            }
            if (isChanged(mdv.whereClauses[whereClauseOid], whereClause)) {
                updatedWhereClauses[whereClauseOid] = { ...whereClause };
            }
        }
        return whereClause.oid;
    } else if (text === '' && sourceType === 'valueLists') {
        // Keep the where clause and set it to blank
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
 * The Define with a dataset which this import creates, for where clauses on its variables.
 * @param {any} mdv
 * @param {any} itemGroup
 * @param {{ newItemDefs: Record<string, any>, newItemRefs: Record<string, any> } | undefined} records its variables
 */
export const withNewDataset = (mdv, itemGroup, records) => ({
    ...mdv,
    itemGroups: { ...mdv.itemGroups, [itemGroup.oid]: { ...itemGroup, itemRefs: records?.newItemRefs || {} } },
    itemDefs: { ...mdv.itemDefs, ...records?.newItemDefs },
});

export default parseWhereClause;
