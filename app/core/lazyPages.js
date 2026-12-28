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

// Pages which are loaded when they are opened for the first time.
// This file has no JSX: knip finds dynamic imports only in files which are plain JavaScript
export const ControlledTerminology = lazy(() => import('./controlledTerminology.js'));
export const CdiscLibraryMain = lazy(() => import('./cdiscLibraryMain.js'));
export const Settings = lazy(() => import('./settings.js'));
export const About = lazy(() => import('./about.js'));
