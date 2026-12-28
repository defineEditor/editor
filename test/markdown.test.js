import { describe, expect, it } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import Markdown from 'components/utils/markdown.js';
import * as help from 'constants/help.js';

const render = (text, html) => renderToStaticMarkup(React.createElement(Markdown, { html }, text));

describe('markdown', () => {
    it('renders headings, nested lists and emphasis', () => {
        expect(render('#### About\n* **Set** a *value*\n  * `a*b`\n lazy line\n\nText\n2.')).toBe(
            '<h4>About</h4><ul><li><strong>Set</strong> a <em>value</em><ul><li><code>a*b</code>\nlazy line</li></ul></li></ul><p>Text\n2.</p>'
        );
    });

    it('wraps the items of a list with blank lines into paragraphs', () => {
        expect(render('* a\n\n* b')).toBe('<ul><li><p>a</p></li><li><p>b</p></li></ul>');
    });

    it('handles escapes, entities and delimiters without a partner', () => {
        expect(render('\\[Yes\\] &lt;x&gt; ** a** b_c_d **.\\***')).toBe('<p>[Yes] &lt;x&gt; ** a** b_c_d <strong>.*</strong></p>');
    });

    it('makes links, but not of the punctuation around an address', () => {
        expect(render('See (https://a.example/x). [NCI](https://b.example/) www.c.example, d@e.example')).toBe(
            '<p>See (<a href="https://a.example/x">https://a.example/x</a>). <a href="https://b.example/">NCI</a> ' +
            '<a href="http://www.c.example">www.c.example</a>, <a href="mailto:d@e.example">d@e.example</a></p>'
        );
    });

    it('does not turn data into markup or scripts', () => {
        expect(render('<img src=x onerror=alert(1)> <code>a</code> [b](javascript:alert(1)) ![c](http://d.example/e.png)')).toBe(
            '<p>&lt;img src=x onerror=alert(1)&gt; &lt;code&gt;a&lt;/code&gt; <a href="">b</a> ![c](<a href="http://d.example/e.png">http://d.example/e.png</a>)</p>'
        );
    });

    it('takes <code> from texts of the application only', () => {
        expect(render('* <code>a **b**</code> <b>', true)).toBe('<ul><li><code>a <strong>b</strong></code> &lt;b&gt;</li></ul>');
    });

    it('leaves no raw markers in the help texts', () => {
        for (const { content } of Object.values(help)) {
            const output = render(content, true);
            expect(output).not.toMatch(/####|&lt;\/?code|\[[^\]]*\]\(http/);
        }
    });

    it('stays fast with long input', () => {
        const start = performance.now();
        for (const text of ['*a '.repeat(10000), '['.repeat(20000), `x${' '.repeat(50000)}y`, `http://a.example/${';)'.repeat(20000)}`]) {
            render(text);
        }
        expect(performance.now() - start).toBeLessThan(3000);
    });
});
