/***********************************************************************************
* This file is part of Visual Define-XML Editor. A program which allows to review  *
* and edit XML files created using the CDISC Define-XML standard.                  *
* Copyright (C) 2026 Dmitry Kolosov                                                *
*                                                                                  *
* Visual Define-XML Editor is free software: you can redistribute it and/or modify *
* it under the terms of version 3 of the GNU Affero General Public License         *
*                                                                                  *
* Visual Define-XML Editor is distributed in the hope that it will be useful,      *
* but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY   *
* or FITNESS FOR A PARTICULAR PURPOSE. See the GNU Affero General Public License   *
* version 3 (http://www.gnu.org/licenses/agpl-3.0.txt) for more details.           *
***********************************************************************************/

import { report, loadApiKey, storeApiKey } from 'platform';
import { decrypt, restore } from 'utils/encryptDecrypt.js';

// The CDISC Library API key is kept in the keychain of the system: Credential Manager on Windows,
// the Secret Service (GNOME Keyring, KWallet) on Linux, the login keychain on macOS.

// One request at a time, so that the user is asked to unlock the keychain only once
let loading;

// Reads the key at the start of the application. Without a key in the settings the keychain is not
// touched, as it may ask the user to unlock it. Returns '' when there is no key.
const restoreApiKey = async (settings) => {
    const token = settings && settings.apiKey;
    if (!token) {
        return '';
    }
    if (!decrypt(token)) {
        loading = loading || loadApiKey()
            .catch(error => {
                report(`The CDISC Library API key could not be read from the system keychain. ${error.message}`);
            })
            .finally(() => { loading = undefined; });
        const key = await loading;
        if (key && !decrypt(token)) {
            restore(token, key);
        }
    }
    return decrypt(token);
};

// An empty key removes the stored one
const saveApiKey = async (key) => {
    try {
        await storeApiKey(key);
    } catch (error) {
        report(key
            ? `The API key could not be stored in the system keychain and is only kept until the application is closed. ${error.message}`
            : `The API key could not be removed from the system keychain. ${error.message}`
        );
    }
};

export { restoreApiKey, saveApiKey };
