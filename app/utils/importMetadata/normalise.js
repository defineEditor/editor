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

const toBoolean = (value) => {
    if (!value) {
        return undefined;
    } else if (value === 'true') {
        return true;
    } else if (value === 'false') {
        return false;
    }
    return value;
};

const rename = (row, from, to) => {
    if (row.hasOwnProperty(from)) {
        row[to] = row[from];
        delete row[from];
    }
};

/**
 * Upper-cases dataset and variable names and renames some columns, changing the rows.
 * @param {{ dsData: any[], varData: any[], codeListData: any[] }} metadata
 */
const normaliseMetadata = ({ dsData, varData, codeListData }) => {
    dsData.forEach(ds => {
        if (ds.dataset) {
            ds.dataset = ds.dataset.toUpperCase();
        }
        if (ds.hasOwnProperty('class')) {
            ds.datasetClass = { ...new DatasetClass({ name: ds.class }) };
            delete ds.class;
        }
        rename(ds, 'sasDatasetName', 'datasetName');
    });
    varData.forEach(item => {
        if (item.dataset) {
            item.dataset = item.dataset.toUpperCase();
        }
        if (item.variable) {
            item.variable = item.variable.toUpperCase();
        }
        rename(item, 'sasFieldName', 'fieldName');
        item.lengthAsData = toBoolean(item.lengthAsData);
        item.lengthAsCodeList = toBoolean(item.lengthAsCodeList);
    });
    codeListData.forEach(cl => {
        if (cl.hasOwnProperty('type')) {
            cl.codeListType = cl.type !== undefined ? cl.type.toLowerCase() : undefined;
            delete cl.type;
        }
    });
};

export default normaliseMetadata;
