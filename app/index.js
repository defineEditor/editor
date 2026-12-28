/***********************************************************************************
* This file is part of Visual Define-XML Editor. A program which allows to review  *
* and edit XML files created using the CDISC Define-XML standard.                  *
* Copyright (C) 2018 Dmitry Kolosov                                                *
*                                                                                  *
* Visual Define-XML Editor is free software: you can redistribute it and/or modify *
* it under the terms of version 3 of the GNU Affero General Public License         *
*                                                                                  *
* Visual Define-XML Editor is distributed in the hope that it will be useful,      *
* but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY   *
* or FITNESS FOR A PARTICULAR PURPOSE. See the GNU Affero General Public License   *
* version 3 (http://www.gnu.org/licenses/agpl-3.0.txt) for more details.           *
***********************************************************************************/

import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { bus } from 'platform';
import store from 'store/index.js';
import App from 'core/app.js';
import { loadModals } from 'components/modal/lazyModals.js';
import backup from 'utils/backup.js';
import snackbar from 'utils/snackbar.js';
import saveState from 'utils/saveState.js';
import sendDefineObject from 'utils/sendDefineObject.js';
import loadDefineObject from 'utils/loadDefineObject.js';
import loadControlledTerminology from 'utils/loadControlledTerminology.js';
import '@fontsource-variable/inter';
import '@fontsource-variable/jetbrains-mono';
import 'css/app.global.css';

// Stardard events
bus.on('sendDefineObjectToMain', sendDefineObject);
bus.on('loadDefineObjectToRender', loadDefineObject);
bus.on('loadControlledTerminologyToRender', loadControlledTerminology);
bus.on('saveState', saveState);
bus.on('backupFinished', backup);
bus.on('snackbar', snackbar);

createRoot(document.getElementById('root')).render(
    <Provider store={store}>
        <App />
    </Provider>
);

setTimeout(loadModals, 1000);
