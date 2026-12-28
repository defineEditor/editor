// @ts-check
/***********************************************************************************
 * This file is part of Visual Define-XML Editor. A program which allows to review  *
 * and edit XML files created using the CDISC Define-XML standard.                  *
 * Copyright (C) 2020 Dmitry Kolosov                                                *
 *                                                                                  *
 * Visual Define-XML Editor is free software: you can redistribute it and/or modify *
 * it under the terms of version 3 of the GNU Affero General Public License         *
 *                                                                                  *
 * Visual Define-XML Editor is distributed in the hope that it will be useful,      *
 * but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY   *
 * or FITNESS FOR A PARTICULAR PURPOSE. See the GNU Affero General Public License   *
 * version 3 (http://www.gnu.org/licenses/agpl-3.0.txt) for more details.           *
 ***********************************************************************************/

import { fs, path } from 'platform';

// Checks the state.json in "directory" against the define and CT files, and writes back a cleaned
// version. ctTargetDir is where the CT files are going to be used from.
const validateState = async ({ directory, definesDir, ctDir, ctTargetDir = ctDir, cleanDefines = false, cleanCodeLists = false }) => {
    try {
        const pathToState = path.join(directory, 'state.json');

        let state = JSON.parse(await fs.readFile(pathToState, 'utf8'));

        let ctPathUpdated = false;
        /** @type {{ defines: string[], ct: string[] }} */
        let missingFiles = { defines: [], ct: [] };

        // Check for missing CT
        if (state && state.controlledTerminology && state.controlledTerminology.byId) {
            await Promise.all(Object.values(state.controlledTerminology.byId).map(async (ct) => {
                // Check if file exists; the stored path can use the separators of another system
                const fileName = path.basename(ct.pathToFile.replace(/\\/g, '/'));
                const pathToCurrentCt = path.join(ctTargetDir, fileName);
                if (!(await fs.exists(path.join(ctDir, fileName)))) {
                    missingFiles.ct.push(ct.id);
                    if (cleanCodeLists) {
                        delete state.controlledTerminology.byId[ct.id];
                        state.controlledTerminology.allIds.splice(state.controlledTerminology.allIds.indexOf(ct.id), 1);
                    }
                } else if (ct.pathToFile !== pathToCurrentCt) {
                    // Path can change if loading for a different user/computer
                    ct.pathToFile = pathToCurrentCt;
                    ctPathUpdated = true;
                }
            }));
        } else {
            return { passed: false, issues: ['Invalid state.json - no codelists'] };
        }

        // Check for missing define files;
        if (state && state.defines && state.defines.byId) {
            await Promise.all(Object.values(state.defines.byId).map(async (define) => {
                // Check if file exists;
                if (!(await fs.exists(path.join(definesDir, define.id + '.nogz')))) {
                    missingFiles.defines.push(define.id);
                    if (cleanDefines) {
                        delete state.defines.byId[define.id];
                        state.defines.allIds.splice(state.defines.allIds.indexOf(define.id), 1);
                    }
                }
            }));
        } else {
            return { passed: false, issues: ['Invalid state.json - no defines'] };
        }
        // Check references to missing defines in studies
        if (cleanDefines) {
            if (state && state.studies && state.studies.byId) {
                Object.values(state.studies.byId).forEach(study => {
                    study.defineIds = study.defineIds.filter(defineId => !missingFiles.defines.includes(defineId));
                });
            } else {
                return { passed: false, issues: ['Invalid state.json - no studies'] };
            }
        }

        if ((cleanCodeLists && missingFiles.ct.length > 0) || (cleanDefines && missingFiles.defines.length > 0) || ctPathUpdated) {
            await fs.writeFile(pathToState, JSON.stringify(state, null, 4));
        }
        return { passed: true, issues: missingFiles.defines.concat(missingFiles.ct), missing: missingFiles };
    } catch (error) {
        return { passed: false, issues: ['Validation of state.json failed: ' + error.message] };
    }
};

export default validateState;
