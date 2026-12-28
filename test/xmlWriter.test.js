// The expected strings are the output of xmlbuilder 10, which this writer replaced
import { describe, expect, it } from 'vitest';
import xmlWriter from 'utils/xmlWriter.js';

const create = () => xmlWriter.create('Root');
const xml = element => element.toString({ indent: '  ', newline: '\n', offset: 1 });
const lines = (...rows) => rows.join('\n') + '\n';

describe('xmlWriter', () => {
    it('writes attributes, children, repeated elements and comments', () => {
        const root = create().att('OID', 'A').att('Version', 0);
        root.com('Definitions ');
        root.ele({ 'def:List': { '@Flag': false, 'Item': [{ '@Name': 'one' }, 'two', 3] } });
        root.ele('Name', 'study');
        expect(xml(root)).toBe(lines(
            '  <Root OID="A" Version="0">',
            '    <!-- Definitions  -->',
            '    <def:List Flag="false">',
            '      <Item Name="one"/>',
            '      <Item>two</Item>',
            '      <Item>3</Item>',
            '    </def:List>',
            '    <Name>study</Name>',
            '  </Root>',
        ));
    });

    it('writes empty elements for missing values, empty strings, objects and arrays', () => {
        const root = create();
        root.ele('A', undefined);
        root.ele('B', '');
        root.ele({ C: null, D: {}, E: [], F: { '#text': '' } });
        expect(xml(root)).toBe(lines('  <Root>', '    <A/>', '    <B/>', '    <C/>', '    <D/>', '    <E/>', '    <F/>', '  </Root>'));
    });

    it('puts text on its own line when the element also has children', () => {
        const root = create();
        root.ele({ A: { '#text': 'text', '@x': '1', 'B': 'b' } });
        expect(xml(root)).toBe(lines('  <Root>', '    <A x="1">', '      text', '      <B>b</B>', '    </A>', '  </Root>'));
    });

    it('escapes element text', () => {
        const root = create();
        root.ele('A', '&<>"\'\r\n\t &amp; ]]>\u0001\v2');
        expect(xml(root)).toContain('<A>&amp;&lt;&gt;"\'&#xD;\n\t &amp;amp; ]]&gt;\n2</A>');
    });

    it('escapes attribute values', () => {
        const root = create().att('a', '&<>"\'\r\n\t\u0001\ud800\0');
        expect(xml(root)).toBe('  <Root a="&amp;&lt;>&quot;\'&#xD;&#xA;&#x9;"/>\n');
    });

    it('keeps surrogate pairs, leaves out what XML does not allow, and rejects it in comments', () => {
        const root = create();
        root.ele('A', '\ud83d\ude00');
        expect(xml(root)).toContain('<A>\ud83d\ude00</A>');
        const clean = { '\0': '', '\ud800': '', '\udc00': '', 'a\ufffe': 'a', '\uffff': '', '\ud83d\ude00\udc00': '\ud83d\ude00' };
        Object.keys(clean).forEach(text => {
            const element = create();
            element.ele('A', `x${text}y`);
            expect(xml(element)).toContain(`<A>x${clean[text]}y</A>`);
            expect(() => create().com(text)).toThrow('Invalid character');
        });
    });

    it('rejects missing values and double hyphens in comments', () => {
        expect(() => create().att('a', undefined)).toThrow();
        expect(() => create().ele({ '@a': {} })).toThrow();
        expect(() => create().ele({ '#text': null })).toThrow();
        expect(() => create().ele({})).toThrow();
        expect(() => create().com('a -- b')).toThrow('double-hypen');
    });

    it('imports an element', () => {
        const root = xmlWriter.create('Root');
        const study = xmlWriter.create('Study');
        study.ele('A', 'x\r\ny');
        root.ele('B', 'own');
        root.importDocument(study);
        expect(xml(root)).toBe(lines('  <Root>', '    <B>own</B>', '    <Study>', '      <A>x&#xD;\ny</A>', '    </Study>', '  </Root>'));
    });

    it('uses the given line break and no offset by default', () => {
        const root = create();
        root.ele('A', 'a');
        expect(root.toString({ newline: '\r\n' })).toBe('<Root>\r\n  <A>a</A>\r\n</Root>\r\n');
    });
});
