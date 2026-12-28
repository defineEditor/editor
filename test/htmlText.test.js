import { describe, expect, it } from 'vitest';
import { htmlToText, textToHtml } from 'utils/htmlText.js';
import { getNote } from 'utils/defineStructureUtils.js';

describe('plain text and HTML', () => {
    it('escapes every special character once', () => {
        expect(textToHtml('a < b && c > d\r\ne < f')).toBe('a &lt; b &amp;&amp; c &gt; d<br/>e &lt; f');
    });

    it('gives the text back', () => {
        const text = 'if x < 5 & y > "1", keep &lt; and &amp;';
        expect(htmlToText(textToHtml(text))).toBe(text);
    });

    it('gives notes without tags and character codes', () => {
        expect(getNote({ note: '<p>Age &lt;&nbsp;18 &amp; <strong>male</strong></p>' })).toBe('Age < 18 & male');
        expect(getNote({})).toBe('');
    });
});
