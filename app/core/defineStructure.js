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
import getOid from 'utils/getOid.js';

/** @import * as T from './defineTypes' */

/** @implements {T.ExternalCodeList} */
class ExternalCodeList {
    /** @param {Partial<T.ExternalCodeList>} [args] */
    constructor ({ dictionary, version, ref, href } = {}) {
        this.dictionary = dictionary;
        this.version = version;
        this.ref = ref;
        this.href = href;
    }
}

/** @implements {T.Alias} */
class Alias {
    /** @param {Partial<T.Alias>} [args] */
    constructor ({ name, context } = {}) {
        this.name = name;
        this.context = context;
    }
    clone () {
        return new Alias(this);
    }
}

/** @implements {T.TranslatedText} */
class TranslatedText {
    /** @param {Partial<T.TranslatedText>} [args] */
    constructor ({ lang = 'en', value = '' } = {}) {
        this.lang = lang;
        this.value = value;
    }
    clone () {
        return new TranslatedText(this);
    }
}

/** @implements {T.Leaf} */
class Leaf {
    /** @param {Partial<T.Leaf>} [args] */
    constructor ({ id, href, title, isPdf, type } = {}) {
        this.id = id;
        this.href = href;
        this.title = title;
        // Non-define XML properties
        this.isPdf = isPdf;
        this.type = type;
    }
    clone () {
        return new Leaf(this);
    }
}

/** @implements {T.PdfPageRef} */
class PdfPageRef {
    /** @param {Partial<T.PdfPageRef>} [args] */
    constructor ({ type, pageRefs, firstPage, lastPage, title } = {}) {
        this.type = type;
        this.pageRefs = pageRefs;
        this.firstPage = firstPage;
        this.lastPage = lastPage;
        this.title = title; // 2.1D
    }
    clone () {
        return new PdfPageRef(this);
    }
}

/** @implements {T.Document} */
class Document {
    /** @param {Partial<T.Document>} [args] */
    constructor ({ leafId, pdfPageRefs = [] } = {}) {
        this.leafId = leafId;
        this.pdfPageRefs = pdfPageRefs;
    }
    /** @param {T.PdfPageRef} [pdfPageRef] */
    addPdfPageRef (pdfPageRef) {
        if (pdfPageRef === undefined) {
            this.pdfPageRefs.push(new PdfPageRef());
        } else {
            this.pdfPageRefs.push(pdfPageRef);
        }
        // Return index of the added element
        return this.pdfPageRefs.length - 1;
    }
    clone () {
        let pdfPageRefs = /** @type {PdfPageRef[]} */ (this.pdfPageRefs).map(pdfPageRef => pdfPageRef.clone());
        return new Document({ leafId: this.leafId, pdfPageRefs: pdfPageRefs });
    }
}

// The properties belong to the subclasses: a field here would add them to every object
class BasicFunctions {
    /**
     * @this {{ descriptions: T.TranslatedText[] }}
     * @param {T.TranslatedText} [description]
     */
    addDescription (description) {
        if (description === undefined) {
            this.descriptions.push(new TranslatedText({ value: '' }));
        } else {
            this.descriptions.push(description);
        }
    }
    /**
     * @this {{ descriptions: T.TranslatedText[] }}
     * @param {string} [language]
     */
    getDescription (language) {
        if (this.descriptions.length === 1) {
            return this.descriptions[0].value;
        } else {
            return '';
        }
    }
    /**
     * @this {{ descriptions: T.TranslatedText[] }}
     * @param {string} value
     * @param {string} [language]
     */
    setDescription (value, language = 'en') {
        let updatedFlag = false;
        // No description yet
        if (this.descriptions.length === 0) {
            this.descriptions.push(
                new TranslatedText({ lang: language, value: value })
            );
            updatedFlag = true;
        } else {
            // Search for a description with a specific language and update it
            this.descriptions.forEach((description, index) => {
                if (description.lang === language) {
                    this.descriptions[index] = new TranslatedText({
                        lang: language,
                        value: value
                    });
                    updatedFlag = true;
                }
            });
        }
        // The editor shows and changes the only description, whatever its language is
        if (updatedFlag === false && this.descriptions.length === 1 && language === 'en') {
            this.descriptions[0] = new TranslatedText({ lang: this.descriptions[0].lang, value: value });
        }
    }
    /**
     * @this {{ documents?: T.Document[] }}
     * @param {T.Document} [document]
     */
    addDocument (document) {
        if (this.hasOwnProperty('documents')) {
            const documents = /** @type {T.Document[]} */ (this.documents);
            if (document === undefined) {
                documents.push(new Document());
            } else {
                documents.push(document);
            }
        }
    }
}

/** @implements {T.Origin} */
class Origin extends BasicFunctions {
    /** @param {Partial<T.Origin>} [args] */
    constructor ({ type, source, descriptions = [], documents = [] } = {}) {
        super();
        this.type = type;
        this.source = source; // 2.1D
        this.descriptions = descriptions;
        this.documents = documents;
    }
    clone () {
        let descriptions = /** @type {TranslatedText[]} */ (this.descriptions).map(description =>
            description.clone()
        );
        let documents = /** @type {Document[]} */ (this.documents).map(document => document.clone());
        return new Origin({
            type: this.type,
            source: this.source,
            descriptions: descriptions,
            documents: documents
        });
    }
}

/** @implements {T.WhereClause} */
class WhereClause {
    /** @param {Partial<T.WhereClause>} [args] */
    constructor ({ oid, commentOid, sources, rangeChecks = [] } = {}) {
        this.oid = oid || getOid('WhereClause');
        this.commentOid = commentOid;
        this.rangeChecks = rangeChecks;
        // List of ItemGroups/itemRefs from which the whereClause is linked
        if (sources !== undefined) {
            this.sources = sources;
        } else {
            this.sources = {
                valueLists: [],
                analysisResults: {},
            };
        }
    }
    /** @param {T.RangeCheck} rangeCheck */
    addRangeCheck (rangeCheck) {
        this.rangeChecks.push(rangeCheck);
    }
    clone () {
        return new WhereClause({
            oid: this.oid,
            commentOid: this.commentOid,
            rangeChecks: this.rangeChecks
        });
    }
    /** @param {T.MetaDataVersion} [mdv] required: there is no text without the names */
    toString (mdv) {
        return this.rangeChecks
            .map(rangeCheck => /** @type {RangeCheck} */ (rangeCheck).toString(mdv))
            .join(' AND ');
    }
}

/** @implements {T.RangeCheck} */
class RangeCheck {
    /** @param {Partial<T.RangeCheck>} [args] */
    constructor ({
        comparator,
        softHard = 'Soft',
        itemOid,
        checkValues = [],
        itemGroupOid
    } = {}) {
        this.comparator = comparator;
        this.softHard = softHard;
        this.itemOid = itemOid;
        this.checkValues = checkValues;
        // Non-define XML properties
        this.itemGroupOid = itemGroupOid;
    }
    /** @param {string} value */
    addCheckValue (value) {
        this.checkValues.push(value);
    }
    clone () {
        return new RangeCheck({
            comparator: this.comparator,
            softHard: this.softHard,
            itemOid: this.itemOid,
            checkValues: this.checkValues.slice(),
            itemGroupOid: this.itemGroupOid
        });
    }
    /** @param {T.MetaDataVersion} [mdv] required: there is no text without the names */
    toString (mdv) {
        const { itemDefs, itemGroups } = /** @type {T.MetaDataVersion} */ (mdv);
        /** @param {string} value */
        function surroundWithQuotes (value) {
            if (/'/.test(value) && /"/.test(value) && /\s/.test(value)) {
                // TODO Throw an error -> cannot handle such values at the moment
                return value;
            }
            if (/"/.test(value) && /\s/.test(value)) {
                return "'" + value + "'";
            } else if (/'/.test(value) || /\s/.test(value)) {
                return '"' + value + '"';
            } else {
                return value;
            }
        }
        let result;
        let itemName = itemDefs[/** @type {string} */ (this.itemOid)].name;
        if (this.itemGroupOid !== undefined) {
            let itemGroupName = itemGroups[this.itemGroupOid].name;
            result = itemGroupName + '.' + itemName + ' ' + this.comparator + ' ';
        } else {
            result = itemName + ' ' + this.comparator + ' ';
        }
        if (this.checkValues.length > 0) {
            if (['IN', 'NOTIN'].indexOf(/** @type {string} */ (this.comparator)) >= 0) {
                result +=
          '(' +
          this.checkValues.map(value => surroundWithQuotes(value)).join(', ') +
          ')';
            } else {
                result += surroundWithQuotes(this.checkValues[0]);
            }
        }
        return result;
    }
}

/** @implements {T.CodeList} */
class CodeList extends BasicFunctions {
    /** @param {Partial<T.CodeList>} [args] */
    constructor ({
        oid,
        name,
        dataType,
        standardOid,
        formatName,
        commentOid,
        externalCodeList,
        alias,
        cdiscSubmissionValue,
        linkedCodeListOid,
        codeListType,
        enumeratedItems,
        codeListItems,
        itemOrder = [],
        descriptions = [],
        reviewCommentOids = [],
        sources
    } = {}) {
        super();
        this.oid = oid || getOid('CodeList');
        this.name = name || '';
        this.dataType = dataType;
        this.standardOid = standardOid;
        this.formatName = formatName;
        this.commentOid = commentOid; // 2.1D
        this.externalCodeList = externalCodeList;
        this.alias = alias;
        this.descriptions = descriptions; // 2.1D
        this.enumeratedItems = enumeratedItems;
        if (codeListType === 'enumerated' && enumeratedItems === undefined) {
            this.enumeratedItems = {};
        }
        this.codeListItems = codeListItems;
        if (codeListType === 'decoded' && codeListItems === undefined) {
            this.codeListItems = {};
        }
        this.itemOrder = itemOrder;
        // Non-define XML properties
        this.codeListType = codeListType;
        if (codeListType === undefined) {
            if (this.codeListItems !== undefined) {
                this.codeListType = 'decoded';
            } else if (this.enumeratedItems !== undefined) {
                this.codeListType = 'enumerated';
            } else if (this.externalCodeList !== undefined) {
                this.codeListType = 'external';
            }
        }
        this.linkedCodeListOid = linkedCodeListOid;
        this.cdiscSubmissionValue = cdiscSubmissionValue;
        // List of items from which the codelist is linked
        if (sources !== undefined) {
            this.sources = sources;
        } else {
            this.sources = {
                itemDefs: []
            };
        }
        this.reviewCommentOids = reviewCommentOids;
    }
    /** @param {T.EnumeratedItem} item */
    addEnumeratedItem (item) {
        let oid;
        if (this.enumeratedItems !== undefined) {
            oid = getOid('CodeListItem', Object.keys(this.enumeratedItems));
            this.enumeratedItems[oid] = item;
            this.itemOrder.push(oid);
        } else {
            oid = getOid('CodeListItem');
            this.enumeratedItems = { [oid]: item };
            this.itemOrder.push(oid);
        }
        return oid;
    }
    /** @param {T.CodeListItem} item */
    addCodeListItem (item) {
        let oid;
        if (this.codeListItems !== undefined) {
            oid = getOid('CodeListItem', Object.keys(this.codeListItems));
            this.codeListItems[oid] = item;
            this.itemOrder.push(oid);
        } else {
            oid = getOid('CodeListItem');
            this.codeListItems = { [oid]: item };
            this.itemOrder.push(oid);
        }
        return oid;
    }
    /** @param {T.ExternalCodeList} item */
    setExternalCodeList (item) {
        this.externalCodeList = item;
    }
    getCodeListType () {
        return this.codeListType;
    }
    getMaxLength () {
    // Returns the maximum length among all codedValues
        /** @type {(max: number, value: T.EnumeratedItem) => number} */
        let maxLength;
        /** @param {T.EnumeratedItem} item */
        const codedValue = item => /** @type {string} */ (item.codedValue);
        if (this.dataType === 'float' || this.dataType === 'integer') {
            // For numeric data types count only digits
            maxLength = (max, value) =>
                codedValue(value).replace(/[^\d]/g, '').length > max
                    ? codedValue(value).replace(/[^\d]/g, '').length
                    : max;
        } else {
            maxLength = (max, value) =>
                codedValue(value).length > max ? codedValue(value).length : max;
        }
        if (this.codeListType === 'decoded') {
            const items = /** @type {T.ByOid<T.CodeListItem>} */ (this.codeListItems);
            return Object.keys(items)
                .map(itemOid => items[itemOid])
                .reduce(maxLength, 1);
        } else if (this.codeListType === 'enumerated') {
            const items = /** @type {T.ByOid<T.EnumeratedItem>} */ (this.enumeratedItems);
            return Object.keys(items)
                .map(itemOid => items[itemOid])
                .reduce(maxLength, 1);
        } else {
            return 1;
        }
    }
}

/** @implements {T.EnumeratedItem} */
class EnumeratedItem {
    /** @param {Partial<T.EnumeratedItem>} [args] */
    constructor ({ codedValue, rank, extendedValue, alias } = {}) {
        this.codedValue = codedValue;
        this.rank = rank;
        this.extendedValue = extendedValue;
        this.alias = alias;
    }
}

/** @implements {T.CodeListItem} */
class CodeListItem extends EnumeratedItem {
    /** @param {Partial<T.CodeListItem>} [args] */
    constructor ({
        codedValue,
        rank,
        extendedValue,
        alias,
        decodes = []
    } = {}) {
        super({
            codedValue: codedValue,
            rank: rank,
            extendedValue: extendedValue,
            alias: alias
        });
        this.decodes = decodes;
    }
    /** @param {T.TranslatedText} decode */
    setDecode (decode) {
        this.decodes = [decode];
    }
    /** @param {T.TranslatedText} decode */
    addDecode (decode) {
        this.decodes.push(decode);
    }
    /** @param {string} [language] */
    getDecode (language) {
        if (this.decodes.length === 1) {
            return this.decodes[0].value;
        } else {
            return undefined;
        }
    }
}

/**
 * @template [Sources=T.CommentSources]
 * @implements {T.Comment<Sources>}
 */
class Comment extends BasicFunctions {
    /** @param {Partial<T.Comment<Sources>>} [args] */
    constructor ({ oid, descriptions = [], documents = [], sources } = {}) {
        super();
        this.oid = oid;
        this.descriptions = descriptions;
        this.documents = documents;
        if (sources !== undefined) {
            this.sources = sources;
        } else {
            this.sources = /** @type {Sources} */ ({
                itemDefs: [],
                itemGroups: [],
                whereClauses: [],
                codeLists: [],
                metaDataVersion: [],
                analysisResults: [],
            });
        }
    }
    clone () {
        let descriptions = /** @type {TranslatedText[]} */ (this.descriptions).map(description =>
            description.clone()
        );
        let documents = /** @type {Document[]} */ (this.documents).map(document => document.clone());
        /** @type {Record<string, string[]>} */
        let sources = {};
        const lists = /** @type {Record<string, string[]>} */ (this.sources);
        Object.keys(lists).forEach(type => {
            sources[type] = lists[type].slice();
        });
        return new Comment({
            oid: this.oid,
            descriptions: descriptions,
            documents: documents,
            sources: /** @type {Sources} */ (/** @type {unknown} */ (sources))
        });
    }
}

/** @implements {T.FormalExpression} */
class FormalExpression {
    /** @param {Partial<T.FormalExpression>} [args] */
    constructor ({ value, context } = {}) {
        this.context = context;
        this.value = value;
    }

    clone () {
        return new FormalExpression(this);
    }
}

/**
 * @extends {Comment<T.MethodSources>}
 * @implements {T.Method}
 */
class Method extends Comment {
    /** @param {Partial<T.Method>} [args] */
    constructor ({
        oid,
        name = '',
        type = 'Computation',
        autoMethodName,
        descriptions = [],
        documents = [],
        formalExpressions = [],
        sources
    } = {}) {
        let initialSources;
        if (sources !== undefined) {
            initialSources = sources;
        } else {
            initialSources = {
                itemGroups: {},
                valueLists: {}
            };
        }
        super({
            oid: oid,
            descriptions: descriptions,
            documents: documents,
            sources: initialSources
        });
        this.name = name;
        this.type = type;
        this.formalExpressions = formalExpressions;
        // Non-define XML properties
        if (autoMethodName !== undefined) {
            this.autoMethodName = autoMethodName;
        } else {
            if (name !== '') {
                this.autoMethodName = false;
            } else {
                this.autoMethodName = true;
            }
        }
    }
    /** @param {T.FormalExpression} [expression] */
    addFormalExpression (expression) {
        if (expression === undefined) {
            this.formalExpressions.push(new FormalExpression());
        } else {
            this.formalExpressions.push(expression);
        }
    }
    clone () {
        let descriptions = /** @type {TranslatedText[]} */ (this.descriptions).map(description =>
            description.clone()
        );
        let formalExpressions = /** @type {FormalExpression[]} */ (this.formalExpressions).map(formalExpression =>
            formalExpression.clone()
        );
        let documents = /** @type {Document[]} */ (this.documents).map(document => document.clone());
        /** @type {T.MethodSources} */
        let sources = {
            itemGroups: {},
            valueLists: {}
        };
        /** @type {(keyof T.MethodSources)[]} */ (Object.keys(this.sources)).forEach(type => {
            Object.keys(this.sources[type]).forEach(typeOid => {
                sources[type][typeOid] = this.sources[type][typeOid].slice();
            });
        });
        return new Method({
            oid: this.oid,
            name: this.name,
            type: this.type,
            autoMethodName: this.autoMethodName,
            descriptions: descriptions,
            documents: documents,
            sources: sources,
            formalExpressions: formalExpressions
        });
    }
}

/** @implements {T.MetaDataVersion} */
class MetaDataVersion extends BasicFunctions {
    /** @param {Partial<T.MetaDataVersion>} [args] */
    constructor ({
        oid,
        name,
        defineVersion,
        commentOid,
        description,
        standards = {},
        valueLists = {},
        whereClauses = {},
        itemGroups = {},
        itemDefs = {},
        codeLists = {},
        methods = {},
        comments = {},
        leafs = {},
        model,
        lang = 'en',
        analysisResultDisplays = {},
        annotatedCrf = {},
        supplementalDoc = {},
        order = { itemGroupOrder: [], codeListOrder: [], leafOrder: [] },
        reviewCommentOids = [],
    } = {}) {
        super();
        this.oid = oid || getOid('MetaDataVersion');
        this.name = name;
        this.defineVersion = defineVersion;
        this.description = description;
        this.commentOid = commentOid; // 2.1
        // Child elements
        this.standards = standards;
        this.annotatedCrf = annotatedCrf;
        this.supplementalDoc = supplementalDoc;
        this.valueLists = valueLists;
        this.whereClauses = whereClauses;
        this.itemGroups = itemGroups;
        this.itemDefs = itemDefs;
        this.codeLists = codeLists;
        this.methods = methods;
        this.comments = comments;
        this.leafs = leafs;
        this.analysisResultDisplays = analysisResultDisplays;
        // Non-define XML properties
        this.model = model;
        if (order !== undefined) {
            this.order = order;
        } else {
            this.order = {
                itemGroupOrder: [],
                codeListOrder: [],
                leafOrder: [],
                standardOrder: []
            };
        }
        if (lang !== undefined) {
            this.lang = lang;
        } else {
            this.lang = 'en';
        }
        this.reviewCommentOids = reviewCommentOids;
    }
    /** @param {T.Standard} standard */
    addStandard (standard) {
        this.standards[standard.oid] = standard;
    }
    /** @param {T.ItemGroup} itemGroup */
    addItemGroup (itemGroup) {
        this.itemGroups[itemGroup.oid] = itemGroup;
    }
}

/** @implements {T.Standard} */
class Standard {
    /** @param {Partial<T.Standard> & { status?: string }} [args] status is not kept */
    constructor ({
        oid,
        name,
        type,
        publishingSet,
        version,
        status,
        isDefault,
        commentOid,
    } = {}) {
        this.oid = oid || getOid('Standard');
        this.name = name;
        this.type = type;
        this.publishingSet = publishingSet;
        this.version = version;
        this.isDefault = isDefault;
        this.commentOid = commentOid;
    }
}

/** @implements {T.GlobalVariables} */
class GlobalVariables {
    /** @param {Partial<T.GlobalVariables>} [args] */
    constructor ({ protocolName, studyName, studyDescription, reviewCommentOids = [] } = {}) {
        this.protocolName = protocolName;
        this.studyName = studyName;
        this.studyDescription = studyDescription;
        // Non-define XML properties
        this.reviewCommentOids = reviewCommentOids;
    }
}

/** @implements {T.Study} */
class Study {
    /** @param {Partial<T.Study>} [args] */
    constructor ({ oid, metaDataVersion, globalVariables } = {}) {
        this.oid = oid;
        // Undefined only for the empty model, new Odm()
        this.globalVariables = /** @type {T.GlobalVariables} */ (globalVariables);
        if (metaDataVersion === undefined) {
            this.metaDataVersion = new MetaDataVersion();
        } else {
            this.metaDataVersion = metaDataVersion;
        }
    }
}

/** @implements {T.Odm} */
class Odm {
    /** @param {Partial<T.Odm> & { isSaved?: boolean }} [args] */
    constructor ({
        schemaLocation,
        odmVersion,
        fileType,
        fileOid,
        creationDateTime,
        asOfDateTime,
        originator,
        sourceSystem,
        sourceSystemVersion,
        context,
        study,
        xlink,
        arm,
        def,
        xmlns,
        xsi,
        stylesheetLocation,
        defineId,
        isSaved,
        actualData,
        reviewComments = {},
        reviewCommentOids = [],
    } = {}) {
        this.schemaLocation = schemaLocation;
        this.odmVersion = odmVersion;
        this.fileType = fileType;
        this.fileOid = fileOid;
        this.creationDateTime = creationDateTime;
        this.asOfDateTime = asOfDateTime;
        this.originator = originator;
        this.sourceSystem = sourceSystem;
        this.sourceSystemVersion = sourceSystemVersion;
        this.context = context;
        this.xlink = xlink;
        this.arm = arm;
        this.def = def;
        this.xmlns = xmlns;
        this.xsi = xsi;
        if (study === undefined) {
            this.study = new Study();
        } else {
            this.study = study;
        }
        // Non-define XML properties
        this.stylesheetLocation = stylesheetLocation;
        this.defineId = defineId;
        this.actualData = actualData;
        this.reviewComments = reviewComments;
        this.reviewCommentOids = reviewCommentOids;
    }
}

/** @implements {T.ItemGroup} */
class ItemGroup extends BasicFunctions {
    /** @param {Partial<T.ItemGroup>} [args] */
    constructor ({
        oid,
        name = '',
        domain,
        datasetName,
        repeating,
        isReferenceData,
        purpose,
        structure,
        datasetClass = {},
        archiveLocationId,
        commentOid,
        isNonStandard,
        hasNoData,
        standardOid,
        alias,
        leaf,
        note,
        descriptions = [],
        itemRefs = {},
        itemRefOrder = [],
        keyOrder = [],
        reviewCommentOids = [],
    } = {}) {
        super();
        this.oid = oid || getOid('ItemGroup');
        this.name = name;
        this.domain = domain;
        this.datasetName = datasetName;
        this.repeating = repeating === undefined ? 'Yes' : repeating;
        this.isReferenceData = isReferenceData;
        this.purpose = purpose;
        this.structure = structure;
        this.datasetClass = datasetClass;
        this.archiveLocationId = archiveLocationId;
        this.commentOid = commentOid;
        this.isNonStandard = isNonStandard;
        this.hasNoData = hasNoData;
        this.standardOid = standardOid;
        this.descriptions = descriptions;
        this.itemRefs = itemRefs;
        this.itemRefOrder = itemRefOrder;
        this.keyOrder = keyOrder;
        this.alias = alias;
        if (leaf !== undefined) {
            this.leaf = leaf;
        } else {
            this.leaf = new Leaf();
        }
        // Non-define XML properties
        this.reviewCommentOids = reviewCommentOids;
        // Programming note
        this.note = note;
    }
    /**
     * @param {string} oid
     * @param {T.ItemRef} itemRef
     */
    addItemRef (oid, itemRef) {
        this.itemRefs[oid] = itemRef;
    }
    /**
     * @param {string} name
     * @param {T.ByOid<T.ItemDef>} itemDefs
     */
    getOidByName (name, itemDefs) {
        /** @type {string | undefined} */
        let result;
        Object.keys(this.itemRefs).some(itemRefOid => {
            if (itemDefs[/** @type {string} */ (this.itemRefs[itemRefOid].itemOid)].name.toLowerCase() === name.toLowerCase()) {
                result = this.itemRefs[itemRefOid].itemOid;
                return true;
            }
            return false;
        });
        return result;
    }
}

/** @implements {T.DatasetClass} */
class DatasetClass {
    /** @param {Partial<T.DatasetClass>} [args] */
    constructor ({
        name,
        subClasses = [],
    } = {}) {
        this.name = name;
        this.subClasses = subClasses;
    }
}

/** @implements {T.DatasetSubClass} */
class DatasetSubClass {
    /** @param {Partial<T.DatasetSubClass>} [args] */
    constructor ({
        name,
        parentClass,
    } = {}) {
        this.name = name;
        this.parentClass = parentClass;
    }
}

/** @implements {T.ItemDef} */
class ItemDef extends BasicFunctions {
    /** @param {Partial<T.ItemDef> & { valueList?: unknown }} [args] */
    constructor ({
        oid,
        name,
        dataType,
        length,
        fractionDigits,
        fieldName,
        displayFormat,
        commentOid,
        codeListOid,
        valueList,
        valueListOid,
        note,
        lengthAsData,
        lengthAsCodeList,
        parentItemDefOid,
        origins = [],
        descriptions = [],
        sources,
        reviewCommentOids = [],
    } = {}) {
        super();
        this.oid = oid || getOid('ItemDef');
        this.name = name || '';
        this.dataType = dataType;
        this.length = length;
        this.fractionDigits = fractionDigits;
        this.fieldName = fieldName;
        this.displayFormat = displayFormat;
        this.commentOid = commentOid;
        this.origins = origins;
        this.codeListOid = codeListOid;
        this.valueListOid = valueListOid;
        this.descriptions = descriptions;
        // Non-define XML properties
        // Parent Item for VLM records
        this.parentItemDefOid = parentItemDefOid;
        // Review Comments
        this.reviewCommentOids = reviewCommentOids;
        // Programming note
        this.note = note;
        // Length derived from data/codelist
        this.lengthAsData = lengthAsData;
        this.lengthAsCodeList = lengthAsCodeList;
        // List of itemGroups from which the itemDef is linked
        if (sources !== undefined) {
            this.sources = sources;
        } else {
            this.sources = {
                itemGroups: [],
                valueLists: []
            };
        }
    }
    /** @param {T.Origin} origin */
    addOrigin (origin) {
        this.origins.push(origin);
    }
}

/** @implements {T.ItemRef} */
class ItemRef {
    /** @param {Partial<T.ItemRef>} [args] */
    constructor ({
        mandatory,
        methodOid,
        oid,
        role,
        roleCodeListOid,
        itemOid,
        hasNoData,
        isNonStandard,
        whereClauseOid
    } = {}) {
        this.mandatory = mandatory;
        this.methodOid = methodOid;
        this.role = role;
        this.roleCodeListOid = roleCodeListOid;
        this.itemOid = itemOid;
        this.whereClauseOid = whereClauseOid;
        this.isNonStandard = isNonStandard; // 2.1
        this.hasNoData = hasNoData; // 2.1
        // Non-define XML properties
        this.oid = oid || getOid('ItemRef');
    }
}

/** @implements {T.ValueList} */
class ValueList extends BasicFunctions {
    /** @param {Partial<T.ValueList>} [args] */
    constructor ({
        oid,
        itemRefs = {},
        itemRefOrder = [],
        descriptions = [],
        keyOrder = [],
        sources
    } = {}) {
        super();
        this.oid = oid || getOid('ValueList');
        this.itemRefs = itemRefs;
        this.itemRefOrder = itemRefOrder;
        this.descriptions = descriptions; // 2.1D
        this.keyOrder = keyOrder;
        // Non-define XML properties
        if (sources !== undefined) {
            this.sources = sources;
        } else {
            this.sources = {
                itemDefs: []
            };
        }
    }
    /**
     * @param {string} oid
     * @param {T.ItemRef} itemRef
     */
    addItemRef (oid, itemRef) {
        this.itemRefs[oid] = itemRef;
    }
}

export {
    Odm,
    Study,
    GlobalVariables,
    MetaDataVersion,
    Standard,
    ValueList,
    WhereClause,
    RangeCheck,
    ItemGroup,
    DatasetClass,
    ItemRef,
    ItemDef,
    CodeList,
    FormalExpression,
    Method,
    TranslatedText,
    ExternalCodeList,
    CodeListItem,
    EnumeratedItem,
    Alias,
    Origin,
    Comment,
    Document,
    PdfPageRef,
    Leaf,
    BasicFunctions,
};
export default {
    Odm,
    Study,
    GlobalVariables,
    MetaDataVersion,
    Standard,
    ValueList,
    WhereClause,
    RangeCheck,
    ItemGroup,
    DatasetClass,
    DatasetSubClass,
    ItemRef,
    ItemDef,
    CodeList,
    FormalExpression,
    Method,
    TranslatedText,
    ExternalCodeList,
    CodeListItem,
    EnumeratedItem,
    Alias,
    Origin,
    Comment,
    Document,
    PdfPageRef,
    Leaf,
    BasicFunctions,
};
