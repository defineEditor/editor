// @vitest-environment happy-dom
/* global document */
import { describe, expect, it } from 'vitest';
import { Editor } from '@tiptap/react';
import { cleanHtml, docToHtml, editedHtml, extensions, hasText, htmlToDoc } from 'utils/richText.js';
// "typed" is what the earlier draft-js editor stored for text typed into it; "read" is what it wrote
// after reading the input (draft), with what is written now where that differs
import fixtures from './fixtures/richText.json';

const rewrite = html => docToHtml(htmlToDoc(html));

const open = html => {
    const editor = new Editor({
        element: document.createElement('div'),
        extensions,
        content: htmlToDoc(html),
        injectCSS: false,
        enableInputRules: false,
        enablePasteRules: false,
    });
    return { editor, loaded: { html, doc: editor.state.doc } };
};

describe('stored notes and comments', () => {
    it.each(fixtures.typed)('writes back what was typed earlier byte for byte: $name', ({ html }) => {
        expect(rewrite(html)).toBe(html);
        expect(cleanHtml(html)).toBe(html);
    });

    it.each(fixtures.read)('reads and writes: $name', ({ input, draft, now }) => {
        const written = rewrite(input);
        expect(written).toBe(now === undefined ? draft : now);
        expect(rewrite(written)).toBe(written);
    });

    it.each([...fixtures.typed, ...fixtures.read])('is not changed by opening it: $name', ({ html, input }) => {
        const stored = html === undefined ? input : html;
        const { editor, loaded } = open(stored);
        expect(editedHtml(editor.state.doc, loaded)).toBe(stored);
        editor.destroy();
    });

    it('gives the stored text again when an edit is reverted', () => {
        const stored = 'Not in the usual form\n<p>x</p>';
        const { editor, loaded } = open(stored);
        editor.commands.insertContentAt(1, 'new ');
        expect(editedHtml(editor.state.doc, loaded)).toBe('<p>new Not in the usual form</p>\n<p>x</p>');
        editor.commands.undo();
        expect(editedHtml(editor.state.doc, loaded)).toBe(stored);
        editor.destroy();
    });

    it('stores an emptied note as a new empty one', () => {
        const { editor, loaded } = open('<p>a</p>');
        editor.commands.clearContent();
        expect(editedHtml(editor.state.doc, loaded)).toBe('<p><br></p>');
        editor.destroy();
    });

    it('knows whether there is text', () => {
        expect([undefined, '', '<p></p>', '<p><br></p>'].map(html => hasText(html || ''))).toEqual([
            false,
            false,
            false,
            false,
        ]);
        expect(hasText('<p>a</p>')).toBe(true);
        expect(hasText('<p><br></p>\n<p><br></p>')).toBe(true);
    });
});

const unsafe = /<script|<iframe|<style|\son[a-z]+\s*=|javascript:|data:text/i;

describe('unsafe content', () => {
    const cases = fixtures.read.filter(({ name }) => name.startsWith('unsafe'));

    it.each(cases)('is removed: $name', ({ input }) => {
        expect(rewrite(input)).not.toMatch(unsafe);
        expect(cleanHtml(input)).not.toMatch(unsafe);
    });

    it.each(cases)('is removed when pasted: $name', ({ input }) => {
        const { editor } = open('');
        // happy-dom cannot read the rules of a pasted <style>, which ProseMirror looks at
        editor.view.pasteHTML(input.replace(/<style>.*?<\/style>/, ''));
        expect(docToHtml(editor.getJSON())).not.toMatch(unsafe);
        editor.destroy();
    });

    it('keeps the formatting of pasted text', () => {
        const { editor } = open('');
        editor.view.pasteHTML(
            '<p><span style="font-weight:bold">b</span> <a href="https://example.com/">l</a></p><ul><li>i</li></ul>'
        );
        expect(docToHtml(editor.getJSON())).toBe(
            '<p><strong>b</strong> <a href="https://example.com/">l</a></p>\n<ul>\n  <li>i</li>\n</ul>'
        );
        editor.destroy();
    });
});
