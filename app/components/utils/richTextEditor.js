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

// Editor of a note or a review comment. The value is HTML; onChange is only called for changes made
// in the editor, and gives the initial value again when they have all been reverted
import React, { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { EditorContent, useEditor } from '@tiptap/react';
import { EditorState } from '@tiptap/pm/state';
import { Fragment, Slice } from '@tiptap/pm/model';
import { editedHtml, extensions, htmlToDoc } from 'utils/richText.js';

// Keys which edit text; other combinations with Ctrl would apply formatting, which the editor
// does not offer, or belong to the dialog around it (Ctrl+S)
const EDITING_KEYS = [
    'a',
    'c',
    'v',
    'x',
    'y',
    'z',
    'arrowleft',
    'arrowright',
    'arrowup',
    'arrowdown',
    'backspace',
    'delete',
    'home',
    'end',
];
const FORMATTING_KEYS = ['b', 'i', 'u'];

// Returns true if the editor must leave the key alone
const handleKey = (editor, event) => {
    // Tab moves the focus, in lists too
    if (event.key === 'Tab') return true;
    if (!event.ctrlKey && !event.metaKey) return false;
    if (event.key === 'Enter') {
        event.preventDefault();
        editor.commands.keyboardShortcut('Enter');
        return true;
    }
    const key = event.key.toLowerCase();
    // by the position of the key too, for keyboard layouts without Latin letters
    const letter = String.fromCharCode(event.keyCode).toLowerCase();
    // with Alt (AltGr on Windows) the key may type a character
    if (!event.altKey && (FORMATTING_KEYS.includes(key) || FORMATTING_KEYS.includes(letter))) event.preventDefault();
    return !(EDITING_KEYS.includes(key) || EDITING_KEYS.includes(letter)) || event.altKey;
};

const textOptions = {
    // one line per paragraph, empty lines included
    clipboardTextSerializer: slice => slice.content.textBetween(0, slice.content.size, '\n', '\n'),
    clipboardTextParser: (text, $context) => {
        const { schema } = $context.doc.type;
        const marks = $context.marks();
        const lines = text.split(/\r\n?|\n/);
        const paragraphs = lines.map(line =>
            schema.nodes.paragraph.create(null, line ? schema.text(line, marks) : null)
        );
        return new Slice(Fragment.fromArray(paragraphs), 1, 1);
    },
};

const RichTextEditor = ({ value, onChange, readOnly, autoFocus }) => {
    // the value the editor shows and the document it was read into
    const [loaded] = useState(() => ({ value, html: value, doc: null, content: htmlToDoc(value) }));
    const onChangeRef = useRef(onChange);
    const editorRef = useRef(null);
    const wasReadOnly = useRef(true);

    useEffect(() => {
        onChangeRef.current = onChange;
    });

    const editor = useEditor({
        extensions,
        content: loaded.content,
        editable: !readOnly,
        injectCSS: false,
        enableInputRules: false,
        enablePasteRules: false,
        editorProps: {
            ...textOptions,
            attributes: { role: 'textbox', 'aria-multiline': 'true', spellcheck: 'true' },
            handleDOMEvents: { keydown: (view, event) => handleKey(editorRef.current, event) },
        },
        onUpdate: ({ editor }) => {
            loaded.value = editedHtml(editor.state.doc, loaded);
            onChangeRef.current(loaded.value);
        },
    });

    useEffect(() => {
        editorRef.current = editor;
        // the document as read, to notice that all changes were reverted
        if (loaded.doc === null) loaded.doc = editor.state.doc;
    }, [editor, loaded]);

    // A value set from outside replaces the document and its undo history
    useEffect(() => {
        if (value === loaded.value) return;
        const { schema, plugins } = editor.state;
        editor.view.updateState(EditorState.create({ doc: schema.nodeFromJSON(htmlToDoc(value)), plugins }));
        Object.assign(loaded, { value, html: value, doc: editor.state.doc });
    }, [editor, value, loaded]);

    useEffect(() => {
        if (editor.isEditable === readOnly) editor.setEditable(!readOnly, false);
        if (autoFocus && !readOnly && wasReadOnly.current) editor.commands.focus('end');
        wasReadOnly.current = readOnly;
    }, [editor, readOnly, autoFocus]);

    return <EditorContent editor={editor} className='richText' />;
};

RichTextEditor.propTypes = {
    value: PropTypes.string.isRequired,
    onChange: PropTypes.func.isRequired,
    readOnly: PropTypes.bool,
    autoFocus: PropTypes.bool,
};

export default RichTextEditor;
