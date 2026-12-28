import { describe, expect, it } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import highlight from 'utils/highlight.js';
import CodeBlock from 'components/utils/codeBlock.js';

// Tokens as "type:text", nested ones in brackets, plain text as it is
const short = content => (typeof content === 'string' ? content : content.map(token => (
    typeof token === 'string' ? token : `[${token.type}:${short(token.content)}]`
)).join(''));
const text = content => (typeof content === 'string' ? content : content.map(token => (typeof token === 'string' ? token : text(token.content))).join(''));
const render = props => renderToStaticMarkup(React.createElement(CodeBlock, props));

describe('highlight', () => {
    it('knows SAS', () => {
        expect(short(highlight('* c;\n%let a = "b";\nproc sort data=x; run;', 'sas'))).toBe(
            '[comment:* c;]\n[macro-keyword:%let] a [operator:=] [string:"b"][punctuation:;]\n' +
            '[step:proc sort] [proc-args:[arg:data][operator:=][arg-value:x][punctuation:;]] [step:run][punctuation:;]'
        );
    });

    it('knows R', () => {
        expect(short(highlight('x <- c(1L, "#") # y', 'r'))).toBe(
            'x [operator:<-] c[punctuation:(][number:1L][punctuation:,] [string:"#"][punctuation:)] [comment:# y]'
        );
    });

    it('knows Python, also inside of f-strings', () => {
        expect(short(highlight('def f(): return f"{len(a)!r}"', 'python'))).toBe(
            '[keyword:def] [function:f][punctuation:(][punctuation:)][punctuation::] [keyword:return] ' +
            '[string-interpolation:[string:f"][interpolation:[punctuation:{][builtin:len][punctuation:(]a[punctuation:)]' +
            '[conversion-option:!r][punctuation:}]][string:"]]'
        );
    });

    it('keeps all of the text, also with unclosed quotes and comments', () => {
        const code = 'a = "b\n/* c\n\'d\n"""e\nf"{';
        for (const language of ['sas', 'r', 'python', 'java', 'constructor']) {
            expect(text(highlight(code, language))).toBe(code);
        }
    });

    it('is fast enough for a large program', () => {
        const code = 'data a; set b; if x = "y" then z = 1; /* c */ run;\n'.repeat(5000);
        const start = performance.now();
        highlight(code, 'sas');
        expect(performance.now() - start).toBeLessThan(3000);
    });
});

describe('code block', () => {
    it('renders tokens with their aliases, never markup of the code', () => {
        expect(render({ code: '%if <b>', language: 'sas' })).toContain('<span class="token macro-keyword keyword">%if</span>');
        expect(render({ code: '</code><img>', language: 'r' })).not.toContain('<img');
    });

    it('numbers the lines, without one for a line break at the end', () => {
        const output = render({ code: 'a\r\nb\n', language: 'r', lineNumbers: true });
        expect(output).toBe('<pre class="language-r line-numbers" tabindex="0"><code class="language-r">a\nb\n' +
            '<span class="line-numbers-rows" aria-hidden="true"><span></span><span></span></span></code></pre>');
        expect(render({ code: 'a', language: 'r' })).not.toContain('line-numbers');
    });
});
