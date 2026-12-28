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

// Dialogs which are loaded when they are opened for the first time.
// This file has no JSX: knip finds dynamic imports only in files which are plain JavaScript
const lazyModals = {
    'DELETE_STUDY': lazy(() => import('./modalDeleteStudy.js')),
    'DELETE_DEFINE': lazy(() => import('./modalDeleteDefine.js')),
    'DELETE_CODELISTS': lazy(() => import('./modalDeleteCodeLists.js')),
    'CHANGE_DEFINE': lazy(() => import('./modalChangeDefine.js')),
    'INITIAL_MESSAGE': lazy(() => import('./modalInitialMessage.js')),
    'POPULATE_STD_CODELISTS': lazy(() => import('./modalPopulateStdCodeLists.js')),
    'SAVE_SETTINGS': lazy(() => import('./modalSaveSettings.js')),
    'LINK_CODELIST': lazy(() => import('./modalLinkCodeList.js')),
    'LINK_CODELISTS': lazy(() => import('./modalLinkCodeLists.js')),
    'REVIEW_COMMENT': lazy(() => import('./modalReviewComment.js')),
    'CLEAN_CDISC_LIBRARY_CACHE': lazy(() => import('./modalCleanCdiscLibraryCache.js')),
    'CODELIST_TABLE': lazy(() => import('./modalCodeListTable.js')),
    'IMPORT_METADATA': lazy(() => import('./modalImportMetadata.js')),
    'HELP': lazy(() => import('./modalHelp.js')),
    'DEFINE_TOOLS': lazy(() => import('./modalDefineTools.js')),
    'REMOVE_DUPLICATES': lazy(() => import('./modalRemoveDuplicates.js')),
    'FILTER': lazy(() => import('./modalFilter.js')),
    'SEARCH_STUDIES': lazy(() => import('./modalSearchStudies.js')),
    'OLD_DATA': lazy(() => import('./modalOldData.js')),
};

export default lazyModals;
