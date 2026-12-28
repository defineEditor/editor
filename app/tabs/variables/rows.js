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

// The rows of the Variables table: the variables of a dataset, followed by their expanded value levels
import getTableData from 'utils/getTableData.js';
import getTableDataAsText from 'utils/getTableDataAsText.js';
import applyFilter from 'utils/applyFilter.js';
import { matchingRows } from 'tabs/shared/search.js';

const vlmRefs = (dataset, itemDefs) => Object.values(dataset.itemRefs)
    .filter(itemRef => itemDefs[itemRef.itemOid].valueListOid !== undefined);

/**
 * What passes the search and the filter. Undefined lists mean that there is no restriction.
 * The oids of value levels are listed by the oid of their variable
 */
function selectOids ({ mdv, dataset, defineVersion, filter, showVlmWithParent, searchString, columns }) {
    /** @type {Record<string, string[]>} */
    const vlmFilteredOidsByItem = {};
    const source = { datasetName: dataset.name, datasetOid: dataset.oid, itemDefs: mdv.itemDefs, codeLists: mdv.codeLists, mdv, defineVersion };
    /** @param {string} itemOid @param {object} [columns] */
    const vlmData = (itemOid, columns) => getTableDataAsText({
        ...source, source: mdv.valueLists[mdv.itemDefs[itemOid].valueListOid], vlmLevel: 1, columns,
    });

    if (searchString) {
        vlmRefs(dataset, mdv.itemDefs).forEach(({ itemOid }) => {
            vlmFilteredOidsByItem[itemOid] = matchingRows(vlmData(itemOid, columns), searchString).map(row => row.oid);
        });
    }
    // In case of a filter, select all filtered VLM oids
    if (filter.isEnabled) {
        vlmRefs(dataset, mdv.itemDefs)
            .filter(({ itemOid }) => !searchString || Object.keys(vlmFilteredOidsByItem).includes(itemOid))
            .forEach(({ itemOid }) => {
                let data = vlmData(itemOid);
                if (searchString) {
                    // Keep only rows which were filtered by search string
                    data = data.filter(row => (vlmFilteredOidsByItem[itemOid].includes(row.oid)));
                }
                // In case filter is not applied to VLMs, all records are treated as filtered
                vlmFilteredOidsByItem[itemOid] = filter.applyToVlm ? applyFilter(data, filter) : data.map(row => row.oid);
            });
    }

    /** @type {string[] | undefined} */
    let filteredOids;
    /** @type {string[]} */
    const specialHighlightOids = [];
    if (searchString) {
        const data = getTableDataAsText({ ...source, source: dataset, vlmLevel: 0, columns });
        filteredOids = matchingRows(data, searchString).map(row => row.oid);
    }
    if (filter.isEnabled) {
        let data = getTableDataAsText({ ...source, source: dataset, vlmLevel: 0 });
        if (searchString) {
            // Keep only rows which were filtered by search string
            data = data.filter(row => (filteredOids?.includes(row.oid)));
        }
        filteredOids = applyFilter(data, filter);
    }
    if (filteredOids !== undefined) {
        const oids = filteredOids;
        // If an option is enabled to always show VLM records when parent variable is filtered, update vlmFilteredOidsByItem to include all
        // VLM records for each filtered variable with VLM
        if (showVlmWithParent === true) {
            oids.forEach(itemOid => {
                if (mdv.itemDefs[itemOid].valueListOid !== undefined) {
                    const valueList = mdv.valueLists[mdv.itemDefs[itemOid].valueListOid];
                    if (valueList !== undefined) {
                        vlmFilteredOidsByItem[itemOid] = Object.values(valueList.itemRefs).map(itemRef => (itemRef.itemOid));
                    }
                }
            });
        }
        // In case VLMs are selected by a filter, show parent variables
        // Track those which were not selected by a filter, so that they can be highlighted
        Object.keys(vlmFilteredOidsByItem).forEach(itemOid => {
            if (!oids.includes(itemOid) && vlmFilteredOidsByItem[itemOid].length > 0) {
                oids.push(itemOid);
                specialHighlightOids.push(itemOid);
            }
        });
    }
    return { filteredOids, specialHighlightOids, vlmFilteredOidsByItem };
}

/**
 * @param {any} options vlmState: which variables of this dataset are expanded; columns are used by the search
 * @returns {any[]}
 */
export function buildVariableRows ({ mdv, itemGroupOid, defineVersion, reviewComments, filter, showVlmWithParent, vlmState, searchString, columns }) {
    const dataset = mdv.itemGroups[itemGroupOid];
    const { filteredOids, specialHighlightOids, vlmFilteredOidsByItem } = selectOids(
        { mdv, dataset, defineVersion, filter, showVlmWithParent, searchString, columns });
    const source = {
        datasetName: dataset.name, datasetOid: dataset.oid, itemDefs: mdv.itemDefs, codeLists: mdv.codeLists, mdv, defineVersion, reviewComments,
    };
    /** @type {any[]} */
    const variables = /** @type {any} */ (getTableData)({ ...source, source: dataset, vlmLevel: 0, filteredOids, specialHighlightOids });
    // Get VLM metadata for items which are expanded
    if (vlmState !== undefined) {
        vlmRefs(dataset, mdv.itemDefs)
            .filter(({ itemOid }) => vlmState[itemOid] === 'expand')
            .forEach(({ itemOid }) => {
                // During filtering it is possible that some of the elements will be undefined or empty, remove them
                const vlmData = /** @type {any} */ (getTableData)({
                    ...source,
                    source: mdv.valueLists[mdv.itemDefs[itemOid].valueListOid],
                    vlmLevel: 1,
                    filteredOids: vlmFilteredOidsByItem[itemOid],
                }).filter(el => (el !== undefined));
                // If there is no parent variable (in case of filter), add VLM for that parent at the end
                const startIndex = variables.map(item => item.oid).indexOf(itemOid) + 1;
                variables.splice(startIndex === 0 ? variables.length : startIndex, 0, ...vlmData);
            });
    }
    // During filtering it is possible that some of the elements will be undefined or empty
    return variables.filter(el => (el !== undefined)).map(row => (
        // Whether the value levels are shown, for the formatter of the name
        row.valueList === undefined || vlmState === undefined ? row : { ...row, vlmState: vlmState[row.oid] }
    ));
}

/** The editors are created anew with the current row: the codelists are taken from it, not from the columns */
export const codeListEditorProps = props => ({ ...props, codeLists: props.row.mdv.codeLists });
