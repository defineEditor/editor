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

import { Document, PdfPageRef } from 'core/defineStructure.js';
import clone from 'utils/clone.js';

const pageRange = /^\s*\d+\s*-\s*\d+\s*$/;

const setPageRange = (/** @type {any} */ pageRef, /** @type {string} */ pages) => {
    pageRef.firstPage = pages.replace(/^\s*(\d+)\s*-\s*(\d+)\s*$/, '$1');
    pageRef.lastPage = pages.replace(/^\s*(\d+)\s*-\s*(\d+)\s*$/, '$2');
};

/**
 * @param {string} title
 * @param {any} mdv
 * @returns {string|undefined} ID of the document
 */
export const getDocIdByName = (title, mdv) => Object.keys(mdv.leafs).find(leafId => mdv.leafs[leafId].title === title);

/**
 * Makes the first document of the list point to the given one, keeping its pages
 * @param {any[]} documents changed in place
 * @param {string} leafId
 */
export const setFirstDocument = (documents, leafId) => {
    if (documents.length === 0) {
        documents[0] = { ...new Document({ leafId }) };
    } else {
        documents[0] = { ...new Document({ ...documents[0], leafId }) };
    }
};

/**
 * @param {string} pages pages, a range "1-3" or a named destination; blank removes the references
 * @param {any} originalDoc
 * @returns {any} updated copy of the document
 */
export const updatePages = (pages, originalDoc) => {
    const doc = clone(originalDoc);
    if (pages === '' && doc.pdfPageRefs.length > 0) {
        doc.pdfPageRefs = [];
    } else if (pages) {
        const type = /^\s*\d+\s*(-\s*\d+\s*)?$/.test(pages) ? 'PhysicalRef' : 'NamedDestination';
        if (doc.pdfPageRefs.length === 0) {
            doc.pdfPageRefs = [{ ...new PdfPageRef({ type }) }];
        }
        if (pageRange.test(pages)) {
            setPageRange(doc.pdfPageRefs[0], pages);
        } else {
            doc.pdfPageRefs[0].pageRefs = pages;
        }
    }
    return doc;
};

/**
 * Applies the crfPages column to an origin: the pages of its annotated CRF, which is added if needed.
 * @param {any} origin changed in place
 * @param {{ crfPages?: string }} item
 * @param {any} mdv
 */
export const setCrfPages = (origin, item, mdv) => {
    const hasCrf = () => origin.documents && origin.documents.length > 0 &&
        mdv.leafs[origin.documents[0].leafId] && mdv.leafs[origin.documents[0].leafId].type === 'annotatedCrf';
    const crfPages = item.crfPages;
    if (crfPages === undefined) {
        // Remove document only in case it is a aCRF
        if (item.hasOwnProperty('crfPages') && hasCrf()) {
            origin.documents = [];
        }
    } else if (hasCrf()) {
        const doc = origin.documents[0];
        if (doc.pdfPageRefs.length === 0) {
            doc.pdfPageRefs = [{ ...new PdfPageRef({ type: 'PhysicalRef' }) }];
        }
        if (pageRange.test(crfPages)) {
            doc.pdfPageRefs[0].pageRefs = undefined;
            setPageRange(doc.pdfPageRefs[0], crfPages);
        } else {
            doc.pdfPageRefs[0].firstPage = undefined;
            doc.pdfPageRefs[0].lastPage = undefined;
            doc.pdfPageRefs[0].pageRefs = crfPages;
        }
        origin.documents = [doc];
    } else {
        const crfLeaf = /** @type {any} */ (Object.values(mdv.leafs).find((/** @type {any} */ leaf) => leaf.type === 'annotatedCrf'));
        if (crfLeaf !== undefined) {
            const doc = /** @type {any} */ ({ ...new Document({ leafId: crfLeaf.id }) });
            doc.pdfPageRefs = [{ ...new PdfPageRef({ type: 'PhysicalRef' }) }];
            if (pageRange.test(crfPages)) {
                setPageRange(doc.pdfPageRefs[0], crfPages);
            } else {
                doc.pdfPageRefs[0].pageRefs = crfPages;
            }
            origin.documents = [doc];
        }
    }
};
