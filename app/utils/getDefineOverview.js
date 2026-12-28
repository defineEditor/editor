/***********************************************************************************
* This file is part of Visual Define-XML Editor. A program which allows to review  *
* and edit XML files created using the CDISC Define-XML standard.                  *
* Copyright (C) 2018 Dmitry Kolosov                                                *
*                                                                                  *
* Visual Define-XML Editor is free software: you can redistribute it and/or modify *
* it under the terms of version 3 of the GNU Affero General Public License         *
*                                                                                  *
* Visual Define-XML Editor is distributed in the hope that it will be useful,      *
* but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY   *
* or FITNESS FOR A PARTICULAR PURPOSE. See the GNU Affero General Public License   *
* version 3 (http://www.gnu.org/licenses/agpl-3.0.txt) for more details.           *
***********************************************************************************/

// Counts and completeness measures of a MetaDataVersion, shown on the Standards tab.
//
// A variable is a reference to an item in a dataset: an item used by two datasets counts twice,
// value level records are not variables.
//  - labelled: the variable's description has a non-blank value (in any language)
//  - with origin: the variable has an origin with a type, or it has value level records and each of them has one
//  - derived: an origin type of the variable is "Derived"; if it has no origin of its own, of any value level record
//  - derived with method: the variable references an existing method; or, when it is derived only through
//    value level records, each derived record references an existing method

// A reference to an item which is not defined counts as a variable without a label and origin
const undefinedItem = {};

const getOrigins = item => (item.origins || []).filter(origin => origin.type);

const isDerived = item => getOrigins(item).some(origin => origin.type === 'Derived');

const getValueLevelRecords = (mdv, item) => {
    const valueList = item.valueListOid !== undefined && mdv.valueLists[item.valueListOid];
    if (!valueList) {
        return [];
    }
    return Object.values(valueList.itemRefs).map(itemRef => ({ itemRef, item: mdv.itemDefs[itemRef.itemOid] || undefinedItem }));
};

const getDefineOverview = mdv => {
    const hasMethod = itemRef => itemRef.methodOid !== undefined && mdv.methods[itemRef.methodOid] !== undefined;
    let variables = 0;
    let labelled = 0;
    let withOrigin = 0;
    let derived = 0;
    let derivedWithMethod = 0;

    Object.values(mdv.itemGroups).forEach(itemGroup => {
        Object.values(itemGroup.itemRefs).forEach(itemRef => {
            const item = mdv.itemDefs[itemRef.itemOid] || undefinedItem;
            const records = getValueLevelRecords(mdv, item);
            const ownOrigin = getOrigins(item).length > 0;
            variables++;
            if ((item.descriptions || []).some(description => (description.value || '').trim() !== '')) {
                labelled++;
            }
            if (ownOrigin || (records.length > 0 && records.every(record => getOrigins(record.item).length > 0))) {
                withOrigin++;
            }
            if (ownOrigin) {
                if (isDerived(item)) {
                    derived++;
                    derivedWithMethod += hasMethod(itemRef) ? 1 : 0;
                }
            } else {
                const derivedRecords = records.filter(record => isDerived(record.item));
                if (derivedRecords.length > 0) {
                    derived++;
                    derivedWithMethod += hasMethod(itemRef) || derivedRecords.every(record => hasMethod(record.itemRef)) ? 1 : 0;
                }
            }
        });
    });

    return {
        counts: {
            datasets: Object.keys(mdv.itemGroups).length,
            variables,
            codeLists: Object.keys(mdv.codeLists).length,
            // Documents of the MetaDataVersion; the data files of the datasets are not included
            documents: Object.keys(mdv.leafs || {}).length,
        },
        completeness: {
            labelled: { done: labelled, total: variables },
            origin: { done: withOrigin, total: variables },
            method: { done: derivedWithMethod, total: derived },
        },
    };
};

export default getDefineOverview;
