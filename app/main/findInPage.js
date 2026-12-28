// @ts-check
/***********************************************************************************
* This file is part of Visual Define-XML Editor. A program which allows to review  *
* and edit XML files created using the CDISC Define-XML standard.                  *
* Copyright (C) 2021 Dmitry Kolosov                                                *
*                                                                                  *
* Visual Define-XML Editor is free software: you can redistribute it and/or modify *
* it under the terms of version 3 of the GNU Affero General Public License         *
*                                                                                  *
* Visual Define-XML Editor is distributed in the hope that it will be useful,      *
* but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY   *
* or FITNESS FOR A PARTICULAR PURPOSE. See the GNU Affero General Public License   *
* version 3 (http://www.gnu.org/licenses/agpl-3.0.txt) for more details.           *
***********************************************************************************/

import React from 'react';
import { createRoot } from 'react-dom/client';
import { ipcRenderer } from 'platform';
import { createFinder } from 'utils/find.js';

// The find bar of the window the app runs in
class FindInPage {
    constructor () {
        this.container = null;
        /** @type {import('react-dom/client').Root | null} */
        this.root = null;
        /** @type {any} */
        this.finder = null;
    }

    async openFindInPage () {
        // Loaded on first use; the handlers are also run without a document
        const { default: FindInPageBar } = await import('components/utils/findInPage.js');
        if (this.container !== null) {
            const input = this.container.querySelector('input');
            if (input !== null) input.focus();
            return;
        }
        this.container = document.createElement('div');
        this.container.style.cssText = 'position: fixed; right: 490px; bottom: 60px; z-index: 2000;';
        document.body.appendChild(this.container);
        this.finder = createFinder(document.body, this.container);
        this.root = createRoot(this.container);
        this.root.render(React.createElement(FindInPageBar));
    }

    closeFindInPage () {
        if (this.container !== null) {
            this.finder.clear();
            if (this.root !== null) this.root.unmount();
            this.container.remove();
            this.container = null;
        }
    }

    findInPageNext ({ text, options }) {
        if (this.finder !== null && this.container !== null) {
            ipcRenderer.send('foundInPage', this.finder.find(text, options));
        }
    }

    findInPageClear () {
        if (this.container !== null) {
            this.finder.clear();
        }
    }
}

export default FindInPage;
