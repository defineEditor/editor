/***********************************************************************************
* This file is part of Visual Define-XML Editor. A program which allows to review  *
* and edit XML files created using the CDISC Define-XML standard.                  *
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

// What the rows of the Variables table show of the properties which refer to other parts of the
// define (see rowEquality.js). The other uses of those are in the editors
import getAutomaticMethodName from 'utils/getAutomaticMethodName.js';
import { getWhereClauseAsText } from 'utils/defineStructureUtils.js';

const sameMetaData = (previous, next, previousRow, nextRow) => {
    if (previous.leafs !== next.leafs) {
        return false;
    }
    const method = nextRow.description.method;
    if (method !== undefined && method.autoMethodName === true &&
        getAutomaticMethodName(method, previous) !== getAutomaticMethodName(method, next)
    ) {
        return false;
    }
    const whereClause = nextRow.nameLabelWhereClause.whereClause;
    return whereClause === undefined || (
        previous.comments[whereClause.commentOid] === next.comments[whereClause.commentOid] &&
        getWhereClauseAsText(whereClause, previous) === getWhereClauseAsText(whereClause, next)
    );
};

const compareRows = {
    mdv: sameMetaData,
    // Shown: the position and the key sequence, not the dataset
    keyOrder: (previous, next) => previous.orderNumber === next.orderNumber && previous.keySequence === next.keySequence,
    // Shown: whether there are value levels
    valueList: (previous, next) => (previous === undefined) === (next === undefined),
};

export default compareRows;
