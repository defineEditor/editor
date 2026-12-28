// @ts-check
// Controlled Terminology files of the NCI site
// Ported from cla-wrapper, Copyright (c) 2019 Dmitry Kolosov, Sergei Krivtcov. MIT License: see LICENSE
// in this folder.
import xmlToObject from '../utils/xmlToObject.js';

const localName = name => name.replace(/^[^:]*:/, '');

// Elements and attributes without namespace prefixes, attributes prefixed with "_", text next to
// attributes in "#text", repeated elements as arrays. Values are strings with entities decoded.
const options = {
    explicitArray: false,
    mergeAttrs: true,
    charkey: '#text',
    trim: true,
    tagName: localName,
    attrName: name => '_' + localName(name),
    attrValue: value => value.replace(/\n/g, ' ').trim(),
};

/** @returns {any} */
export const parseNciOdm = xml => xmlToObject(xml.replace(/\r\n?/g, '\n'), options);
