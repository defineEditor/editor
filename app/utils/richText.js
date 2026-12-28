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

// Notes and review comments are stored as HTML. The editor (Tiptap) works on a document read from it,
// which is written back in the form the documents of earlier versions have: one tag per line, lists
// indented, <br> and a line break inside a paragraph, &nbsp; for spaces which HTML would collapse
import { getSchema, Mark, Node } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { DOMParser as SchemaParser } from '@tiptap/pm/model';

const EMPTY_HTML = /^(<p>(<br>)?<\/p>)?$/;
const LINK_PROTOCOLS = /^(https?|mailto|tel):/i;
const BLOCK_TAGS = new Set(
    (
        'ADDRESS ARTICLE ASIDE BLOCKQUOTE BODY CAPTION DD DIV DL DT FIGCAPTION FIGURE FOOTER H1 H2 H3 H4 H5 H6 ' +
        'HEADER HR LI MAIN NAV OL P PRE SECTION TABLE TBODY TD TFOOT TH THEAD TR UL'
    ).split(' ')
);

const isAllowedLink = url => LINK_PROTOCOLS.test((url || '').trim());

const isAllowedImage = src => /^(https?:|data:image\/)/i.test(src) || !/^\s*[a-z][a-z0-9+.-]*:/i.test(src);

// Code may be combined with the other styles, unlike Tiptap's own mark
const Code = Mark.create({
    name: 'code',
    excludes: '',
    parseHTML: () => [
        { tag: 'code' },
        { style: 'font-family', getAttrs: value => (/monospace/i.test(value) ? null : false) },
    ],
    renderHTML: () => ['code', 0],
});

// The same for code blocks, which may carry styles
const CodeBlock = Node.create({
    name: 'codeBlock',
    group: 'block',
    content: 'text*',
    marks: 'bold italic underline strike link',
    code: true,
    defining: true,
    parseHTML: () => [{ tag: 'pre', preserveWhitespace: 'full' }],
    renderHTML: () => ['pre', ['code', 0]],
    addKeyboardShortcuts() {
        // Enter on the third empty line leaves the block
        return {
            Enter: ({ editor }) => {
                const { $from, empty } = editor.state.selection;
                if (!empty || $from.parent.type !== this.type) return false;
                if ($from.parentOffset === $from.parent.content.size && $from.parent.textContent.endsWith('\n\n')) {
                    return editor
                        .chain()
                        .command(({ tr }) => {
                            tr.delete($from.pos - 2, $from.pos);
                            return true;
                        })
                        .exitCode()
                        .run();
                }
                return editor.commands.newlineInCode();
            },
        };
    },
});

// Images cannot be added, but those which were pasted earlier are kept. They are not loaded
const Image = Node.create({
    name: 'image',
    group: 'inline',
    inline: true,
    atom: true,
    addAttributes: () => ({ alt: { default: null }, src: { default: null } }),
    parseHTML: () => [{ tag: 'img[src]', getAttrs: img => (isAllowedImage(img.getAttribute('src')) ? null : false) }],
    renderHTML: ({ HTMLAttributes }) => ['img', HTMLAttributes],
    addNodeView:
        () =>
        ({ node }) => {
            const dom = document.createElement('span');
            dom.textContent = '\u{1F4F7}';
            dom.title = node.attrs.alt || node.attrs.src;
            return { dom };
        },
});

export const extensions = [
    StarterKit.configure({
        code: false,
        codeBlock: false,
        dropcursor: false,
        gapcursor: false,
        horizontalRule: false,
        trailingNode: false,
        link: {
            openOnClick: false,
            autolink: false,
            linkOnPaste: false,
            isAllowedUri: isAllowedLink,
            HTMLAttributes: { target: null, rel: null, class: null },
        },
    }),
    Code,
    CodeBlock,
    Image,
];

let schema;

const parseBody = html => new window.DOMParser().parseFromString(html, 'text/html').body;

// <br> which only keeps an empty block open: "<p><br></p>". A line break of the text has "\n" after it
const isPlaceholderBreak = br => {
    let block = br.parentNode;
    if (block.nodeName === 'CODE') block = block.parentNode;
    if (!BLOCK_TAGS.has(block.nodeName) || br.previousSibling !== null) return false;
    const next = br.nextSibling;
    if (next === null) return true;
    // the line break and indentation before a nested list
    return (
        next.nodeType === 3 &&
        /^\n? *$/.test(next.data) &&
        next.nextSibling !== null &&
        BLOCK_TAGS.has(next.nextSibling.nodeName)
    );
};

// Collapses the white space as a browser shows it, so that the parser can keep all which is left
const normalizeSpaces = body => {
    let atStart = true;
    let afterBreak = false;
    let last = null;
    const endBlock = () => {
        if (last !== null) last.data = last.data.replace(/ $/, '');
        last = null;
        atStart = true;
        afterBreak = false;
    };
    const walkPre = node => {
        Array.from(node.childNodes).forEach(child => {
            if (child.nodeName === 'BR') {
                if (child.nextSibling && child.nextSibling.nodeType === 3) {
                    child.nextSibling.data = child.nextSibling.data.replace(/^\n/, '');
                }
                if (isPlaceholderBreak(child)) child.remove();
                else child.replaceWith('\n');
            } else {
                walkPre(child);
            }
        });
    };
    const walk = node => {
        Array.from(node.childNodes).forEach(child => {
            if (child.nodeType === 3) {
                let text = child.data;
                // the line break which follows <br> belongs to the markup
                if (afterBreak) text = text.replace(/^\n/, '');
                text = text.replace(/[\t\n\f\r ]+/g, ' ');
                if (atStart || (last !== null && last.data.endsWith(' '))) text = text.replace(/^ /, '');
                afterBreak = false;
                child.data = text;
                if (text !== '') {
                    atStart = false;
                    last = child;
                }
            } else if (child.nodeName === 'BR') {
                if (isPlaceholderBreak(child)) {
                    child.remove();
                } else {
                    atStart = false;
                    afterBreak = true;
                    last = null;
                }
            } else if (child.nodeName === 'PRE') {
                endBlock();
                const end = child.textContent.endsWith('\n') && !child.querySelector('br');
                walkPre(child);
                if (end) child.innerHTML = child.innerHTML.replace(/\n(?=(<\/[a-z]+>)*$)/, '');
            } else if (child.nodeName === 'IMG') {
                atStart = false;
                last = null;
                afterBreak = false;
            } else if (!['SCRIPT', 'STYLE'].includes(child.nodeName)) {
                const isBlock = BLOCK_TAGS.has(child.nodeName);
                if (isBlock) endBlock();
                walk(child);
                if (isBlock) endBlock();
            }
        });
    };
    walk(body);
    endBlock();
};

export const htmlToDoc = html => {
    schema = schema || getSchema(extensions);
    const body = parseBody(html || '');
    body.querySelectorAll('script, style, template, noscript').forEach(element => element.remove());
    normalizeSpaces(body);
    return SchemaParser.fromSchema(schema).parse(body, { preserveWhitespace: 'full' }).toJSON();
};

const encodeAttribute = text =>
    text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const encodeText = text =>
    text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/\u00a0/g, '&nbsp;')
        .replace(/\n/g, '<br>\n');

const attributes = (values, names) =>
    names
        .filter(name => values[name] !== null && values[name] !== undefined)
        .map(name => ` ${name}="${encodeAttribute(String(values[name]))}"`)
        .join('');

// From the innermost tag outwards
const STYLE_TAGS = [
    ['bold', 'strong'],
    ['italic', 'em'],
    ['underline', 'u'],
    ['strike', 'del'],
    ['code', 'code'],
];

// Splits the list into runs of neighbours with an equal key
const runs = (list, key) =>
    list.reduce((result, item) => {
        const value = key(item);
        const previous = result[result.length - 1];
        if (previous !== undefined && previous.key === value) previous.items.push(item);
        else result.push({ key: value, items: [item] });
        return result;
    }, []);

const inlineToHtml = (content, inCodeBlock) => {
    if (content.length === 0) return '<br>';
    // one entry per character, as the rule for spaces looks at the whole block
    const characters = [];
    content.forEach(node => {
        const marks = node.marks || [];
        const link = marks.find(mark => mark.type === 'link');
        const tags = STYLE_TAGS.filter(
            ([type]) => marks.some(mark => mark.type === type) && !(inCodeBlock && type === 'code')
        ).map(([, tag]) => tag);
        const format = {
            link: link ? attributes(link.attrs, ['class', 'href', 'rel', 'target', 'title']) : null,
            tags,
        };
        if (node.type === 'image') {
            characters.push({ ...format, image: `<img${attributes(node.attrs, ['alt', 'src'])}/>`, text: '' });
        } else {
            const text = node.type === 'hardBreak' ? '\n' : node.text;
            for (let i = 0; i < text.length; i++) characters.push({ ...format, text: text[i] });
        }
    });
    const source = characters.map(character => character.text || '\u{1F4F7}').join('');
    characters.forEach((character, i) => {
        if (character.text === ' ' && (i === 0 || i === characters.length - 1 || source[i - 1] === ' ')) {
            character.text = '\u00a0';
        }
    });
    return runs(characters, character => character.link)
        .map(({ key: link, items }) => {
            const inner = runs(items, character => (character.image ? character : character.tags.join()))
                .map(run => {
                    const [{ tags, image }] = run.items;
                    const text = image || encodeText(run.items.map(character => character.text).join(''));
                    return tags.reduce((result, tag) => `<${tag}>${result}</${tag}>`, text);
                })
                .join('');
            return link === null ? inner : `<a${link}>${inner}</a>`;
        })
        .join('');
};

const isList = node => node.type === 'bulletList' || node.type === 'orderedList';

// Neighbouring lists of one kind are one list
const joinLists = nodes =>
    nodes.reduce((result, node) => {
        const previous = result[result.length - 1];
        if (previous !== undefined && isList(node) && previous.type === node.type) {
            result[result.length - 1] = { ...previous, content: previous.content.concat(node.content) };
        } else {
            result.push(node);
        }
        return result;
    }, []);

// All text of a node which may hold only one line of the stored form
const inlineContent = node => {
    if (node.type === 'text' || node.type === 'hardBreak' || node.type === 'image') return [node];
    return (node.content || []).reduce((result, child) => {
        const content = inlineContent(child);
        const separate =
            result.length > 0 && content.length > 0 && !['text', 'hardBreak', 'image'].includes(child.type);
        return result.concat(separate ? [{ type: 'hardBreak' }, ...content] : content);
    }, []);
};

const writeBlocks = (nodes, level, out) => {
    const indent = '  '.repeat(level);
    joinLists(nodes).forEach(node => {
        const content = node.content || [];
        if (isList(node)) {
            const tag = node.type === 'bulletList' ? 'ul' : 'ol';
            out.push(`${indent}<${tag}>\n`);
            content.forEach(item => {
                const lists = item.content.filter(isList);
                const text = inlineContent({ content: item.content.filter(child => !isList(child)) });
                out.push(`${indent}  <li>${inlineToHtml(text)}`);
                if (lists.length > 0) {
                    out.push('\n');
                    writeBlocks(lists, level + 2, out);
                    out.push(`${indent}  `);
                }
                out.push('</li>\n');
            });
            out.push(`${indent}</${tag}>\n`);
        } else if (node.type === 'blockquote') {
            // each paragraph of a quote is a quote of its own
            content.forEach(child => {
                if (child.type === 'paragraph') {
                    out.push(`${indent}<blockquote>${inlineToHtml(child.content || [])}</blockquote>\n`);
                } else {
                    writeBlocks([child], level, out);
                }
            });
        } else if (node.type === 'codeBlock') {
            out.push(`${indent}<pre><code>${inlineToHtml(content, true)}</code></pre>\n`);
        } else {
            const tag = node.type === 'heading' ? `h${node.attrs.level}` : 'p';
            out.push(`${indent}<${tag}>${inlineToHtml(content)}</${tag}>\n`);
        }
    });
};

export const docToHtml = doc => {
    const out = [];
    writeBlocks(doc.content || [], 0, out);
    return out.join('').trim();
};

const isUnsafe = html =>
    Array.from(parseBody(html).parentNode.querySelectorAll('*')).some(
        element =>
            ['SCRIPT', 'IFRAME', 'FRAME', 'OBJECT', 'EMBED', 'BASE', 'LINK'].includes(element.nodeName.toUpperCase()) ||
            element.hasAttribute('http-equiv') ||
            Array.from(element.attributes).some(
                ({ name, value }) =>
                    /^on/i.test(name) ||
                    // browsers ignore white space and control characters in a protocol
                    // eslint-disable-next-line no-control-regex
                    /^(javascript|vbscript|data:text)/i.test(value.replace(/[\u0000-\u0020]/g, ''))
            )
    );

// What to store after an edit: the text as it was read, if all changes were reverted
export const editedHtml = (doc, loaded) => (doc.eq(loaded.doc) ? loaded.html : docToHtml(doc.toJSON()));

// The stored text as it is, unless it has something which must not be kept
export const cleanHtml = html => (html && isUnsafe(html) ? docToHtml(htmlToDoc(html)) : html);

export const hasText = html => !EMPTY_HTML.test(html);
