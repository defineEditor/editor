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

function parseDocument (doc) {
    let args = {
        leafId: doc['$']['leafId'],
    };
    let document = new Document(args);
    if (doc.hasOwnProperty('pDFPageRef')) {
        doc['pDFPageRef'].forEach(function (pdfPageRef) {
            document.addPdfPageRef(new PdfPageRef({
                type: pdfPageRef['$']['type'],
                pageRefs: pdfPageRef['$']['pageRefs'],
                firstPage: pdfPageRef['$']['firstPage'],
                lastPage: pdfPageRef['$']['lastPage'],
                title: pdfPageRef['$']['title']
            }));
        });
    }

    return document;
}

function parseDocumentCollection (documentsRaw) {
    let documents = {};
    documentsRaw.forEach(function (documentRaw) {
        documentRaw['documentRef'].forEach(documentStillRaw => {
            let document = parseDocument(documentStillRaw);
            documents[document.leafId] = document;
        });
    });

    return documents;
}

function parseTranslatedText (item) {
    let args = {};
    if (typeof item['translatedText'][0] === 'string') {
        args = {
            lang: undefined,
            value: item['translatedText'][0]
        };
    } else {
        args = {
            lang: item['translatedText'][0]['$']['lang'],
            value: item['translatedText'][0]['_'] || '',
        };
    }

    return new TranslatedText(args);
}

function parseAnalysisDatasets (datasRaw) {
    let analysisDatasets = {};
    datasRaw.forEach(dataRaw => {
        let args = dataRaw['$'];

        if (dataRaw.hasOwnProperty('whereClauseRef')) {
            args.whereClauseOid = dataRaw['whereClauseRef'][0]['$']['whereClauseOid'];
        }

        if (dataRaw.hasOwnProperty('analysisVariable')) {
            args.analysisVariableOids = dataRaw['analysisVariable'].map(anVar => (anVar['$'].itemOid));
        }

        if (args !== undefined) {
            let analysisDataset = new AnalysisDataset(args);
            analysisDatasets[analysisDataset.itemGroupOid] = analysisDataset;
        }
    });
    return analysisDatasets;
}

function parseDocumentation (dataRaw) {
    let documentation = new Documentation({});

    if (dataRaw.hasOwnProperty('documentRef')) {
        dataRaw['documentRef'].forEach(function (item) {
            documentation.addDocument(parseDocument(item));
        });
    }

    if (dataRaw.hasOwnProperty('description')) {
        dataRaw['description'].forEach(function (item) {
            documentation.addDescription(parseTranslatedText(item));
        });
    }

    return documentation;
}

function parseProgrammingCode (dataRaw) {
    let args = dataRaw['$'];

    if (dataRaw.hasOwnProperty('code')) {
        args.code = dataRaw['code'][0];
    }

    let programmingCode = new ProgrammingCode(args);

    if (dataRaw.hasOwnProperty('documentRef')) {
        dataRaw['documentRef'].forEach(function (item) {
            programmingCode.addDocument(parseDocument(item));
        });
    }

    return programmingCode;
}

function parseAnalysisResults (datasRaw, resultDisplayOid) {
    let analysisResults = {};
    datasRaw.forEach(dataRaw => {
        let args = dataRaw['$'];

        if (dataRaw.hasOwnProperty('analysisDatasets')) {
            args.analysisDatasets = parseAnalysisDatasets(dataRaw['analysisDatasets'][0]['analysisDataset']);
            args.analysisDatasetOrder = Object.keys(args.analysisDatasets);
            if (dataRaw['analysisDatasets'][0].hasOwnProperty('$')) {
                args.analysisDatasetsCommentOid = dataRaw['analysisDatasets'][0]['$'].commentOid;
            }
        }

        if (dataRaw.hasOwnProperty('programmingCode')) {
            args.programmingCode = parseProgrammingCode(dataRaw['programmingCode'][0]);
        }

        if (dataRaw.hasOwnProperty('documentation')) {
            args.documentation = parseDocumentation(dataRaw['documentation'][0]);
        }

        args.sources = { resultDisplays: [resultDisplayOid] };

        let analysisResult = new AnalysisResult(args);

        if (dataRaw.hasOwnProperty('description')) {
            dataRaw['description'].forEach(function (item) {
                analysisResult.addDescription(parseTranslatedText(item));
            });
        }

        analysisResults[analysisResult.oid] = analysisResult;
    });
    return analysisResults;
}

function parseResultDisplays (datasRaw) {
    let resultDisplays = {};
    datasRaw.forEach(dataRaw => {
        let args = dataRaw['$'];

        if (dataRaw.hasOwnProperty('analysisResult')) {
            args.analysisResults = parseAnalysisResults(dataRaw['analysisResult'], args.oid);
            args.analysisResultOrder = Object.keys(args.analysisResults);
        }

        let resultDisplay = new ResultDisplay(args);

        if (dataRaw.hasOwnProperty('documentRef')) {
            dataRaw['documentRef'].forEach(function (item) {
                resultDisplay.addDocument(parseDocument(item));
            });
        }

        if (dataRaw.hasOwnProperty('description')) {
            dataRaw['description'].forEach(function (item) {
                resultDisplay.addDescription(parseTranslatedText(item));
            });
        }

        resultDisplays[resultDisplay.oid] = resultDisplay;
    });

    return resultDisplays;
}

function parseArm (dataRaw) {
    let args = {};
    args.resultDisplays = parseResultDisplays(dataRaw[0]['resultDisplay']);
    args.resultDisplayOrder = Object.keys(args.resultDisplays);
    // Normalize ARM structure. Move AnalysisResults to root level
    let analysisResults = {};
    Object.values(args.resultDisplays).forEach(resultDisplay => {
        Object.values(resultDisplay.analysisResults).forEach(analysisResult => {
            // Check OID for uniqueness
            if (Object.keys(analysisResults).includes(analysisResult.oid)) {
                let newOid = getOid('AnalysisResult', Object.keys(analysisResults));
                resultDisplay.analysisResultOrder.splice(resultDisplay.analysisResultOrder.indexOf(analysisResult.oid), 1, newOid);
                analysisResult.oid = newOid;
                analysisResults[newOid] = analysisResult;
            } else {
                analysisResults[analysisResult.oid] = analysisResult;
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
export default {
    parseArm,
    parseTranslatedText,
    parseDocument,
    parseDocumentCollection,
};
