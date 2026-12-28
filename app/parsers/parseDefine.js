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

// @ts-check
import def from 'core/defineStructure.js';
import getOid from 'utils/getOid.js';
import getModelFromStandard from 'utils/getModelFromStandard.js';
import {
    removeNamespace,
    populateValueListSources,
    convertAttrsToLCC,
    getListOfSourceIds,
    populateItemGroupOidInWhereClause,
} from 'parsers/parseUtils.js';
import {
    parseArm,
    parseTranslatedText,
    parseDocument,
    parseDocumentCollection,
} from 'parsers/parseArm.js';

/** @import * as T from '../core/defineTypes' */
/** @import * as Raw from './rawTypes' */
/** @typedef {T.ItemRef & { orderNumber?: number, keySequence?: number }} ParsedItemRef */

// Parse functions
/**
 * @param {Raw.Leaf[] | undefined} leafsRaw
 * @param {Partial<T.MetaDataVersion>} [mdv]
 */
function parseLeafs (leafsRaw, mdv) {
    /** @type {T.ByOid<T.Leaf>} */
    let leafs = {};
    // No leafs in the data
    if (leafsRaw === undefined) {
        return leafs;
    }
    leafsRaw.forEach(function (leafRaw) {
        // If it is a blank leaf, skip it
        if (!leafRaw.hasOwnProperty('$')) {
            return;
        }
        // If the file has PDF extension, set the corresponding class
        let isPdf = false;
        const attrs = leafRaw.$ || {};
        if (/.pdf\s*$/i.test(/** @type {string} */ (attrs.href))) {
            isPdf = true;
        }

        let type = 'other';
        if (mdv !== undefined) {
            const id = /** @type {string} */ (attrs.id);
            if (mdv.hasOwnProperty('supplementalDoc') && /** @type {T.DocumentCollection} */ (mdv.supplementalDoc).hasOwnProperty(id)) {
                type = 'supplementalDoc';
            } else if (mdv.hasOwnProperty('annotatedCrf') && /** @type {T.DocumentCollection} */ (mdv.annotatedCrf).hasOwnProperty(id)) {
                type = 'annotatedCrf';
            }
        }

        let leaf = new def.Leaf({
            id: attrs.id,
            href: attrs.href,
            title: (leafRaw.title || [])[0],
            isPdf: isPdf,
            type,
        });
        leafs[/** @type {string} */ (leaf.id)] = leaf;
    });

    return leafs;
}

// Contexts of the aliases which the editor shows: C-code and description of the parent domain
const usedContexts = ['nci:ExtCodeID', 'DomainDescription'];

/**
 * The alias which the editor uses, and the rest which it only keeps
 * @param {Raw.Alias[]} aliasRaw
 */
function parseAliases (aliasRaw) {
    const aliases = aliasRaw.map(({ $: attrs = {} }) => new def.Alias({ name: attrs.name, context: attrs.context }));
    const alias = aliases.find(({ context }) => usedContexts.includes(context || '')) || aliases[0];
    const otherAliases = aliases.filter(item => item !== alias);
    return { alias, otherAliases: otherAliases.length > 0 ? otherAliases : undefined };
}

/**
 * The language of the texts which the editor shows, blank if there are several
 * @param {unknown} raw parsed XML
 */
function getLanguage (raw) {
    /** @type {Set<string>} */
    const languages = new Set();
    const collect = (/** @type {any} */ element) => {
        if (element === null || typeof element !== 'object') {
            return;
        }
        if (Array.isArray(element.translatedText)) {
            languages.add(element.translatedText[0]?.$?.lang || 'en');
        } else {
            Object.values(element).forEach(collect);
        }
    };
    collect(raw);
    return languages.size > 1 ? '' : [...languages][0];
}

/**
 * @param {Raw.CommentDef[] | undefined} commentsRaw
 * @param {T.MetaDataVersion} mdv
 */
function parseComments (commentsRaw, mdv) {
    /** @type {T.ByOid<T.Comment>} */
    let comments = {};
    if (commentsRaw === undefined) {
        return comments;
    }

    commentsRaw.forEach(function (commentRaw) {
        const oid = commentRaw.$.oid;
        let comment = new def.Comment({ oid });
        (commentRaw.description || []).forEach(function (item) {
            comment.addDescription(parseTranslatedText(item));
        });
        if (commentRaw.documentRef !== undefined) {
            commentRaw.documentRef.forEach(function (item) {
                comment.addDocument(parseDocument(item));
            });
        }
        // Connect comment to its sources
        comment.sources = {
            itemDefs: getListOfSourceIds(mdv.itemDefs, 'commentOid', oid),
            itemGroups: getListOfSourceIds(mdv.itemGroups, 'commentOid', oid),
            whereClauses: getListOfSourceIds(mdv.whereClauses, 'commentOid', oid),
            codeLists: getListOfSourceIds(mdv.codeLists, 'commentOid', oid),
            analysisResults: mdv.hasOwnProperty('analysisResultDisplays') ? getListOfSourceIds(mdv.analysisResultDisplays.analysisResults, 'analysisDatasetsCommentOid', oid) : [],
            // Always empty: parseMetaDataVersion has not set commentOid yet
            metaDataVersion: mdv.commentOid === oid ? [mdv.oid] : [],
        };
        comments[oid] = comment;
    });

    return comments;
}

/**
 * @param {Raw.MetaDataVersion} standardsRaw
 * @param {string | undefined} defineVersion
 */
function parseStandards (standardsRaw, defineVersion) {
    /** @type {T.ByOid<T.Standard>} */
    let standards = {};
    if (defineVersion === '2.0.0') {
        /** @type {Partial<T.Standard>} */
        let args = {
            name: standardsRaw.$.standardName,
            version: standardsRaw.$.standardVersion,
            isDefault: 'Yes'
        };
        // Try to parse type from the standard name (if ends with IG or -IG)
        if (/-?IG$/.test(/** @type {string} */ (args.name))) {
            args.type = 'IG';
        }
        let standard = new def.Standard(args);

        standards[standard.oid] = standard;
    }

    return standards;
}

/**
 * @param {Raw.MethodDef[] | undefined} methodsRaw
 * @param {T.MetaDataVersion} mdv
 */
function parseMethods (methodsRaw, mdv) {
    /** @type {T.ByOid<T.Method>} */
    let methods = {};
    if (methodsRaw === undefined) {
        return methods;
    }
    methodsRaw.forEach(function (methodRaw) {
        let method = new def.Method(
            {
                oid: methodRaw.$.oid,
                name: methodRaw.$.name,
                type: methodRaw.$.type
            }
        );
        (methodRaw.description || []).forEach(function (item) {
            method.addDescription(parseTranslatedText(item));
        });
        if (methodRaw.documentRef !== undefined) {
            methodRaw.documentRef.forEach(function (item) {
                method.addDocument(parseDocument(item));
            });
        }
        if (methodRaw.formalExpression !== undefined) {
            methodRaw.formalExpression.forEach(function (item) {
                // Without attributes the element is only its text
                method.addFormalExpression(new def.FormalExpression(
                    typeof item === 'string'
                        ? { value: item }
                        : { context: (item.$ || {}).context, value: item._ || '' }
                ));
            });
        }
        // Connect method to its sources
        /** @type {T.MethodSources} */
        let sources = {
            itemGroups: {},
            valueLists: {},
        };
        Object.keys(mdv.itemGroups).forEach(itemGroupOid => {
            Object.keys(mdv.itemGroups[itemGroupOid].itemRefs).forEach(itemRefOid => {
                if (mdv.itemGroups[itemGroupOid].itemRefs[itemRefOid].methodOid === method.oid) {
                    if (sources.itemGroups[itemGroupOid] === undefined) {
                        sources.itemGroups[itemGroupOid] = [itemRefOid];
                    } else {
                        sources.itemGroups[itemGroupOid].push(itemRefOid);
                    }
                }
            });
        });

        Object.keys(mdv.valueLists).forEach(valueListOid => {
            Object.keys(mdv.valueLists[valueListOid].itemRefs).forEach(itemRefOid => {
                if (mdv.valueLists[valueListOid].itemRefs[itemRefOid].methodOid === method.oid) {
                    if (sources.valueLists[valueListOid] === undefined) {
                        sources.valueLists[valueListOid] = [itemRefOid];
                    } else {
                        sources.valueLists[valueListOid].push(itemRefOid);
                    }
                }
            });
        });

        method.sources = sources;
        methods[methodRaw.$.oid] = method;
    });

    return methods;
}

/**
 * @param {Raw.CodeList[] | undefined} codeListsRaw
 * @param {T.MetaDataVersion} mdv
 */
function parseCodelists (codeListsRaw, mdv) {
    /** @type {T.ByOid<T.CodeList>} */
    let codeLists = {};
    if (codeListsRaw === undefined) {
        return codeLists;
    }

    codeListsRaw.forEach(function (codeListRaw) {
        // A blank element
        if (codeListRaw.$ === undefined) {
            return;
        }
        let args = codeListRaw.$;
        if (codeListRaw.alias !== undefined) {
            Object.assign(args, parseAliases(codeListRaw.alias));
        }
        if (codeListRaw.hasOwnProperty('codeListItem')) {
            args.codeListType = 'decoded';
        } else if (codeListRaw.hasOwnProperty('enumeratedItem')) {
            args.codeListType = 'enumerated';
        } else if (codeListRaw.hasOwnProperty('externalCodeList')) {
            args.codeListType = 'external';
        } else {
            // CodeList type cannot be blank, therefor it is defaulted to decoded
            args.codeListType = 'decoded';
        }
        // Rename some of the properties to match class definitions
        if (args.hasOwnProperty('sASFormatName')) {
            args['formatName'] = args['sASFormatName'];
            delete args['sASFormatName'];
        }
        let codeList = new def.CodeList(args);
        (codeListRaw.description || []).forEach(item => codeList.addDescription(parseTranslatedText(item)));

        /** @type {Record<string, number>} */
        let itemOrderRaw = {};

        if (codeListRaw.codeListItem !== undefined) {
            // Parse coded items
            codeListRaw.codeListItem.forEach(function (item, index) {
                const attrs = item.$ || {};
                // CodedValue is required, but can be blank
                let codeListItem = new def.CodeListItem({ ...attrs, codedValue: attrs.codedValue || '' });
                if (item.alias !== undefined) {
                    Object.assign(codeListItem, parseAliases(item.alias));
                }
                (item.decode || []).forEach(function (item) {
                    codeListItem.addDecode(parseTranslatedText(item));
                });
                let oid = codeList.addCodeListItem(codeListItem);

                if (Number(attrs.orderNumber) >= 1) {
                    itemOrderRaw[oid] = Number(attrs.orderNumber);
                } else {
                    itemOrderRaw[oid] = -1 / index;
                }
            });
        } else if (codeListRaw.enumeratedItem !== undefined) {
            // Parse enumerated items
            codeListRaw.enumeratedItem.forEach(function (item, index) {
                const attrs = item.$ || {};
                let enumeratedItem = new def.EnumeratedItem({ ...attrs, codedValue: attrs.codedValue || '' });
                if (item.alias !== undefined) {
                    Object.assign(enumeratedItem, parseAliases(item.alias));
                }
                let oid = codeList.addEnumeratedItem(enumeratedItem);

                if (Number(attrs.orderNumber) >= 1) {
                    itemOrderRaw[oid] = Number(attrs.orderNumber);
                } else {
                    itemOrderRaw[oid] = -1 / (index + 1);
                }
            });
        }

        // Comparing to Define-XML structure, order of codelist items is stored in an array of IDs
        let itemOrder = Object.keys(itemOrderRaw).sort((itemOid1, itemOid2) => {
            if (itemOrderRaw[itemOid1] < itemOrderRaw[itemOid2]) {
                return -1;
            } else {
                return 1;
            }
        });

        codeList.itemOrder = itemOrder;

        // Parse external codelists
        if (codeListRaw.externalCodeList !== undefined) {
            codeList.setExternalCodeList(new def.ExternalCodeList(codeListRaw.externalCodeList[0].$));
        }

        // Connect codeList to its sources
        /** @type {string[]} */
        let sources = [];
        Object.keys(mdv.itemDefs).forEach(itemDefOid => {
            if (mdv.itemDefs[itemDefOid].codeListOid === codeList.oid) {
                sources.push(itemDefOid);
            }
        });

        codeList.sources = {
            itemDefs: sources,
        };
        codeLists[codeList.oid] = codeList;
    });

    return codeLists;
}

/**
 * @param {Raw.WhereClauseDef[] | undefined} whereClausesRaw
 * @param {T.MetaDataVersion} mdv
 */
function parseWhereClauses (whereClausesRaw, mdv) {
    /** @type {T.ByOid<T.WhereClause>} */
    let whereClauses = {};
    if (whereClausesRaw === undefined) {
        return whereClauses;
    }
    whereClausesRaw.forEach(function (whereClauseRaw) {
        // A blank element
        if (whereClauseRaw.$ === undefined) {
            return;
        }
        let whereClause = new def.WhereClause(whereClauseRaw.$);

        (whereClauseRaw.rangeCheck || []).forEach(function (item) {
            /** @type {string[]} */
            let checkValues = [];
            (item.checkValue || []).forEach(function (item) {
                checkValues.push(item);
            });
            whereClause.addRangeCheck(new def.RangeCheck(
                {
                    comparator: item.$.comparator,
                    softHard: item.$.softHard,
                    itemOid: item.$.itemOid,
                    checkValues: checkValues
                }
            ));
        });
        // Connect whereClause to its sources
        /** @type {string[]} */
        let valueLists = [];
        Object.keys(mdv.valueLists).forEach(valueListOid => {
            if (getListOfSourceIds(mdv.valueLists[valueListOid].itemRefs, 'whereClauseOid', whereClause.oid).length > 0) {
                valueLists.push(valueListOid);
            }
        });
        /** @type {T.ByOid<string[]>} */
        let analysisResults = {};
        if (mdv.analysisResultDisplays !== undefined) {
            Object.values(/** @type {T.AnalysisResultDisplays} */ (mdv.analysisResultDisplays).analysisResults).forEach(analysisResult => {
                Object.values(analysisResult.analysisDatasets).forEach(dataset => {
                    if (dataset.whereClauseOid === whereClause.oid) {
                        const resultOid = /** @type {string} */ (analysisResult.oid);
                        const itemGroupOid = /** @type {string} */ (dataset.itemGroupOid);
                        if (analysisResults.hasOwnProperty(resultOid)) {
                            analysisResults[resultOid].push(itemGroupOid);
                        } else {
                            analysisResults[resultOid] = [itemGroupOid];
                        }
                    }
                });
            });
        }
        whereClause.sources = { valueLists, analysisResults };
        whereClauses[whereClause.oid] = whereClause;
    });

    return whereClauses;
}
/**
 * @param {Raw.Origin[]} originsRaw
 * @param {T.MetaDataVersion} mdv
 */
function parseOrigins (originsRaw, mdv) {
    /** @type {T.Origin[]} */
    let origins = [];
    originsRaw.forEach(function (originRaw) {
        const attrs = originRaw.$ || {};
        let origin = new def.Origin({
            type: attrs.type,
            source: attrs.source
        });
        if (originRaw.description !== undefined) {
            originRaw.description.forEach(function (item) {
                origin.addDescription(parseTranslatedText(item));
            });
        }
        if (originRaw.documentRef !== undefined) {
            originRaw.documentRef.forEach(function (item) {
                origin.addDocument(parseDocument(item));
            });
        }
        origins.push(origin);
    });

    return origins;
}

/**
 * @param {Raw.ItemDef[] | undefined} itemDefsRaw
 * @param {T.MetaDataVersion} mdv
 */
function parseItemDefs (itemDefsRaw, mdv) {
    /** @type {T.ByOid<T.ItemDef>} */
    let itemDefs = {};
    if (itemDefsRaw === undefined) {
        return itemDefs;
    }
    itemDefsRaw.forEach(function (itemDefRaw) {
        let args = itemDefRaw.$;
        // A blank element, which createDefine writes if there are no variables
        if (args === undefined) {
            return;
        }
        if (itemDefRaw.codeListRef !== undefined) {
            args.codeListOid = itemDefRaw.codeListRef[0].$.codeListOid;
        }
        if (itemDefRaw.alias !== undefined) {
            // The editor does not use aliases of variables
            const { alias, otherAliases = [] } = parseAliases(itemDefRaw.alias);
            args.otherAliases = [alias, ...otherAliases];
        }
        if (itemDefRaw.origin !== undefined) {
            args.origins = parseOrigins(itemDefRaw.origin, mdv);
        }
        if (itemDefRaw.valueListRef !== undefined) {
            args.valueListOid = itemDefRaw.valueListRef[0].$.valueListOid;
        }
        // Rename some of the properties to match class definitions
        args['fieldName'] = args['sASFieldName'];
        delete args['sASFieldName'];
        args['fractionDigits'] = args['significantDigits'];
        delete args['significantDigits'];

        // Create the itemDef
        let itemDef = new def.ItemDef(args);

        // Connect itemDef to its sources
        /** @type {string[]} */
        let itemGroupSources = [];
        Object.keys(mdv.itemGroups).forEach(itemGroupOid => {
            Object.keys(mdv.itemGroups[itemGroupOid].itemRefs).forEach(itemRefOid => {
                if (mdv.itemGroups[itemGroupOid].itemRefs[itemRefOid].itemOid === itemDef.oid) {
                    itemGroupSources.push(itemGroupOid);
                }
            });
        });

        /** @type {string[]} */
        let valueListSources = [];
        Object.keys(mdv.valueLists).forEach(valueListOid => {
            Object.keys(mdv.valueLists[valueListOid].itemRefs).forEach(itemRefOid => {
                if (mdv.valueLists[valueListOid].itemRefs[itemRefOid].itemOid === itemDef.oid) {
                    valueListSources.push(valueListOid);
                }
            });
        });

        itemDef.sources = {
            itemGroups: itemGroupSources,
            valueLists: valueListSources,
        };

        if (itemDefRaw.description !== undefined) {
            itemDefRaw.description.forEach(function (item) {
                itemDef.addDescription(parseTranslatedText(item));
            });
        }

        itemDefs[itemDef.oid] = itemDef;
    });

    return itemDefs;
}

/**
 * @param {Raw.ItemRef} itemRefRaw
 * @param {string} oid
 * @param {T.MetaDataVersion} mdv
 * @returns {ParsedItemRef}
 */
function parseItemRef (itemRefRaw, oid, mdv) {
    let args = itemRefRaw.$;
    args.oid = oid;
    if (itemRefRaw.whereClauseRef !== undefined) {
        args.whereClauseOid = itemRefRaw.whereClauseRef[0].$.whereClauseOid;
    }

    return new def.ItemRef(args);
}

/**
 * @param {Raw.ItemGroupDef[] | undefined} itemGroupsRaw
 * @param {T.MetaDataVersion} mdv
 */
function parseItemGroups (itemGroupsRaw, mdv) {
    /** @type {T.ByOid<T.ItemGroup>} */
    let itemGroups = {};
    if (itemGroupsRaw === undefined) {
        return itemGroups;
    }

    itemGroupsRaw.forEach(function (itemGroupRaw, index) {
        let args = itemGroupRaw.$;
        // A blank element, which createDefine writes if there are no datasets
        if (args === undefined) {
            return;
        }

        if (args.hasOwnProperty('sASDatasetName')) {
            args.datasetName = args['sASDatasetName'];
            delete args['sASDatasetName'];
        }
        if (args.hasOwnProperty('class')) {
            args.datasetClass = new def.DatasetClass({ name: args['class'] });
            delete args['class'];
        }
        if (itemGroupRaw.alias !== undefined) {
            Object.assign(args, parseAliases(itemGroupRaw.alias));
        }
        if (itemGroupRaw.leaf !== undefined) {
            // Only one leaf is possible per domain -> take the first
            let leafs = parseLeafs(itemGroupRaw.leaf);
            args.leaf = leafs[Object.keys(leafs)[0]];
        }
        // ItemRefs are stored as an object instead of an array
        /** @type {T.ByOid<ParsedItemRef>} */
        let itemRefs = {};
        (itemGroupRaw.itemRef || []).forEach(function (item) {
            if (!item) {
                return;
            }
            let oid = getOid('ItemRef', Object.keys(itemRefs));
            itemRefs[oid] = parseItemRef(item, oid, mdv);
            if (item.$.orderNumber) {
                itemRefs[oid].orderNumber = Number(item.$.orderNumber);
            } else {
                itemRefs[oid].orderNumber = -1 / index;
            }
            if (item.$.keySequence) {
                itemRefs[oid].keySequence = Number(item.$.keySequence);
            }
        });
        // Comparing to Define-XML structure, order of itemRefs is stored in an array of IDs
        let itemRefOrder = Object.keys(itemRefs).sort((itemRefOid1, itemRefOid2) => {
            if (/** @type {number} */ (itemRefs[itemRefOid1].orderNumber) < /** @type {number} */ (itemRefs[itemRefOid2].orderNumber)) {
                return -1;
            } else {
                return 1;
            }
        });
        // Order of keys is also stored in a separate array;
        let keyOrder = Object.keys(itemRefs)
            .filter(itemRefOid => (itemRefs[itemRefOid].keySequence !== undefined))
            .sort((itemRefOid1, itemRefOid2) => {
                if (/** @type {number} */ (itemRefs[itemRefOid1].keySequence) < /** @type {number} */ (itemRefs[itemRefOid2].keySequence)) {
                    return -1;
                } else {
                    return 1;
                }
            });
        // Delete itemRef orderNumber/keySequence as they are not used;
        Object.keys(itemRefs).forEach(itemRefOid => {
            delete itemRefs[itemRefOid].orderNumber;
            delete itemRefs[itemRefOid].keySequence;
        });

        args.itemRefs = itemRefs;
        args.itemRefOrder = itemRefOrder;
        args.keyOrder = keyOrder;

        let itemGroup = new def.ItemGroup(args);

        (itemGroupRaw.description || []).forEach(function (item) {
            itemGroup.addDescription(parseTranslatedText(item));
        });

        itemGroups[itemGroup.oid] = itemGroup;
    });

    return itemGroups;
}

/**
 * @param {Raw.ValueListDef[] | undefined} valueListsRaw
 * @param {T.MetaDataVersion} mdv
 */
function parseValueLists (valueListsRaw, mdv) {
    /** @type {T.ByOid<T.ValueList>} */
    let valueLists = {};
    if (valueListsRaw === undefined) {
        return valueLists;
    }

    valueListsRaw.forEach(function (valueListRaw) {
        let args = valueListRaw.$;
        // ItemRefs are stored as an object instead of an array
        /** @type {T.ByOid<ParsedItemRef>} */
        let itemRefs = {};
        (valueListRaw.itemRef || []).forEach(function (item, index) {
            // A blank element, which createDefine writes for an empty value list
            if (!item) {
                return;
            }
            let oid = getOid('ItemRef', Object.keys(itemRefs));
            itemRefs[oid] = parseItemRef(item, oid, mdv);
            if (item.$.orderNumber) {
                itemRefs[oid].orderNumber = Number(item.$.orderNumber);
            } else {
                itemRefs[oid].orderNumber = -1 / index;
            }
            if (item.$.keySequence) {
                itemRefs[oid].keySequence = Number(item.$.keySequence);
            }
        });
        // Comparing to Define-XML structure, order of itemRefs is stored in an array of IDs
        let itemRefOrder = Object.keys(itemRefs).sort((itemRefOid1, itemRefOid2) => {
            if (/** @type {number} */ (itemRefs[itemRefOid1].orderNumber) < /** @type {number} */ (itemRefs[itemRefOid2].orderNumber)) {
                return -1;
            } else {
                return 1;
            }
        });
        // Order of keys is also stored in a separate array;
        let keyOrder = Object.keys(itemRefs)
            .filter(itemRefOid => (itemRefs[itemRefOid].keySequence !== undefined))
            .sort((itemRefOid1, itemRefOid2) => {
                if (/** @type {number} */ (itemRefs[itemRefOid1].keySequence) < /** @type {number} */ (itemRefs[itemRefOid2].keySequence)) {
                    return -1;
                } else {
                    return 1;
                }
            });
        // Delete itemRef orderNumber/keySequence as they are not used;
        Object.keys(itemRefs).forEach(itemRefOid => {
            delete itemRefs[itemRefOid].orderNumber;
            delete itemRefs[itemRefOid].keySequence;
        });

        args.itemRefs = itemRefs;
        args.itemRefOrder = itemRefOrder;
        args.keyOrder = keyOrder;

        let valueList = new def.ValueList(args);

        if (valueListRaw.description !== undefined) {
            valueListRaw.description.forEach(function (item) {
                valueList.addDescription(parseTranslatedText(item));
            });
        }

        valueLists[valueList.oid] = valueList;
    });

    return valueLists;
}

/**
 * @param {Raw.MetaDataVersion} metadataRaw
 */
function parseMetaDataVersion (metadataRaw) {
    // Parse the MetadataVersion element
    let defineVersion = metadataRaw.$.defineVersion;

    // Filled step by step, in the order in which the parts need each other
    const mdv = /** @type {T.MetaDataVersion} */ ({});
    mdv.standards = parseStandards(metadataRaw, defineVersion);

    if (metadataRaw.annotatedCrf !== undefined) {
        mdv.annotatedCrf = parseDocumentCollection(metadataRaw.annotatedCrf);
    }

    if (metadataRaw.supplementalDoc !== undefined) {
        mdv.supplementalDoc = parseDocumentCollection(metadataRaw.supplementalDoc);
    }

    if (metadataRaw.analysisResultDisplays !== undefined) {
        mdv.analysisResultDisplays = parseArm(metadataRaw.analysisResultDisplays);
    }

    mdv.leafs = parseLeafs(metadataRaw.leaf, mdv);
    mdv.valueLists = parseValueLists(metadataRaw.valueListDef, mdv);
    mdv.whereClauses = parseWhereClauses(metadataRaw.whereClauseDef, mdv);
    mdv.itemGroups = parseItemGroups(metadataRaw.itemGroupDef, mdv);

    mdv.itemDefs = parseItemDefs(metadataRaw.itemDef, mdv);
    // Connect ItemDefs to VLM
    Object.keys(mdv.itemDefs).forEach(function (parentItemDefOid) {
        if (mdv.itemDefs[parentItemDefOid].valueListOid !== undefined) {
            let valueListOid = /** @type {string} */ (mdv.itemDefs[parentItemDefOid].valueListOid);
            if (mdv.valueLists.hasOwnProperty(valueListOid)) {
                Object.keys(mdv.valueLists[valueListOid].itemRefs).forEach(itemRefOid => {
                    let itemOid = mdv.valueLists[valueListOid].itemRefs[itemRefOid].itemOid;
                    mdv.itemDefs[/** @type {string} */ (itemOid)].parentItemDefOid = parentItemDefOid;
                });
            }
        }
    });
    // Connect valueLists to ItemDefs
    populateValueListSources(mdv.valueLists, mdv.itemDefs);

    mdv.codeLists = parseCodelists(metadataRaw.codeList, mdv);
    mdv.methods = parseMethods(metadataRaw.methodDef, mdv);
    mdv.comments = parseComments(metadataRaw.commentDef, mdv);

    // Add itemGroupOid link in where clauses
    populateItemGroupOidInWhereClause(mdv);

    // Add itemGroupOrder, codeListOrder, ... - not part of Define, but is required to properly sort datasets, codeLists and etc.;
    mdv.order = {
        itemGroupOrder: Object.keys(mdv.itemGroups),
        codeListOrder: Object.keys(mdv.codeLists),
        leafOrder: Object.keys(mdv.leafs),
        standardOrder: Object.keys(mdv.standards),
    };

    /** @type {Partial<T.MetaDataVersion> & { standards: T.ByOid<T.Standard> }} */
    let args = {
        oid: metadataRaw.$.oid,
        name: metadataRaw.$.name,
        description: metadataRaw.$.description,
        defineVersion: metadataRaw.$.defineVersion,
        commentOid: metadataRaw.$.commentOid,
        standards: mdv.standards,
        analysisResultDisplays: mdv.analysisResultDisplays,
        annotatedCrf: mdv.annotatedCrf,
        supplementalDoc: mdv.supplementalDoc,
        valueLists: mdv.valueLists,
        whereClauses: mdv.whereClauses,
        itemGroups: mdv.itemGroups,
        itemDefs: mdv.itemDefs,
        codeLists: mdv.codeLists,
        methods: mdv.methods,
        comments: mdv.comments,
        leafs: mdv.leafs,
        order: mdv.order,
        lang: getLanguage(metadataRaw),
    };

    // Obtain CDISC model of the study from the default standard
    Object.keys(args.standards).forEach((standardOid) => {
        if (args.standards[standardOid].isDefault === 'Yes') {
            args.model = getModelFromStandard(/** @type {string} */ (args.standards[standardOid].name));
            if (args.model === undefined) {
                // TODO: Throw an exception if the model is not determined
            }
        }
    });

    let metaDataVersion = new def.MetaDataVersion(args);

    return metaDataVersion;
}

/**
 * @param {Raw.GlobalVariables} globalVariablesRaw
 */
function parseGlobalVariables (globalVariablesRaw) {
    /** @type {Record<string, string>} */
    let args = {};

    for (let glVar in globalVariablesRaw) {
        if (globalVariablesRaw.hasOwnProperty(glVar)) {
            args[glVar] = /** @type {string[]} */ (globalVariablesRaw[/** @type {keyof Raw.GlobalVariables} */ (glVar)])[0];
        }
    }

    return new def.GlobalVariables(args);
}

/**
 * @param {Raw.Study} studyRaw
 */
function parseStudy (studyRaw) {
    let args = studyRaw.$;

    args.metaDataVersion = parseMetaDataVersion(studyRaw.metaDataVersion[0]);
    args.globalVariables = parseGlobalVariables(studyRaw.globalVariables[0]);

    return new def.Study(args);
}

/**
 * @param {Raw.Odm} odmRaw
 * @param {string | undefined} stylesheetLocation
 */
function parseOdm (odmRaw, stylesheetLocation) {
    let args = /** @type {Partial<T.Odm>} */ (odmRaw.$);
    args.stylesheetLocation = stylesheetLocation;

    args.study = parseStudy(odmRaw.study[0]);

    return new def.Odm(args);
}

/**
 * @param {Raw.Xml} parsedXml
 */
function parseDefine (parsedXml) {
    removeNamespace(parsedXml.data);
    convertAttrsToLCC(parsedXml.data);

    // Parse Study
    let odm = parseOdm(parsedXml.data.odm, parsedXml.stylesheetLocation);

    return odm;
}

export default parseDefine;
