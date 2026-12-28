import { describe, expect, it } from 'vitest';
import xmlToObject from 'utils/xmlToObject.js';
import { parseNciOdm } from 'library/nciOdm.js';

// The expected objects and messages are those of xml2js 0.6.2, which this module replaced
describe('XML as an object', () => {
    it('keeps attributes, texts and children', () => {
        expect(xmlToObject('\uFEFF<?xml version="1.0"?><a x="1 &amp; 2">\n <b> t </b><b/><c> </c><!-- d --></a>'))
            .toStrictEqual({ a: { $: { x: '1 & 2' }, b: [' t ', ''], c: [' '] } });
        expect(xmlToObject('<a x="">s<b>t</b>u</a>')).toStrictEqual({ a: { _: 'su', $: { x: '' }, b: ['t'] } });
        expect(xmlToObject('<a><![CDATA[ <x> ]]></a>')).toStrictEqual({ a: ' <x> ' });
        expect(xmlToObject('<a><![CDATA[ ]]></a>')).toStrictEqual({ a: ' ' });
    });

    it('returns null without an element', () => {
        for (const xml of ['', ' \n', '\uFEFF', '<!-- a -->']) {
            expect(xmlToObject(xml)).toBeNull();
        }
    });

    it('treats names of inherited properties as xml2js did', () => {
        const { a } = xmlToObject('<a><constructor>1</constructor><__proto__>2</__proto__></a>');
        expect(Object.getPrototypeOf(a)).toBe(Object.prototype);
        expect(a.constructor).toEqual([Object, '1']);
        expect(Object.getOwnPropertyDescriptor(a, '__proto__').value).toEqual([Object.prototype, '2']);
        expect({}.polluted).toBeUndefined();
    });

    it('throws the first error', () => {
        expect(() => xmlToObject('<a></b></a>')).toThrow('Unexpected close tag\nLine: 0\nColumn: 7\nChar: >');
        expect(() => xmlToObject('<a><b>')).toThrow('Unclosed root tag');
        expect(() => xmlToObject('text')).toThrow('Non-whitespace before first tag.');
    });

    it('does not check what follows the root element', () => {
        for (const xml of ['<a>1</a>junk', '<a>1</a><b>2</b>', '<a>1</a><b', '<a>1</a></a>']) {
            expect(xmlToObject(xml)).toStrictEqual({ a: '1' });
        }
    });

    it('reads NCI files without namespaces and with trimmed values', () => {
        expect(parseNciOdm('<o:a o:x=" 1\r\n2 "><o:b> t </o:b><c d="1">u</c><e/><e/></o:a>')).toStrictEqual({
            a: { _x: '1 2', b: 't', c: { '#text': 'u', _d: '1' }, e: ['', ''] },
        });
    });
});
