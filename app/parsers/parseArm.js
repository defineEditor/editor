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
import {
    AnalysisResultDisplays,
    ResultDisplay,
    AnalysisDataset,
    AnalysisResult,
    Documentation,
    ProgrammingCode,
} from 'core/armStructure.js';
import {
    TranslatedText,
    PdfPageRef,
    Document,
} from 'core/defineStructure.js';
import getOid from 'utils/getOid.js';

/** @import * as T from '../core/defineTypes' */
/** @import * as Raw from './rawTypes' */

/**
 * @param {Raw.DocumentRef} doc
 */
function parseDocument (doc) {
    let args = {
        leafId: (doc.$ || {}).leafId,
    };
    let document = new Document(args);
    if (doc.pDFPageRef !== undefined) {
        doc.pDFPageRef.forEach(function (pdfPageRef) {
            const attrs = pdfPageRef.$ || {};
            document.addPdfPageRef(new PdfPageRef({
                type: attrs.type,
                pageRefs: attrs.pageRefs,
                firstPage: attrs.firstPage,
                lastPage: attrs.lastPage,
                title: attrs.title
            }));
        });
    }

    return document;
}

/**
 * @param {Raw.DocumentCollection[]} documentsRaw
 */
function parseDocumentCollection (documentsRaw) {
    /** @type {T.DocumentCollection} */
    let documents = {};
    documentsRaw.forEach(function (documentRaw) {
        (documentRaw.documentRef || []).forEach(documentStillRaw => {
            let document = parseDocument(documentStillRaw);
            documents[/** @type {string} */ (document.leafId)] = document;
        });
    });

    return documents;
}

/**
 * @param {Raw.Description} item
 */
function parseTranslatedText (item) {
    /** @type {Partial<T.TranslatedText>} */
    let args = {};
    const text = item.translatedText[0];
    if (typeof text === 'string') {
        args = {
            lang: undefined,
            value: text
        };
    } else {
        args = {
            lang: (text.$ || {}).lang,
            value: text._ || '',
        };
    }

    return new TranslatedText(args);
}

/**
 * @param {Raw.AnalysisDataset[]} datasRaw
 */
function parseAnalysisDatasets (datasRaw) {
    /** @type {T.ByOid<T.AnalysisDataset>} */
    let analysisDatasets = {};
    datasRaw.forEach(dataRaw => {
        let args = dataRaw.$;
        // A blank element, which createArm writes if there are no datasets
        if (args === undefined) {
            return;
        }

        if (dataRaw.whereClauseRef !== undefined) {
            args.whereClauseOid = dataRaw.whereClauseRef[0].$.whereClauseOid;
        }

        if (dataRaw.analysisVariable !== undefined) {
            args.analysisVariableOids = dataRaw.analysisVariable.map(anVar => (anVar.$.itemOid));
        }

        let analysisDataset = new AnalysisDataset(args);
        analysisDatasets[/** @type {string} */ (analysisDataset.itemGroupOid)] = analysisDataset;
    });
    return analysisDatasets;
}

/**
 * @param {NonNullable<Raw.AnalysisResult['documentation']>[number]} dataRaw
 */
function parseDocumentation (dataRaw) {
    let documentation = new Documentation({});

    if (dataRaw.documentRef !== undefined) {
        dataRaw.documentRef.forEach(function (item) {
            documentation.addDocument(parseDocument(item));
        });
    }

    if (dataRaw.description !== undefined) {
        dataRaw.description.forEach(function (item) {
            documentation.addDescription(parseTranslatedText(item));
        });
    }

    return documentation;
}

/**
 * @param {Raw.ProgrammingCode} dataRaw
 */
function parseProgrammingCode (dataRaw) {
    // Context is optional, so there can be no attributes
    let args = dataRaw.$ || {};

    if (dataRaw.code !== undefined) {
        args.code = dataRaw.code[0];
    }

    let programmingCode = new ProgrammingCode(args);

    if (dataRaw.documentRef !== undefined) {
        dataRaw.documentRef.forEach(function (item) {
            programmingCode.addDocument(parseDocument(item));
        });
    }

    return programmingCode;
}

/**
 * @param {Raw.AnalysisResult[]} datasRaw
 * @param {string} resultDisplayOid
 */
function parseAnalysisResults (datasRaw, resultDisplayOid) {
    /** @type {T.ByOid<T.AnalysisResult>} */
    let analysisResults = {};
    datasRaw.forEach(dataRaw => {
        let args = dataRaw.$;
        // A blank element, which createArm writes for a display without results
        if (args === undefined) {
            return;
        }

        if (dataRaw.analysisDatasets !== undefined) {
            args.analysisDatasets = parseAnalysisDatasets(dataRaw.analysisDatasets[0].analysisDataset || []);
            args.analysisDatasetOrder = Object.keys(args.analysisDatasets);
            const attrs = dataRaw.analysisDatasets[0].$;
            if (attrs !== undefined) {
                args.analysisDatasetsCommentOid = attrs.commentOid;
            }
        }

        if (dataRaw.programmingCode !== undefined) {
            args.programmingCode = parseProgrammingCode(dataRaw.programmingCode[0]);
        }

        if (dataRaw.documentation !== undefined) {
            args.documentation = parseDocumentation(dataRaw.documentation[0]);
        }

        args.sources = { resultDisplays: [resultDisplayOid] };

        let analysisResult = new AnalysisResult(args);

        if (dataRaw.description !== undefined) {
            dataRaw.description.forEach(function (item) {
                analysisResult.addDescription(parseTranslatedText(item));
            });
        }

        analysisResults[/** @type {string} */ (analysisResult.oid)] = analysisResult;
    });
    return analysisResults;
}

/**
 * @param {Raw.ResultDisplay[]} datasRaw
 */
function parseResultDisplays (datasRaw) {
    /** @type {T.ByOid<T.ResultDisplay>} */
    let resultDisplays = {};
    datasRaw.forEach(dataRaw => {
        let args = dataRaw.$;

        if (dataRaw.analysisResult !== undefined) {
            args.analysisResults = parseAnalysisResults(dataRaw.analysisResult, args.oid);
            args.analysisResultOrder = Object.keys(args.analysisResults);
        }

        let resultDisplay = new ResultDisplay(args);

        if (dataRaw.documentRef !== undefined) {
            dataRaw.documentRef.forEach(function (item) {
                resultDisplay.addDocument(parseDocument(item));
            });
        }

        if (dataRaw.description !== undefined) {
            dataRaw.description.forEach(function (item) {
                resultDisplay.addDescription(parseTranslatedText(item));
            });
        }

        resultDisplays[args.oid] = resultDisplay;
    });

    return resultDisplays;
}

/**
 * @param {Raw.AnalysisResultDisplays[]} dataRaw
 */
function parseArm (dataRaw) {
    const args = /** @type {T.AnalysisResultDisplays} */ ({});
    args.resultDisplays = parseResultDisplays(dataRaw[0].resultDisplay || []);
    args.resultDisplayOrder = Object.keys(args.resultDisplays);
    // Normalize ARM structure. Move AnalysisResults to root level
    /** @type {T.ByOid<T.AnalysisResult>} */
    let analysisResults = {};
    Object.values(args.resultDisplays).forEach(resultDisplay => {
        // None for a display without results
        Object.values(resultDisplay.analysisResults || {}).forEach(analysisResult => {
            const oid = /** @type {string} */ (analysisResult.oid);
            // Check OID for uniqueness
            if (Object.keys(analysisResults).includes(oid)) {
                let newOid = getOid('AnalysisResult', Object.keys(analysisResults));
                resultDisplay.analysisResultOrder.splice(resultDisplay.analysisResultOrder.indexOf(oid), 1, newOid);
                analysisResult.oid = newOid;
                analysisResults[newOid] = analysisResult;
            } else {
                analysisResults[oid] = analysisResult;
            }
        });
        delete resultDisplay.analysisResults;
    });
    args.analysisResults = analysisResults;

    let analysisResultDisplays = new AnalysisResultDisplays(args);

    return analysisResultDisplays;
}

export {
    parseArm,
    parseTranslatedText,
    parseDocument,
    parseDocumentCollection,
};
