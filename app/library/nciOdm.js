// @ts-check
// Controlled Terminology files of the NCI site
// Ported from cla-wrapper, Copyright (c) 2019 Dmitry Kolosov, Sergei Krivtcov. MIT License: see LICENSE
// in this folder.
import xml2js from 'xml2js';

const localName = name => name.replace(/^[^:]*:/, '');

// Elements and attributes without namespace prefixes, attributes prefixed with "_", text next to
// attributes in "#text", repeated elements as arrays. Values are strings with entities decoded.
const options = {
    explicitArray: false,
    mergeAttrs: true,
    charkey: '#text',
    trim: true,
    tagNameProcessors: [localName],
    attrNameProcessors: [name => '_' + localName(name)],
    attrValueProcessors: [value => value.replace(/\n/g, ' ').trim()],
};

/** @returns {any} */
export const parseNciOdm = xml => {
    let result;
    let failure;
    // Calls back before it returns
    new xml2js.Parser(options).parseString(xml.replace(/\r\n?/g, '\n'), (error, data) => {
        failure = error;
        result = data;
    });
    if (failure) {
        throw failure;
    }
    return result;
};
