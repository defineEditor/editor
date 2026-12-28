// @ts-check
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

import Jszip from 'jszip';
import { dialog, fs, path } from 'platform';
import getOid from '../utils/getOid.js';
import definePath from './definePath.js';

const writeDefineObject = async (defineObject) => {
    const outputFile = definePath(defineObject.defineId);

    let zip = new Jszip();
    zip.file('odm.json', JSON.stringify(defineObject.odm));
    if (defineObject.hasOwnProperty('tabs')) {
        zip.file('tabs.json', JSON.stringify(defineObject.tabs));
    }
    if (defineObject.hasOwnProperty('info')) {
        zip.file('info.json', JSON.stringify(defineObject.info));
    }

    const data = await zip.generateAsync({ type: 'uint8array', streamFiles: true, compression: 'DEFLATE' });
    await fs.mkdir(path.dirname(outputFile), { recursive: true });
    await fs.writeFile(outputFile, data);
};

// Nothing is written unless all defines of the study can be
const writeDefines = async (defineIds, defines) => {
    const existed = await Promise.all(defineIds.map(defineId => fs.exists(definePath(defineId))));
    const results = await Promise.allSettled(defineIds.map(defineId => writeDefineObject({ ...defines[defineId].data, defineId })));
    const failure = results.find(result => result.status === 'rejected');
    if (failure !== undefined) {
        await Promise.all(defineIds
            .filter((defineId, index) => !existed[index] && results[index].status === 'fulfilled')
            .map(defineId => fs.unlink(definePath(defineId)).catch(() => {})));
        throw failure.reason;
    }
};

const importStudyData = async (mainWindow, idObject, openDialogResult) => {
    try {
        const { filePaths, canceled } = openDialogResult;
        if (!canceled && filePaths !== undefined && filePaths.length === 1) {
            let zip = new Jszip();
            let data = await fs.readFile(filePaths[0]);

            let studyData = {};

            await zip.loadAsync(data);
            let files = Object.keys(zip.files).filter(file => !zip.files[file].dir);
            await Promise.all(files.map(async (file) => {
                let contents = await /** @type {import('jszip').JSZipObject} */ (zip.file(file)).async('string');
                studyData[file.replace(/\.json$/, '')] = JSON.parse(contents);
            }));
            if (!studyData.study || !studyData.defines || !Array.isArray(studyData.study.defineIds) ||
                !studyData.study.defineIds.every(defineId => studyData.defines[defineId] && studyData.defines[defineId].data)
            ) {
                throw new Error('An invalid study file is provided');
            }
            // Throws if an ID cannot be used as a file name
            studyData.study.defineIds.forEach(definePath);
            // Reset study id to the one for which the import is performed
            studyData.study.id = idObject.studyId;
            // Some of the IDs can already be used, rename those
            let newDefineIds = [];
            studyData.study.defineIds.forEach(defineId => {
                if (idObject.defineIds.includes(defineId)) {
                    let newDefineId = getOid('Define', idObject.defineIds.concat(newDefineIds));
                    newDefineIds.push(newDefineId);
                    // Rename many places where the ID is referenced
                    studyData.defines[defineId].id = newDefineId;
                    if (studyData.defines[defineId].data.odm) {
                        studyData.defines[defineId].data.odm.defineId = newDefineId;
                    }
                    studyData.defines = { ...studyData.defines, [newDefineId]: studyData.defines[defineId] };
                    delete studyData.defines[defineId];
                } else {
                    newDefineIds.push(defineId);
                }
            });

            let study = { ...studyData.study, defineIds: newDefineIds };
            let defines = studyData.defines;
            // Write define data to files
            await writeDefines(newDefineIds, defines);
            // Delete the data from the object as it is not needed anymore
            newDefineIds.forEach(defineId => { delete defines[defineId].data; });
            if (Object.keys(study).length > 0 && Object.keys(defines).length > 0) {
                mainWindow.webContents.send('importedStudyData', { study, defines });
            } else {
                mainWindow.webContents.send('importedStudyData', {}, 'Could not read study or define data.');
            }
        } else {
            // User cancelled import
            // Send a response as there is an event listener waiting for result
            mainWindow.webContents.send('importedStudyData');
        }
    } catch (error) {
        mainWindow.webContents.send('importedStudyData', {}, error.message);
    }
};

const importStudy = async (mainWindow, idObject) => {
    let result;
    try {
        result = await dialog.showOpenDialog({
            title: 'Import Study',
            filters: [{ name: 'STGZ files', extensions: ['stgz'] }],
            properties: ['openFile'],
        });
    } catch (error) {
        mainWindow.webContents.send('importedStudyData', {}, error.message);
        return;
    }
    await importStudyData(mainWindow, idObject, result);
};

export default importStudy;
