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

// @ts-check
// Highlighted code of an analysis result
import React, { useMemo } from 'react';
import highlight from 'utils/highlight.js';

// Line breaks as an HTML parser reads them, and ordinary spaces instead of non-breaking ones
const normalize = text => text.replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' ');

/**
 * @param {import('utils/highlight.js').Stream | string} content
 * @returns {React.ReactNode}
 */
const toElements = content => {
    if (typeof content === 'string') {
        return normalize(content);
    }
    return content.map((token, index) => {
        if (typeof token === 'string') {
            return normalize(token);
        }
        const className = ['token', token.type].concat(token.alias || []).join(' ');
        return React.createElement('span', { key: index, className }, toElements(token.content));
    });
};

/**
 * @param {{ code: string, language: string, lineNumbers?: boolean }} props
 */
const CodeBlock = ({ code, language, lineNumbers }) => {
    const elements = useMemo(() => toElements(highlight(code, language)), [code, language]);
    const languageClass = `language-${language}`;

    /** @type {React.ReactNode} */
    let rows = null;
    if (lineNumbers && code) {
        // A line break at the very end does not start a new line
        const count = normalize(code).split(/\n(?!$)/).length;
        rows = React.createElement(
            'span',
            { className: 'line-numbers-rows', 'aria-hidden': true },
            Array.from({ length: count }, (_, index) => React.createElement('span', { key: index })),
        );
    }

    return React.createElement(
        'pre',
        { className: lineNumbers ? `${languageClass} line-numbers` : languageClass, tabIndex: 0 },
        React.createElement('code', { className: languageClass }, elements, rows),
    );
};

export default CodeBlock;
