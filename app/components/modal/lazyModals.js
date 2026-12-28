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

import { lazy } from 'react';

// Dialogs which are not part of the start: they are loaded shortly after it, or when one is opened before.
// This file has no JSX: knip finds dynamic imports only in files which are plain JavaScript
const loaders = {
    'DELETE_STUDY': () => import('./modalDeleteStudy.js'),
    'DELETE_DEFINE': () => import('./modalDeleteDefine.js'),
    'DELETE_CODELISTS': () => import('./modalDeleteCodeLists.js'),
    'CHANGE_DEFINE': () => import('./modalChangeDefine.js'),
    'INITIAL_MESSAGE': () => import('./modalInitialMessage.js'),
    'POPULATE_STD_CODELISTS': () => import('./modalPopulateStdCodeLists.js'),
    'SAVE_SETTINGS': () => import('./modalSaveSettings.js'),
    'LINK_CODELIST': () => import('./modalLinkCodeList.js'),
    'LINK_CODELISTS': () => import('./modalLinkCodeLists.js'),
    'REVIEW_COMMENT': () => import('./modalReviewComment.js'),
    'CLEAN_CDISC_LIBRARY_CACHE': () => import('./modalCleanCdiscLibraryCache.js'),
    'CODELIST_TABLE': () => import('./modalCodeListTable.js'),
    'IMPORT_METADATA': () => import('./modalImportMetadata.js'),
    'HELP': () => import('./modalHelp.js'),
    'DEFINE_TOOLS': () => import('./modalDefineTools.js'),
    'REMOVE_DUPLICATES': () => import('./modalRemoveDuplicates.js'),
    'FILTER': () => import('./modalFilter.js'),
    'SEARCH_STUDIES': () => import('./modalSearchStudies.js'),
    'OLD_DATA': () => import('./modalOldData.js'),
};

const lazyModals = Object.fromEntries(Object.entries(loaders).map(([type, load]) => [type, lazy(load)]));

/** Loads all dialogs, so that none of them opens with a delay */
export const loadModals = () => Promise.all(Object.values(loaders).map(load => load()));

export default lazyModals;
