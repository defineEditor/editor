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

// Texts of the "Trial & Error" appearance. They only stand beside or instead of texts without
// information: errors, warnings, questions, files and exports are never joked about, and nothing here
// may read like a regulatory status ("approved", "validated", "compliant").

export const loadingTexts = [
    'Consulting the SOP on how to load things',
    'Scheduling a meeting about loading',
    'Waiting for a wet signature',
    'Looking for the latest final_v7_FINAL',
    'Asking the committee for permission',
    'Reconciling the reconciliation',
    'Aligning with stakeholders',
    'Per my last email: loading',
];

export const failedTexts = [
    'Not loaded. A deviation has been noted',
    'Not loaded. Have you tried a kick-off meeting?',
    'Not loaded. Lost to follow-up',
];

export const savedTexts = [
    'Filed in triplicate.',
    'The paperwork is pleased.',
    'Somewhere, a binder grew thicker.',
    'Future you says thanks.',
    'No meeting was required.',
];

export const slogans = [
    'Putting the fun in dysfunctional metadata',
    'Because the angle brackets will not close themselves',
    'Trust the process. Which process? See Appendix 14',
    'This could have been a CSV',
    'Labels: 40 characters of pure self-expression',
    'Every variable has an origin story',
    'Null is also a feeling',
];

export const noStudies = 'No studies. The quietest audit of your life';

// From the best to the worst share of filled in metadata
const verdicts = [
    { from: 1, text: 'Suspiciously tidy' },
    { from: 0.9, text: 'So close it hurts' },
    { from: 0.6, text: 'Has potential' },
    { from: 0.3, text: 'Needs coffee' },
    { from: 0, text: 'Bold strategy' },
];

/** @param {Record<string, { done: number, total: number }>} completeness */
export const getVerdict = completeness => {
    const values = Object.values(completeness);
    const total = values.reduce((sum, value) => sum + value.total, 0);
    if (total === 0) return 'Blank canvas';
    const share = values.reduce((sum, value) => sum + value.done, 0) / total;
    return verdicts.find(verdict => share >= verdict.from).text;
};
