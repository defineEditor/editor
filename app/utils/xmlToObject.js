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
// XML as a plain object. It replaces the xml2js package and reproduces its result for the options below, also
// in the odd cases (an element called "constructor" gives an array which starts with the inherited property).
// No platform access: also runs in a worker.
import sax from 'sax';

/**
 * @typedef {object} XmlOptions
 * @property {boolean} [explicitArray] Children are arrays even if there is only one. Default true
 * @property {boolean} [mergeAttrs] Attributes are properties of the element instead of being in "$"
 * @property {string} [charkey] Property of the text of an element which has attributes or children. Default "_"
 * @property {boolean} [trim] Trim the texts
 * @property {(name: string) => string} [tagName]
 * @property {(name: string) => string} [attrName]
 * @property {(value: string) => string} [attrValue]
 */

// Assigning to "__proto__" would change the prototype instead of adding a property
const define = (obj, key, value) => {
    if (key === '__proto__') {
        Object.defineProperty(obj, key, { value, writable: true, enumerable: true, configurable: true });
    } else {
        obj[key] = value;
    }
};

const isEmptyObject = obj => typeof obj === 'object' && Object.keys(obj).length === 0;

/**
 * Throws the first error of the XML before the end of the root element; what follows the root is not checked.
 *
 * @param {string} xml
 * @param {XmlOptions} [options]
 * @returns {any} null if there is no element
 */
const xmlToObject = (xml, options = {}) => {
    const { explicitArray = true, mergeAttrs = false, charkey = '_', trim = false, tagName, attrName, attrValue } = options;
    let text = xml.toString();
    if (text.trim() === '') {
        return null;
    }
    if (text.charCodeAt(0) === 0xFEFF) {
        text = text.slice(1);
    }

    /** @type {any[]} */
    const stack = [];
    /** @type {any} */
    let result = null;

    const add = (obj, key, value) => {
        // Inherited properties count as present
        if (!(key in obj)) {
            define(obj, key, explicitArray ? [value] : value);
        } else {
            if (!Array.isArray(obj[key])) {
                define(obj, key, [obj[key]]);
            }
            obj[key].push(value);
        }
    };

    const addText = chunk => {
        const parent = stack[stack.length - 1];
        if (parent) {
            parent[charkey] += chunk;
        }
        return parent;
    };

    const parser = sax.parser(true, { trim: false, normalize: false });
    parser.onerror = error => { throw error; };
    parser.ontext = addText;
    parser.oncdata = chunk => {
        const parent = addText(chunk);
        if (parent) {
            // Keeps a text of whitespace only
            parent.cdata = true;
        }
    };
    parser.onopentag = node => {
        /** @type {any} */
        const obj = { [charkey]: '' };
        for (const key of Object.keys(node.attributes)) {
            if (!mergeAttrs && !('$' in obj)) {
                obj.$ = {};
            }
            const value = attrValue ? attrValue(node.attributes[key]) : node.attributes[key];
            const name = attrName ? attrName(key) : key;
            if (mergeAttrs) {
                add(obj, name, value);
            } else {
                define(obj.$, name, value);
            }
        }
        obj['#name'] = tagName ? tagName(node.name) : node.name;
        stack.push(obj);
    };
    parser.onclosetag = () => {
        let obj = stack.pop();
        const nodeName = obj['#name'];
        delete obj['#name'];
        const cdata = obj.cdata === true;
        if (cdata) {
            delete obj.cdata;
        }
        let whitespace;
        if (obj[charkey].match(/^\s*$/) && !cdata) {
            whitespace = obj[charkey];
            delete obj[charkey];
        } else {
            if (trim) {
                obj[charkey] = obj[charkey].trim();
            }
            if (Object.keys(obj).length === 1 && charkey in obj) {
                obj = obj[charkey];
            }
        }
        // An element without content is its whitespace
        if (isEmptyObject(obj)) {
            obj = whitespace;
        }
        if (stack.length > 0) {
            add(stack[stack.length - 1], nodeName, obj);
        } else if (result === null) {
            result = {};
            define(result, nodeName, obj);
        }
    };

    try {
        parser.write(text).close();
    } catch (error) {
        if (result === null) {
            throw error;
        }
    }
    return result;
};

export default xmlToObject;
