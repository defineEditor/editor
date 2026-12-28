// @ts-check
// Writes the XML of createDefine. It replaces the xmlbuilder package and reproduces its output
// byte for byte, so Define-XML files do not change: see test/xmlWriter.test.js before editing.

/**
 * @typedef {{ indent?: string, newline?: string, offset?: number }} FormatOptions
 * @typedef {{ value: string } | { comment: string } | XmlElement} XmlNode
 */

// NUL, U+FFFE, U+FFFF and lone surrogates, for names and comments
const illegalChar = /[\0\uFFFE\uFFFF]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?:[^\uD800-\uDBFF]|^)[\uDC00-\uDFFF]/;

/** @param {string} string */
function assertLegalChar (string) {
    const match = string.match(illegalChar);
    if (match) {
        throw new Error('Invalid character in string: ' + string + ' at index ' + match.index);
    }
    return string;
}

// Texts pasted from other programs can have characters which XML 1.0 does not allow: one of them would make
// the file unreadable. Vertical tabs and form feeds are line breaks of word processors
/** @param {string} text */
const legalText = text => text
    .replace(/[\v\f]/g, '\n')
    // eslint-disable-next-line no-control-regex
    .replace(/[\0-\x08\x0e-\x1f\ufffe\uffff]|\p{Surrogate}/gu, '');

/** @param {string} text */
const escapeText = text => legalText(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\r/g, '&#xD;');

/** @param {string} value */
export const escapeAttribute = value => legalText(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/"/g, '&quot;')
    .replace(/\t/g, '&#x9;')
    .replace(/\n/g, '&#xA;')
    .replace(/\r/g, '&#xD;');

/** @param {any} value */
const isObject = value => !!value && (typeof value === 'object' || typeof value === 'function');

class XmlElement {
    /** @param {string} name */
    constructor (name) {
        this.name = assertLegalChar('' + name);
        /** @type {Map<string, string>} */
        this.attributes = new Map();
        /** @type {XmlNode[]} */
        this.children = [];
    }

    /**
     * @param {string} name
     * @param {any} value
     */
    att (name, value) {
        if (value === undefined || value === null) {
            throw new Error(`Missing attribute value: ${name} of <${this.name}>`);
        }
        this.attributes.set(name, escapeAttribute('' + value));
        return this;
    }

    /** @param {any} value */
    text (value) {
        if (value === undefined || value === null) {
            throw new Error(`Missing element text of <${this.name}>`);
        }
        this.children.push({ value: escapeText('' + value) });
        return this;
    }

    /** @param {string} comment */
    com (comment) {
        const text = '' + comment;
        if (text.includes('--')) {
            throw new Error('Comment text cannot contain double-hypen: ' + text);
        }
        this.children.push({ comment: assertLegalChar(text) });
        return this;
    }

    /**
     * Adds child elements: ele('Name', 'text'), or ele(object) where each key is an element name,
     * '@name' is an attribute, '#text' is text and an array repeats the element. An empty object or
     * array gives an empty element.
     * @param {any} name
     * @param {any} [value]
     * @returns {XmlElement} the last element added
     */
    ele (name, value) {
        let last = /** @type {XmlElement} */ (this);
        if (isObject(name) && Object.keys(name).length === 0) {
            throw new Error(`Could not create any elements in <${this.name}>`);
        }
        if (Array.isArray(name)) {
            name.forEach(item => { last = this.ele(item); });
        } else if (isObject(name)) {
            Object.keys(name).forEach(key => {
                let child = name[key];
                if (isObject(child) && Object.keys(child).length === 0) {
                    child = null;
                }
                if (key.startsWith('@')) {
                    this.att(key.slice(1), child);
                } else if (Array.isArray(child)) {
                    child.forEach(item => { last = this.ele({ [key]: item }); });
                } else if (isObject(child)) {
                    last = this.ele(key);
                    last.ele(child);
                } else {
                    last = this.ele(key, child);
                }
            });
        } else if (name.startsWith('#text')) {
            this.text(value);
        } else {
            last = new XmlElement(name);
            if (value !== undefined && value !== null) {
                last.text(value);
            }
            this.children.push(last);
        }
        return last;
    }

    // The element is moved, not copied
    /** @param {XmlElement} element */
    importDocument (element) {
        this.children.push(element);
        return this;
    }

    /**
     * The element as indented XML, ending with a line break
     * @param {FormatOptions} [options]
     */
    toString ({ indent = '  ', newline = '\n', offset = 0 } = {}) {
        /** @type {string[]} */
        const out = [];
        /**
         * @param {XmlElement} element
         * @param {number} level
         */
        const write = (element, level) => {
            const space = indent.repeat(Math.max(level + offset, 0));
            let start = space + '<' + element.name;
            element.attributes.forEach((value, name) => { start += ' ' + name + '="' + value + '"'; });
            const { children } = element;
            if (children.every(child => 'value' in child && child.value === '')) {
                out.push(start, '/>', newline);
            } else if (children.length === 1 && 'value' in children[0]) {
                out.push(start, '>', children[0].value, '</', element.name, '>', newline);
            } else {
                out.push(start, '>', newline);
                const childSpace = indent.repeat(Math.max(level + 1 + offset, 0));
                children.forEach(child => {
                    if ('value' in child) {
                        out.push(childSpace, child.value, newline);
                    } else if ('comment' in child) {
                        out.push(childSpace, '<!-- ', child.comment, ' -->', newline);
                    } else {
                        write(child, level + 1);
                    }
                });
                out.push(space, '</', element.name, '>', newline);
            }
        };
        write(this, 0);
        return out.join('');
    }
}

export default {
    /** @param {string} name */
    create: name => new XmlElement(name),
};
