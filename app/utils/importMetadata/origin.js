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

import { Origin } from 'core/defineStructure.js';
import clone from 'utils/clone.js';
import { toSimpleObject } from 'utils/importMetadata/common.js';
import { setCrfPages } from 'utils/importMetadata/documents.js';

/**
 * Applies the origin columns of a variable row to its first origin.
 * @param {any} itemDef changed in place
 * @param {any} item
 * @param {{ mdv: any, stdConstants: any }} context
 * @param {import('utils/importMetadata/changes.js').ImportError[]} errors
 */
const updateOrigin = (itemDef, item, { mdv, stdConstants }, errors) => {
    if (!['originType', 'originDescription', 'originSource', 'crfPages'].some(name => item.hasOwnProperty(name))) {
        return;
    }
    if (item.hasOwnProperty('originType') && item.originType === undefined) {
        itemDef.origins = [];
        return;
    }
    const newOrigin = /** @type {any} */ (itemDef.origins.length > 0 ? new Origin({ ...clone(itemDef.origins[0]) }) : new Origin());

    if (item.hasOwnProperty('originType')) {
        const validOrigins = stdConstants?.originTypes?.[mdv.model];
        if (validOrigins && item.originType !== undefined && !validOrigins.includes(item.originType)) {
            errors.push({
                id: 'additional',
                message: `Invalid origin type value **"${item.originType}"**, must be one of the following values: ${validOrigins.join(', ')}`
            });
        }
        newOrigin.type = item.originType;
    }
    if (item.originSource && mdv.defineVersion === '2.1.0') {
        newOrigin.source = item.originSource;
    }
    if (item.originDescription !== undefined) {
        newOrigin.setDescription(item.originDescription);
        newOrigin.descriptions = toSimpleObject(newOrigin.descriptions);
    } else if (item.hasOwnProperty('originDescription')) {
        newOrigin.descriptions = [];
    }
    setCrfPages(newOrigin, item, mdv);

    itemDef.origins[0] = { ...newOrigin };
};

export default updateOrigin;
