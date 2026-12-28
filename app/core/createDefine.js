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
import { appInfo, os } from 'platform';
import xmlBuilder, { escapeAttribute } from './../utils/xmlWriter.js';
import createArm from './createArm.js';
import getAutomaticMethodName from './../utils/getAutomaticMethodName.js';
import { createTranslatedText, createDocumentRef, removeBlankAttributes } from './createUtils.js';

/** @import * as T from './defineTypes' */
/** @import { CreateOptions, XmlSpec } from './createUtils.js' */
/** @typedef {CreateOptions & { version: string }} VersionOptions */

/** @param {string} match */
function splitAttributes (match) {
    let tab = match.slice(0, match.indexOf('<'));
    // In Windows tab includes line feed, so remove it
    tab = tab.replace(/[^ ]/g, '');
    return match.replace(/\s(\S+=".*?")/g, os.EOL + tab + '  $1');
}

/**
 * The Define-XML file of the model
 * @param {T.Odm} data
 * @param {CreateOptions} rawOptions
 */
function createDefine (data, rawOptions) {
    // Use the same version as before if the version is not specified
    // Use 2.0.0 by default

    let version = rawOptions.version || data.study.metaDataVersion.defineVersion || '2.0.0';

    let options = { ...rawOptions, version };

    // Check version compatibility;
    if (version < (data.study.metaDataVersion.defineVersion || '')) {
        // TODO: warn user about possible data loss
        console.log('Original Define-XML version is later than the version which used to create the new Define-XML\n' +
            ' Some of the data may be lost'
        );
    }

    let xmlRoot = createOdm(data, options);
    let result = xmlRoot.toString({
        indent: '  ',
        offset: 1,
        newline: os.EOL
    });

    // Split long lines
    result = result.replace(/^\s*<(?:ODM|MetaDataVersion|ItemGroupDef|arm:AnalysisResult).*/mg, splitAttributes);

    // Add prolog
    let stylesheetLocation = data.stylesheetLocation;
    let xmlProlog;
    if (stylesheetLocation) {
        xmlProlog = `<?xml version="1.0" encoding="UTF-8"?>
<?xml-stylesheet type="text/xsl" href="${escapeAttribute(stylesheetLocation).replace(/>/g, '&gt;')}"?>
`;
    } else {
        xmlProlog = `<?xml version="1.0" encoding="UTF-8"?>
`;
    }
    result = xmlProlog + result;

    return result;
}

/**
 * @param {T.Odm} data
 * @param {VersionOptions} options
 */
function createOdm (data, options) {
    let xmlRoot = xmlBuilder.create('ODM');
    // In case system name is the same as the app name, use the current version
    let sourceSystemVersion = data.sourceSystemVersion;
    if (data.sourceSystem === appInfo.name) {
        sourceSystemVersion = appInfo.version;
    }
    if (options.version === '2.0.0') {
        /** @type {XmlSpec} */
        let attributes = {
            'xmlns': data.xmlns,
            'xmlns:def': data.def,
            'xmlns:xlink': data.xlink,
            'xmlns:xsi': data.xsi,
            'xmlns:arm': undefined,
            'xsi:schemaLocation': data.schemaLocation,
            'ODMVersion': data.odmVersion,
            'FileType': data.fileType,
            'FileOID': data.fileOid,
            'CreationDateTime': new Date().toISOString().replace(/(.*)\..*/, '$1'),
            'AsOfDateTime': data.asOfDateTime,
            'Originator': data.originator,
            'SourceSystem': data.sourceSystem,
            'SourceSystemVersion': sourceSystemVersion
        };
        // If ARM is present, add its namespace
        if (data.hasOwnProperty('study') &&
            data.study.hasOwnProperty('metaDataVersion') &&
            data.study.metaDataVersion.hasOwnProperty('analysisResultDisplays')
        ) {
            attributes['xmlns:arm'] = data.arm;
        }
        removeBlankAttributes(attributes);
        for (let attr in attributes) {
            if (attributes[attr] !== undefined) {
                xmlRoot.att(attr, attributes[attr]);
            }
        }
        xmlRoot.importDocument(createStudy(data.study, options));
    }

    return xmlRoot;
}

/**
 * @param {T.Study} data
 * @param {VersionOptions} options
 */
function createStudy (data, options) {
    let xmlRoot = xmlBuilder.create('Study');
    if (options.version === '2.0.0') {
        /** @type {XmlSpec} */
        let attributes = {
            'OID': data.oid
        };
        for (let attr in attributes) {
            if (attributes[attr] !== undefined) {
                xmlRoot.att(attr, attributes[attr]);
            }
        }
        xmlRoot.importDocument(createGlobalVariables(data.globalVariables, options));
        xmlRoot.importDocument(createMetaDataVersion(data.metaDataVersion, options));
    }

    return xmlRoot;
}

/**
 * @param {T.GlobalVariables} data
 * @param {VersionOptions} options
 */
function createGlobalVariables (data, options) {
    let xmlRoot = xmlBuilder.create('GlobalVariables');
    if (options.version === '2.0.0') {
        xmlRoot.ele('StudyName', data.studyName);
        xmlRoot.ele('StudyDescription', data.studyDescription);
        xmlRoot.ele('ProtocolName', data.protocolName);
    }
    return xmlRoot;
}

/**
 * @param {T.MetaDataVersion} data
 * @param {VersionOptions} rawOptions
 */
function createMetaDataVersion (data, rawOptions) {
    let xmlRoot = xmlBuilder.create('MetaDataVersion');
    if (rawOptions.version === '2.0.0') {
        // MetaDataVersion
        let standardName = data.standards[Object.keys(data.standards).filter(stdOid => (data.standards[stdOid].type !== 'CT'))[0]].name;
        let standardVersion = data.standards[Object.keys(data.standards).filter(stdOid => (data.standards[stdOid].type !== 'CT'))[0]].version;
        let lang = data.lang;

        let options = { ...rawOptions, lang };

        /** @type {XmlSpec} */
        let attributes = {
            'OID': data.oid,
            'Name': data.name,
            'Description': data.description,
            'def:DefineVersion': rawOptions.version,
            'def:StandardName': standardName,
            'def:StandardVersion': standardVersion,
        };
        removeBlankAttributes(attributes);
        for (let attr in attributes) {
            if (attributes[attr] !== undefined) {
                xmlRoot.att(attr, attributes[attr]);
            }
        }
        // AnnotatedCRF
        if (Object.keys(data.annotatedCrf).length !== 0) {
            /** @type {XmlSpec} */
            let annotatedCrf = { 'def:AnnotatedCRF': { 'def:DocumentRef': [] } };
            Object.keys(data.annotatedCrf).forEach(function (documentOid) {
                annotatedCrf['def:AnnotatedCRF']['def:DocumentRef'].push(createDocumentRef(data.annotatedCrf[documentOid], options));
            });
            xmlRoot.ele(annotatedCrf);
        }
        // SupplementalDoc
        if (Object.keys(data.supplementalDoc).length !== 0) {
            /** @type {XmlSpec} */
            let supplementalDoc = { 'def:SupplementalDoc': { 'def:DocumentRef': [] } };
            Object.keys(data.supplementalDoc).forEach(function (documentOid) {
                supplementalDoc['def:SupplementalDoc']['def:DocumentRef'].push(createDocumentRef(data.supplementalDoc[documentOid], options));
            });
            xmlRoot.com('********************');
            xmlRoot.com('Supporting Documents');
            xmlRoot.com('********************');
            xmlRoot.ele(supplementalDoc);
        }
        // ValueListDef
        if (Object.keys(data.valueLists).length !== 0) {
            /** @type {XmlSpec} */
            let valueListDefs = { 'def:ValueListDef': [] };
            Object.keys(data.valueLists).forEach(function (valueListOid) {
                valueListDefs['def:ValueListDef'].push(createValueListDef(data.valueLists[valueListOid], options));
            });
            xmlRoot.com('***********************');
            xmlRoot.com('Value List Definitions ');
            xmlRoot.com('***********************');
            xmlRoot.ele(valueListDefs);
        }
        // WhereClauseDef
        if (Object.keys(data.whereClauses).length !== 0) {
            /** @type {XmlSpec} */
            let whereClauseDefs = { 'def:WhereClauseDef': [] };
            Object.keys(data.whereClauses).forEach(function (whereClauseOid) {
                whereClauseDefs['def:WhereClauseDef'].push(createWhereClauseDef(data.whereClauses[whereClauseOid], options));
            });
            xmlRoot.com('***********************');
            xmlRoot.com('WhereClause Definitions');
            xmlRoot.com('***********************');
            xmlRoot.ele(whereClauseDefs);
        }
        // ItemGroupDef
        /** @type {XmlSpec} */
        let itemGroupDefs = { 'ItemGroupDef': [] };
        data.order.itemGroupOrder.forEach(function (itemGroupOid) {
            itemGroupDefs['ItemGroupDef'].push(createItemGroupDef(data.itemGroups[itemGroupOid], options));
        });
        xmlRoot.com('*********************');
        xmlRoot.com('ItemGroup Definitions');
        xmlRoot.com('*********************');
        xmlRoot.ele(itemGroupDefs);
        // ItemDef
        /** @type {XmlSpec} */
        let itemDefs = { 'ItemDef': [] };
        Object.keys(data.itemDefs).forEach(function (itemOid) {
            itemDefs['ItemDef'].push(createItemDef(data.itemDefs[itemOid], options));
        });
        xmlRoot.com('*******************');
        xmlRoot.com('ItemDef Definitions');
        xmlRoot.com('*******************');
        xmlRoot.ele(itemDefs);
        // CodeList
        if (data.order.codeListOrder.length !== 0) {
            /** @type {XmlSpec} */
            let codeLists = { 'CodeList': [] };
            data.order.codeListOrder.forEach(function (codeListOid) {
                codeLists['CodeList'].push(createCodeList(data.codeLists[codeListOid], options));
            });
            xmlRoot.com('********************');
            xmlRoot.com('Codelist Definitions');
            xmlRoot.com('********************');
            xmlRoot.ele(codeLists);
        }
        // MethodDef
        if (Object.keys(data.methods).length !== 0) {
            /** @type {XmlSpec} */
            let methodDefs = { 'MethodDef': [] };
            Object.keys(data.methods).forEach(function (methodOid) {
                methodDefs['MethodDef'].push(createMethodDef(data.methods[methodOid], data, options));
            });
            xmlRoot.com('******************');
            xmlRoot.com('Method Definitions');
            xmlRoot.com('******************');
            xmlRoot.ele(methodDefs);
        }
        // CommentDef
        if (Object.keys(data.comments).length !== 0) {
            /** @type {XmlSpec} */
            let commentDefs = { 'def:CommentDef': [] };
            Object.keys(data.comments).forEach(function (commentOid) {
                commentDefs['def:CommentDef'].push(createCommentDef(data.comments[commentOid], options));
            });
            xmlRoot.com('*******************');
            xmlRoot.com('Comment Definitions');
            xmlRoot.com('*******************');
            xmlRoot.ele(commentDefs);
        }
        // leaf
        if (data.order.leafOrder.length !== 0) {
            /** @type {XmlSpec} */
            let leaf = { 'def:leaf': [] };
            data.order.leafOrder.forEach(function (leafOid) {
                leaf['def:leaf'].push(createLeaf(data.leafs[leafOid], options));
            });
            xmlRoot.com('****************');
            xmlRoot.com('Leaf Definitions');
            xmlRoot.com('****************');
            xmlRoot.ele(leaf);
        }
        // Analysis Result Metadata
        if (data.hasOwnProperty('analysisResultDisplays') &&
            data.analysisResultDisplays.hasOwnProperty('resultDisplays') &&
            Object.keys(/** @type {T.AnalysisResultDisplays} */ (data.analysisResultDisplays).resultDisplays).length > 0
        ) {
            /** @type {XmlSpec} */
            let analysisResultDisplays = { 'arm:AnalysisResultDisplays': [createArm(data.analysisResultDisplays, options)] };
            xmlRoot.com('***********************************');
            xmlRoot.com('Analysis Result Display Definitions');
            xmlRoot.com('***********************************');
            xmlRoot.ele(analysisResultDisplays);
        }
    }

    return xmlRoot;
}

/**
 * @param {T.ValueList} data
 * @param {VersionOptions} options
 */
function createValueListDef (data, options) {
    /** @type {XmlSpec} */
    let result = {};
    if (options.version === '2.0.0') {
        /** @type {XmlSpec} */
        let attributes = {
            'OID': data.oid
        };
        for (let attr in attributes) {
            if (attributes[attr] !== undefined) {
                result['@' + attr] = attributes[attr];
            }
        }
        // Add ItemRefs
        result['ItemRef'] = [];
        data.itemRefOrder.forEach(function (itemRefOid, index) {
            // Set the order and key sequence number
            /** @type {T.ItemRef & { orderNumber?: number, keySequence?: number }} */
            let itemRef = Object.assign({}, data.itemRefs[itemRefOid]);
            itemRef.orderNumber = index + 1;
            if (data.keyOrder.includes(itemRefOid)) {
                itemRef.keySequence = data.keyOrder.indexOf(itemRefOid) + 1;
            }
            result['ItemRef'].push(createItemRef(itemRef, options));
        });
    }

    return result;
}

/**
 * @param {T.ItemRef & { orderNumber?: number, keySequence?: number }} data
 * @param {VersionOptions} options
 */
function createItemRef (data, options) {
    /** @type {XmlSpec} */
    let result = {};
    if (options.version === '2.0.0') {
        /** @type {XmlSpec} */
        let attributes = {
            'ItemOID': data.itemOid,
            'OrderNumber': data.orderNumber,
            'Mandatory': data.mandatory,
            'KeySequence': data.keySequence,
            'MethodOID': data.methodOid,
            'Role': data.role,
            'RoleCodeListOID': data.roleCodeListOid,
        };
        removeBlankAttributes(attributes);
        for (let attr in attributes) {
            if (attributes[attr] !== undefined) {
                result['@' + attr] = attributes[attr];
            }
        }
        // Add WhereClauseRef
        if (data.whereClauseOid !== undefined) {
            result['def:WhereClauseRef'] = { '@WhereClauseOID': data.whereClauseOid };
        }
    }

    return result;
}

/**
 * @param {T.WhereClause} data
 * @param {VersionOptions} options
 */
function createWhereClauseDef (data, options) {
    /** @type {XmlSpec} */
    let result = {};
    if (options.version === '2.0.0') {
        /** @type {XmlSpec} */
        let attributes = {
            'OID': data.oid
        };
        if (data.commentOid !== undefined) {
            Object.assign(attributes, { 'def:CommentOID': data.commentOid });
        }
        for (let attr in attributes) {
            if (attributes[attr] !== undefined) {
                result['@' + attr] = attributes[attr];
            }
        }
        // Add RangeChecks
        result['RangeCheck'] = [];
        data.rangeChecks.filter(rangeCheck => (rangeCheck.itemOid !== undefined)).forEach(function (rangeCheck) {
            /** @type {XmlSpec} */
            let rangeCheckObj = {
                '@Comparator': rangeCheck.comparator,
                '@SoftHard': rangeCheck.softHard,
                '@def:ItemOID': rangeCheck.itemOid || '',
                'CheckValue': []
            };
            // Add check values
            rangeCheck.checkValues.forEach(function (checkValue) {
                rangeCheckObj['CheckValue'].push(checkValue);
            });
            result['RangeCheck'].push(rangeCheckObj);
        });
        // If there are no range checks, do not create this element
        if (result['RangeCheck'].length === 0) {
            delete result.RangeCheck;
        }
    }

    return result;
}

/**
 * @param {T.ItemGroup} data
 * @param {VersionOptions} options
 */
function createItemGroupDef (data, options) {
    /** @type {XmlSpec} */
    let result = {};
    if (options.version === '2.0.0') {
        let datasetClass;
        if (data.datasetClass !== undefined) {
            datasetClass = data.datasetClass.name;
        }
        /** @type {XmlSpec} */
        let attributes = {
            'OID': data.oid,
            'Name': data.name,
            'Repeating': data.repeating,
            'IsReferenceData': data.isReferenceData,
            'SASDatasetName': data.datasetName,
            'Domain': data.domain,
            'Purpose': data.purpose,
            'def:Structure': data.structure,
            'def:Class': datasetClass,
            'def:ArchiveLocationID': data.archiveLocationId,
            'def:CommentOID': data.commentOid,
        };
        removeBlankAttributes(attributes);
        for (let attr in attributes) {
            if (attributes[attr] !== undefined) {
                result['@' + attr] = attributes[attr];
            }
        }
        // Add description
        if (data.descriptions.length !== 0) {
            result['Description'] = [];
            data.descriptions.forEach(function (description) {
                result['Description'].push(createTranslatedText(description, options));
            });
        }
        // Add ItemRefs
        result['ItemRef'] = [];
        data.itemRefOrder.forEach(function (itemRefOid, index) {
            // Set the order and key sequence number
            /** @type {T.ItemRef & { orderNumber?: number, keySequence?: number }} */
            let itemRef = Object.assign({}, data.itemRefs[itemRefOid]);
            itemRef.orderNumber = index + 1;
            if (data.keyOrder.includes(itemRefOid)) {
                itemRef.keySequence = data.keyOrder.indexOf(itemRefOid) + 1;
            }
            result['ItemRef'].push(createItemRef(itemRef, options));
        });
        // Add alias
        addAliases(result, data, options);
        // Add leaf. Datasets without a location can have a blank one.
        if (data.leaf !== undefined && (data.leaf.id || data.leaf.href || data.leaf.title)) {
            result['def:leaf'] = createLeaf(data.leaf, options);
        }
    }

    return result;
}

/**
 * @param {XmlSpec} result
 * @param {{ alias?: T.Alias, otherAliases?: T.Alias[] }} data
 * @param {VersionOptions} options
 */
function addAliases (result, { alias, otherAliases = [] }, options) {
    const aliases = alias === undefined ? otherAliases : [alias, ...otherAliases];
    if (aliases.length > 0) {
        result['Alias'] = aliases.map(item => createAlias(item, options));
    }
}

/**
 * @param {T.Alias} data
 * @param {VersionOptions} options
 */
function createAlias (data, options) {
    /** @type {XmlSpec} */
    let result = {};
    if (options.version === '2.0.0') {
        /** @type {XmlSpec} */
        let attributes = {
            'Context': data.context,
            'Name': data.name
        };
        removeBlankAttributes(attributes);
        for (let attr in attributes) {
            if (attributes[attr] !== undefined) {
                result['@' + attr] = attributes[attr];
            }
        }
    }

    return result;
}

/**
 * @param {T.Leaf} data
 * @param {VersionOptions} options
 */
function createLeaf (data, options) {
    /** @type {XmlSpec} */
    let result = {};
    if (options.version === '2.0.0') {
        /** @type {XmlSpec} */
        let attributes = {
            'ID': data.id,
            'xlink:href': data.href
        };
        removeBlankAttributes(attributes);
        for (let attr in attributes) {
            if (attributes[attr] !== undefined) {
                result['@' + attr] = attributes[attr];
            }
        }
        // Add Title
        if (data.title !== undefined) {
            result['def:title'] = data.title;
        }
    }

    return result;
}

/**
 * @param {T.ItemDef} data
 * @param {VersionOptions} options
 */
function createItemDef (data, options) {
    /** @type {XmlSpec} */
    let result = {};
    if (options.version === '2.0.0') {
        /** @type {XmlSpec} */
        let attributes = {
            'OID': data.oid,
            'Name': data.name,
            'DataType': data.dataType,
            'Length': ['text', 'integer', 'float'].includes(/** @type {string} */ (data.dataType)) ? data.length : undefined,
            'SignificantDigits': data.fractionDigits,
            'SASFieldName': data.fieldName,
            'def:DisplayFormat': data.displayFormat
        };
        if (data.commentOid !== undefined) {
            Object.assign(attributes, { 'def:CommentOID': data.commentOid });
        }
        removeBlankAttributes(attributes);
        for (let attr in attributes) {
            if (attributes[attr] !== undefined) {
                result['@' + attr] = attributes[attr];
            }
        }
        // Add Description
        if (data.descriptions.length !== 0) {
            result['Description'] = [];
            data.descriptions.forEach(function (description) {
                result['Description'].push(createTranslatedText(description, options));
            });
        }
        // Add CodelistRef
        if (data.codeListOid !== undefined) {
            result['CodeListRef'] = { '@CodeListOID': data.codeListOid };
        }
        // Add Alias
        addAliases(result, data, options);
        // Add Origin
        // 2.0.0 allows only one origin
        if (data.origins.length !== 0) {
            result['def:Origin'] = createOrigin(data.origins[0], options);
        }
        // Add ValueListRef
        if (data.valueListOid !== undefined) {
            result['def:ValueListRef'] = { '@ValueListOID': data.valueListOid };
        }
    }

    return result;
}

/**
 * @param {T.Origin} data
 * @param {VersionOptions} options
 */
function createOrigin (data, options) {
    /** @type {XmlSpec} */
    let result = {};
    if (options.version === '2.0.0') {
        /** @type {XmlSpec} */
        let attributes = {
            'Type': data.type
        };
        removeBlankAttributes(attributes);
        for (let attr in attributes) {
            if (attributes[attr] !== undefined) {
                result['@' + attr] = attributes[attr];
            }
        }
        // Add description
        if (data.descriptions.length !== 0) {
            result['Description'] = [];
            data.descriptions.forEach(function (description) {
                result['Description'].push(createTranslatedText(description, options));
            });
        }
        // Add DocumentRef
        if (data.documents.length !== 0) {
            result['def:DocumentRef'] = [];
            data.documents.forEach(function (document) {
                result['def:DocumentRef'].push(createDocumentRef(document, options));
            });
        }
    }

    return result;
}

/**
 * @param {T.CodeList} data
 * @param {VersionOptions} options
 */
function createCodeList (data, options) {
    /** @type {XmlSpec} */
    let result = {};
    if (options.version === '2.0.0') {
        /** @type {XmlSpec} */
        let attributes = {
            'OID': data.oid,
            'Name': data.name,
            'DataType': data.dataType,
            'SASFormatName': data.formatName
        };
        removeBlankAttributes(attributes);
        for (let attr in attributes) {
            if (attributes[attr] !== undefined) {
                result['@' + attr] = attributes[attr];
            }
        }
        // Add Description
        // Codelists saved by old versions do not have descriptions
        if (data.descriptions?.length > 0) {
            result['Description'] = data.descriptions.map(description => createTranslatedText(description, options));
        }
        // Add EnumeratedItem
        if (data.enumeratedItems !== undefined && data.itemOrder.length > 0) {
            result['EnumeratedItem'] = [];
            data.itemOrder.forEach(function (enumeratedItemOid, position) {
                result['EnumeratedItem'].push(createEnumeratedItem(/** @type {T.ByOid<T.EnumeratedItem>} */ (data.enumeratedItems)[enumeratedItemOid], position, options));
            });
        }
        // Add CodeListItem
        if (data.codeListItems !== undefined && data.itemOrder.length > 0) {
            result['CodeListItem'] = [];
            data.itemOrder.forEach(function (codeListItemOid, position) {
                result['CodeListItem'].push(createCodeListItem(/** @type {T.ByOid<T.CodeListItem>} */ (data.codeListItems)[codeListItemOid], position, options));
            });
        }
        // Add ExternalCodeList
        if (data.externalCodeList !== undefined) {
            result['ExternalCodeList'] = createExternalCodeList(data.externalCodeList, options);
        }
        // Add Alias
        addAliases(result, data, options);
    }

    return result;
}

/**
 * @param {T.EnumeratedItem} data
 * @param {number} position
 * @param {VersionOptions} options
 */
function createEnumeratedItem (data, position, options) {
    /** @type {XmlSpec} */
    let result = {};
    if (options.version === '2.0.0') {
        /** @type {XmlSpec} */
        let attributes = {
            'CodedValue': data.codedValue,
            'Rank': data.rank,
            'OrderNumber': position + 1,
            'def:ExtendedValue': data.extendedValue
        };
        // A blank CodedValue is a value, not a missing attribute
        removeBlankAttributes(attributes, data.codedValue === '' ? ['CodedValue'] : []);
        for (let attr in attributes) {
            if (attributes[attr] !== undefined) {
                result['@' + attr] = attributes[attr];
            }
        }
        // Add Alias
        addAliases(result, data, options);
    }

    return result;
}

/**
 * @param {T.CodeListItem} data
 * @param {number} position
 * @param {VersionOptions} options
 */
function createCodeListItem (data, position, options) {
    /** @type {XmlSpec} */
    let result = {};
    if (options.version === '2.0.0') {
        /** @type {XmlSpec} */
        let attributes = {
            'CodedValue': data.codedValue,
            'Rank': data.rank,
            'OrderNumber': position + 1,
            'def:ExtendedValue': data.extendedValue
        };
        // A blank CodedValue is a value, not a missing attribute
        removeBlankAttributes(attributes, data.codedValue === '' ? ['CodedValue'] : []);
        for (let attr in attributes) {
            if (attributes[attr] !== undefined) {
                result['@' + attr] = attributes[attr];
            }
        }
        // Add Decode
        if (data.decodes.length !== 0) {
            result['Decode'] = [];
            data.decodes.forEach(function (decode) {
                result['Decode'].push(createTranslatedText(decode, options));
            });
        }

        // Add Alias
        addAliases(result, data, options);
    }

    return result;
}

/**
 * @param {T.ExternalCodeList} data
 * @param {VersionOptions} options
 */
function createExternalCodeList (data, options) {
    /** @type {XmlSpec} */
    let result = {};
    if (options.version === '2.0.0') {
        /** @type {XmlSpec} */
        let attributes = {
            'Dictionary': data.dictionary,
            'Version': data.version,
            'ref': data.ref,
            'href': data.href
        };
        removeBlankAttributes(attributes);
        for (let attr in attributes) {
            if (attributes[attr] !== undefined) {
                result['@' + attr] = attributes[attr];
            }
        }
    }

    return result;
}

/**
 * @param {T.Method} data
 * @param {T.MetaDataVersion} mdv
 * @param {VersionOptions} options
 */
function createMethodDef (data, mdv, options) {
    /** @type {XmlSpec} */
    let result = {};
    // Get automatic name is the corresponding option is set
    let name;
    if (data.autoMethodName === true) {
        name = getAutomaticMethodName(data, mdv);
    } else {
        name = data.name;
    }
    if (options.version === '2.0.0') {
        /** @type {XmlSpec} */
        let attributes = {
            'OID': data.oid,
            'Name': name,
            'Type': data.type
        };
        removeBlankAttributes(attributes);
        for (let attr in attributes) {
            if (attributes[attr] !== undefined) {
                result['@' + attr] = attributes[attr];
            }
        }
        // Add description
        if (data.descriptions.length !== 0) {
            result['Description'] = [];
            data.descriptions.forEach(function (description) {
                result['Description'].push(createTranslatedText(description, options));
            });
        }
        // Add DocumentRef
        if (data.documents.length !== 0) {
            result['def:DocumentRef'] = [];
            data.documents.forEach(function (document) {
                result['def:DocumentRef'].push(createDocumentRef(document, options));
            });
        }
        // Add FormalExpression
        if (data.formalExpressions.length !== 0) {
            result['FormalExpression'] = [];
            data.formalExpressions.forEach(function (formalExpression) {
                // Context is required, so if the define is wrong, set it to blank
                result['FormalExpression'].push({
                    '#text': formalExpression.value || '',
                    '@Context': formalExpression.context || ''
                });
            });
        }
    }

    return result;
}

/**
 * @param {T.Comment} data
 * @param {VersionOptions} options
 */
function createCommentDef (data, options) {
    /** @type {XmlSpec} */
    let result = {};
    if (options.version === '2.0.0') {
        /** @type {XmlSpec} */
        let attributes = {
            'OID': data.oid
        };
        for (let attr in attributes) {
            if (attributes[attr] !== undefined) {
                result['@' + attr] = attributes[attr];
            }
        }
        // Add description
        if (data.descriptions.length !== 0) {
            result['Description'] = [];
            data.descriptions.forEach(function (description) {
                result['Description'].push(createTranslatedText(description, options));
            });
        }
        // Add DocumentRef
        if (data.documents.length !== 0) {
            result['def:DocumentRef'] = [];
            data.documents.forEach(function (document) {
                result['def:DocumentRef'].push(createDocumentRef(document, options));
            });
        }
    }

    return result;
}

export default createDefine;
