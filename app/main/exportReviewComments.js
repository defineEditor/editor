// @ts-check
/***********************************************************************************
* This file is part of Visual Define-XML Editor. A program which allows to review  *
* and edit XML files created using the CDISC Define-XML standard.                  *
* Copyright (C) 2019 Dmitry Kolosov                                                *
*                                                                                  *
* Visual Define-XML Editor is free software: you can redistribute it and/or modify *
* it under the terms of version 3 of the GNU Affero General Public License         *
*                                                                                  *
* Visual Define-XML Editor is distributed in the hope that it will be useful,      *
* but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY   *
* or FITNESS FOR A PARTICULAR PURPOSE. See the GNU Affero General Public License   *
* version 3 (http://www.gnu.org/licenses/agpl-3.0.txt) for more details.           *
***********************************************************************************/

/* global fetch */
import { dialog } from 'platform';
import templateFile from '../static/templates/reviewCommentsTemplate.xlsx?url';
import { writeGrantedFile } from './grantedFiles.js';
import { openWorkbook } from '../utils/xlsxFill.js';

const panelLabels = {
    standards: 'Standards',
    itemGroups: 'Datasets',
    itemDefs: 'Variables',
    codeLists: 'Codelists',
    resultDisplays: 'Result Displays',
    analysisResults: 'Analysis Results',
};

const panels = Object.keys(panelLabels);

const saveReviewCommentsToFile = async (exportData, saveDialogResult) => {
    let { filePath, canceled } = saveDialogResult;
    if (!canceled && filePath !== undefined) {
        if (!filePath.toLowerCase().endsWith('.xlsx')) {
            filePath = filePath + '.xlsx';
        }
        let response = await fetch(templateFile);
        if (!response.ok) {
            throw new Error('Failed reading the review comments template');
        }
        let workbook = await openWorkbook(new Uint8Array(await response.arrayBuffer()));
        let summary = [];
        for (const panelId of panels) {
            // Get summary
            if (exportData.hasOwnProperty(panelId)) {
                summary.push([panelLabels[panelId], exportData[panelId].panelStats.count, exportData[panelId].panelStats.resolvedCount]);
            }
            // Individual panel data
            let comments = exportData[panelId].data.map(comment =>
                (comment.sourceParts.concat([comment.author, comment.text, comment.resolvedFlag]))
            );
            if (comments.length > 0) {
                await workbook.setValues(panelLabels[panelId], 'A2', comments);
            }
        }
        // Handle All Comments
        let comments = exportData['allComments'].data.map(comment =>
            ([comment.id, comment.author, comment.text, comment.createdAt, comment.modifiedAt, comment.resolvedAt, comment.resolvedBy,
                JSON.stringify(comment.reviewCommentOids), JSON.stringify(comment.sources)
            ])
        );
        await workbook.setValues('All Comments', 'A2', comments);

        await workbook.setValues('Summary', 'A3', summary);
        const data = await workbook.toUint8Array();
        await writeGrantedFile(filePath, data, { title: 'Export Review Comments' });
    }
};

const exportReviewComments = async (mainWindow, exportData) => {
    let result = await dialog.showSaveDialog({
        title: 'Export Review Comments',
        filters: [{ name: 'XLSX files', extensions: ['xlsx'] }],
        defaultPath: 'reviewComments.xlsx',
    });
    await saveReviewCommentsToFile(exportData, result);
};

export default exportReviewComments;
