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

/** @import * as T from './defineTypes' */
/**
 * An element for XmlElement.ele of utils/xmlWriter.js: "@name" is an attribute, "#text" the text, other keys
 * are child elements
 * @typedef {Record<string, any>} XmlSpec
 * @typedef {{ version?: string, lang?: string, armVersion?: string }} CreateOptions
 */

/**
 * @param {Record<string, unknown>} attrs
 * @param {string[]} [exceptions] kept although blank
 */
export function removeBlankAttributes (attrs, exceptions = []) {
    Object.keys(attrs).forEach(key => {
        if (!attrs[key] && !exceptions.includes(key)) {
            delete attrs[key];
        }
    });
}

/**
 * @param {T.Document} data
 * @param {CreateOptions} options
 */
export function createDocumentRef (data, options) {
    /** @type {XmlSpec} */
    let result = {};
    if (options.version === '2.0.0') {
        /** @type {Record<string, string | undefined>} */
        let attributes = {
            leafID: data.leafId
        };
        for (let attr in attributes) {
            if (attributes[attr] !== undefined) {
                result['@' + attr] = attributes[attr];
            }
        }
        if (data.pdfPageRefs.length !== 0) {
            // Create PDFPageDef element
            result['def:PDFPageRef'] = [];
            data.pdfPageRefs.forEach(function (pdfPageRef) {
                /** @type {XmlSpec} */
                let pdfPageRefObj = {};
                for (let pdfPageAttr in pdfPageRef) {
                    const value = pdfPageRef[/** @type {keyof T.PdfPageRef} */ (pdfPageAttr)];
                    if (value) {
                        // Capitalize first letter of an attribute
                        let uccPdfPageAttr = pdfPageAttr.charAt(0).toUpperCase() + pdfPageAttr.slice(1);
                        pdfPageRefObj['@' + uccPdfPageAttr] = value;
                    }
                }
                result['def:PDFPageRef'].push(pdfPageRefObj);
            });
        }
    }

    return result;
}

/**
 * @param {T.TranslatedText} data
 * @param {CreateOptions} options
 */
export function createTranslatedText (data, options) {
    /** @type {XmlSpec} */
    let result = {};
    if (options.version === '2.0.0') {
        const translations = (data.translations || []).map(({ lang, value }) => ({ '#text': value, '@xml:lang': lang || 'en' }));
        // The language set for the document is that of the texts which the editor shows,
        // unless the text already has a translation to it
        const isTranslated = translations.some(translation => translation['@xml:lang'] === options.lang);
        const lang = (!isTranslated && options.lang) || data.lang || 'en';
        const text = { '#text': data.value || '', '@xml:lang': lang };
        if (translations.length === 0) {
            result = { 'TranslatedText': text };
        } else {
            result = { 'TranslatedText': data.value ? [text, ...translations] : translations };
        }
    }

    return result;
}
