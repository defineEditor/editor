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
/*
 * The part of Markdown which the help texts (constants/help.js) and the generated messages use, as React elements:
 * # headings, paragraphs (lines can end with two spaces or a backslash for a break), nested bullet lists (-, *, +),
 * **strong** and *emphasis* (also _), `code`, [links](url), bare http(s)://, www. and e-mail addresses, backslash
 * escapes and the entities &lt; &gt; &amp; &quot; &apos; &nbsp; &#…;. With the "html" property also <code>…</code>.
 * The delimiter rules are those of CommonMark. Everything else is shown as the text which it is: the messages
 * contain data of the user.
 */
import React from 'react';

/**
 * @typedef {{ tag: string, children: Inline[], href?: string }} Element
 * @typedef {string | Element} Inline
 * @typedef {({ type: 'heading', level: number, text: string }
 *     | { type: 'paragraph', text: string }
 *     | { type: 'list', items: Block[][], loose: boolean }) & { gap?: boolean }} Block
 * @typedef {{ delimiter: string, count: number, open: boolean, close: boolean }} Run
 */

const maxDepth = 20;
const entities = { lt: '<', gt: '>', amp: '&', quot: '"', apos: '\'', nbsp: '\u00a0' };

const headingLine = /^ {0,3}(#{1,6})(?:[ \t]+|$)(.*)$/;
const itemLine = /^( {0,3})([*+-])(?:([ \t]+)(.*))?$/;
const blankLine = /^[ \t]*$/;

// Blocks

/**
 * @param {string} line
 */
const startsBlock = line => headingLine.test(line) || !!itemLine.exec(line)?.[4];

/**
 * @param {string[]} lines
 * @param {number} start
 * @param {number} depth
 */
const parseList = (lines, start, depth) => {
    const bullet = itemLine.exec(lines[start])?.[2];
    const items = [];
    let loose = false;
    let trailingBlank = false;
    let index = start;
    while (index < lines.length) {
        const marker = itemLine.exec(lines[index]);
        if (!marker || marker[2] !== bullet) {
            break;
        }
        const [, indent, , space = ' ', first = ''] = marker;
        const offset = indent.length + 1 + (space.length > 4 ? 1 : space.length);
        const content = [first];
        let blank = false;
        for (index++; index < lines.length; index++) {
            const line = lines[index];
            if (blankLine.test(line)) {
                blank = true;
                content.push('');
                continue;
            }
            const indented = line.length - line.replace(/^ +/, '').length;
            if (indented >= offset) {
                content.push(line.slice(offset));
            } else if (!blank && !startsBlock(line)) {
                // A line which continues the paragraph above it
                content.push(line);
            } else {
                break;
            }
            blank = false;
        }
        while (content.length && content[content.length - 1] === '') {
            content.pop();
        }
        const blocks = parseBlocks(content, depth + 1);
        items.push(blocks);
        // Loose: a blank line between items, or between two blocks of an item
        const sibling = index < lines.length && itemLine.exec(lines[index])?.[2] === bullet;
        loose = loose || (blank && sibling) || blocks.some((block, i) => i > 0 && block.gap);
        trailingBlank = blank;
    }
    return { block: /** @type {Block} */ ({ type: 'list', items, loose }), end: index, trailingBlank };
};

/**
 * @param {string[]} lines
 * @param {number} depth
 * @returns {Block[]}
 */
const parseBlocks = (lines, depth = 0) => {
    /** @type {Block[]} */
    const blocks = [];
    let index = 0;
    let gap = false;
    while (index < lines.length) {
        const line = lines[index];
        const heading = headingLine.exec(line);
        if (blankLine.test(line)) {
            index++;
            gap = true;
            continue;
        }
        if (heading) {
            const text = heading[2].replace(/(^|[ \t])#+[ \t]*$/, '$1').trim();
            blocks.push({ type: 'heading', level: heading[1].length, text, gap });
            index++;
        } else if (depth < maxDepth && itemLine.test(line)) {
            const { block, end, trailingBlank } = parseList(lines, index, depth);
            blocks.push({ ...block, gap });
            index = end;
            gap = trailingBlank;
            continue;
        } else {
            const paragraph = [line];
            for (index++; index < lines.length && !blankLine.test(lines[index]) && !startsBlock(lines[index]); index++) {
                paragraph.push(lines[index]);
            }
            const text = paragraph.map(part => part.replace(/^[ \t]+/, '')).join('\n').replace(/(?<![ \t])[ \t]+$/, '');
            blocks.push({ type: 'paragraph', text, gap });
        }
        gap = false;
    }
    return blocks;
};

// Inline content

/**
 * The same protocols as react-markdown allows, everything else gives an empty address
 * @param {string} url
 */
const safeUrl = url => {
    const colon = url.indexOf(':');
    const other = url.search(/[/?#]/);
    if (colon !== -1 && (other === -1 || colon < other) && !/^(https?|ircs?|mailto|xmpp)$/i.test(url.slice(0, colon))) {
        return '';
    }
    return url.replace(/%(?![\da-z]{2})|[^\w;/?:@&=+$,\-.!~*'()#%]+/gi, part => (part === '%' ? '%25' : encodeURI(part.replace(/\p{Surrogate}/gu, '\ufffd'))));
};

/**
 * Cuts the punctuation which ends a sentence off a bare address
 * @param {string} address
 */
const trimAddress = address => {
    // A "]" which ends a link text ends the address too
    let result = address.split(/\](?=[([]|$)/)[0];
    let previous;
    let surplus = result.split(')').length - result.split('(').length;
    do {
        previous = result;
        const last = result[result.length - 1];
        if (last !== undefined && '?!.,:*_~\'"'.includes(last)) {
            result = result.slice(0, -1);
        } else if (last === ';') {
            const entity = /&[a-z]+;$/i.exec(result.slice(-12));
            result = result.slice(0, -(entity ? entity[0].length : 1));
        }
        if (surplus > 0 && result.endsWith(')')) {
            result = result.slice(0, -1);
            surplus--;
        }
    } while (result !== previous);
    return result;
};

const punctuation = /[\p{P}\p{S}]/u;
const whitespace = /\s/u;

/**
 * @param {string} text
 * @param {number} start
 * @param {number} end
 * @returns {Run}
 */
const delimiterRun = (text, start, end) => {
    const before = start === 0 ? ' ' : text[start - 1];
    const after = end === text.length ? ' ' : text[end];
    const left = !whitespace.test(after) && (!punctuation.test(after) || whitespace.test(before) || punctuation.test(before));
    const right = !whitespace.test(before) && (!punctuation.test(before) || whitespace.test(after) || punctuation.test(after));
    const star = text[start] === '*';
    return {
        delimiter: text[start],
        count: end - start,
        open: star ? left : left && (!right || punctuation.test(before)),
        close: star ? right : right && (!left || punctuation.test(after)),
    };
};

/**
 * Turns matching delimiter runs into emphasis (CommonMark's "process emphasis")
 * @param {Array<Inline | Run>} nodes
 * @returns {Inline[]}
 */
const applyEmphasis = nodes => {
    for (let close = 0; close < nodes.length; close++) {
        const closer = nodes[close];
        if (typeof closer === 'string' || !('delimiter' in closer) || !closer.close) {
            continue;
        }
        let open = close - 1;
        for (; open >= 0; open--) {
            const node = nodes[open];
            if (typeof node !== 'string' && 'delimiter' in node && node.open && node.delimiter === closer.delimiter &&
                !((node.close || closer.open) && (node.count + closer.count) % 3 === 0 && (node.count % 3 || closer.count % 3))
            ) {
                break;
            }
        }
        if (open < 0) {
            continue;
        }
        const opener = /** @type {Run} */ (nodes[open]);
        const used = opener.count >= 2 && closer.count >= 2 ? 2 : 1;
        opener.count -= used;
        closer.count -= used;
        const children = toInline(nodes.slice(open + 1, close));
        const replacement = [{ tag: used === 2 ? 'strong' : 'em', children }];
        const from = opener.count ? open + 1 : open;
        const to = closer.count ? close : close + 1;
        nodes.splice(from, to - from, ...replacement);
        // The closer is looked at again if something of it is left
        close = from;
    }
    return toInline(nodes);
};

/**
 * Delimiters which are left are text
 * @param {Array<Inline | Run>} nodes
 * @returns {Inline[]}
 */
const toInline = nodes => {
    /** @type {Inline[]} */
    const result = [];
    for (const node of nodes) {
        const value = typeof node !== 'string' && 'delimiter' in node ? node.delimiter.repeat(node.count) : node;
        if (typeof value === 'string' && typeof result[result.length - 1] === 'string') {
            result[result.length - 1] += value;
        } else if (value !== '') {
            result.push(value);
        }
    }
    return result;
};

/**
 * Position of the "]" which belongs to each "["
 * @param {string} text
 */
const matchBrackets = text => {
    const pairs = new Map();
    const open = [];
    for (const match of text.matchAll(/\\[\s\S]|[[\]]/g)) {
        if (match[0] === '[') {
            open.push(match.index);
        } else if (match[0] === ']' && open.length) {
            pairs.set(open.pop(), match.index);
        }
    }
    return pairs;
};

/**
 * @param {string} text
 * @param {{ html: boolean, link: boolean }} options "link": inside of a link, where there are no further ones
 * @param {number} depth
 * @returns {Inline[]}
 */
const parseInline = (text, options, depth = 0) => {
    /** @type {Array<Inline | Run>} */
    const nodes = [];
    const brackets = matchBrackets(text);
    // A break, an escape, delimiters, or what can start something else
    const special = /((?<! ) {2,}|\\)\n|(?<![ \t])[ \t]+(?=\n)|\\([!-/:-@[-`{-~])|`+|\*+|_+|\[|<code>|&(#x[\da-f]{1,6}|#\d{1,7}|[a-z]+);|(?<![a-z])(?:https?:\/\/|www\.)[^\s<]+|(?<![\w.+-])[\w.+-]+@[\w-]+(?:\.[\w-]+)+/gi;
    let position = 0;
    let match;
    while ((match = special.exec(text)) !== null) {
        const [found, lineBreak, escaped, entity] = match;
        const start = match.index;
        let end = start + found.length;
        /** @type {Inline | Run | undefined} */
        let node;
        if (lineBreak) {
            node = { tag: 'br', children: [] };
        } else if (found.trim() === '') {
            node = '';
        } else if (escaped) {
            node = escaped;
        } else if (found[0] === '`') {
            const closing = RegExp(`(?<!\`)\`{${found.length}}(?!\`)`, 'g');
            closing.lastIndex = end;
            const last = closing.exec(text);
            if (last) {
                let code = text.slice(end, last.index).replace(/\n/g, ' ');
                if (/^ .*[^ ].* $/.test(code)) {
                    code = code.slice(1, -1);
                }
                node = { tag: 'code', children: [code] };
                end = closing.lastIndex;
            } else {
                node = found;
            }
        } else if (found[0] === '*' || found[0] === '_') {
            node = delimiterRun(text, start, end);
        } else if (found === '[') {
            const close = brackets.get(start);
            const destination = /\(\s*((?:[^\s()]|\((?:[^\s()])*\))*)\s*\)/y;
            destination.lastIndex = close === undefined ? text.length : close + 1;
            const target = !options.link && text[start - 1] !== '!' && depth < maxDepth ? destination.exec(text) : null;
            if (target && close !== undefined) {
                const children = parseInline(text.slice(end, close), { ...options, link: true }, depth + 1);
                node = { tag: 'a', href: safeUrl(target[1]), children };
                end = destination.lastIndex;
            }
        } else if (found[0] === '<') {
            const close = text.indexOf('</code>', end);
            if (options.html && close !== -1) {
                node = { tag: 'code', children: parseInline(text.slice(end, close), options, depth + 1) };
                end = close + '</code>'.length;
            }
        } else if (entity) {
            const code = entity[0] === '#' ? Number(entity[1].toLowerCase() === 'x' ? `0${entity.slice(1)}` : entity.slice(1)) : NaN;
            if (entity[0] === '#') {
                node = String.fromCodePoint(code > 0 && code <= 0x10ffff ? code : 0xfffd);
            } else if (Object.prototype.hasOwnProperty.call(entities, entity)) {
                node = entities[/** @type {keyof typeof entities} */ (entity)];
            }
        } else if (!options.link) {
            const isWeb = /^(https?:\/\/|www\.)/i.test(found);
            const address = isWeb ? trimAddress(found) : found;
            const host = /^[\p{L}\p{N}_.-]*/u.exec(address.replace(/^https?:\/\//i, ''))?.[0] || '';
            if (isWeb ? host !== '' && (!/^www/i.test(address) || host.includes('.')) : !/[-_]$/.test(address)) {
                const prefix = !isWeb ? 'mailto:' : /^www\./i.test(address) ? 'http://' : '';
                node = { tag: 'a', href: safeUrl(prefix + address), children: [address] };
                end = start + address.length;
            }
        }
        if (node !== undefined) {
            nodes.push(text.slice(position, start), node);
            position = end;
        }
        special.lastIndex = end;
    }
    nodes.push(text.slice(position));
    return applyEmphasis(nodes);
};

// Elements

/**
 * @param {Inline[]} content
 * @returns {React.ReactNode[]}
 */
const inlineElements = content => content.map((node, key) => {
    if (typeof node === 'string') {
        return node;
    }
    const { tag, href, children } = node;
    return React.createElement(tag, { key, href }, ...(tag === 'br' ? [] : [inlineElements(children)]));
});

/**
 * @param {Block[]} blocks
 * @param {boolean} html
 * @param {boolean} tight Paragraphs of a list without blank lines are not wrapped
 * @returns {React.ReactNode[]}
 */
const blockElements = (blocks, html, tight) => blocks.map((block, key) => {
    if (block.type === 'list') {
        const items = block.items.map((item, index) => React.createElement('li', { key: index }, blockElements(item, html, !block.loose)));
        return React.createElement('ul', { key }, items);
    }
    const content = inlineElements(parseInline(block.text, { html, link: false }));
    if (block.type === 'heading') {
        return React.createElement(`h${block.level}`, { key }, content);
    }
    return React.createElement(tight ? React.Fragment : 'p', { key }, content);
});

/**
 * @param {{ children?: string, text?: string, html?: boolean }} props "html" only for texts of the application
 */
const Markdown = ({ children, text, html = false }) => {
    const source = String(children ?? text ?? '');
    return React.createElement(React.Fragment, null, blockElements(parseBlocks(source.split(/\r\n|\r|\n/)), html, false));
};

export default Markdown;
