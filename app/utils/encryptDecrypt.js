/***********************************************************************************
* This file is part of Visual Define-XML Editor. A program which allows to review  *
* and edit XML files created using the CDISC Define-XML standard.                  *
* Copyright (C) 2019 Dmitry Kolosov                                                *
*                                                                                  *
* Visual Define-XML Editor is free software: you can redistribute it and/or modify *
* it under the terms of version 3 of the GNU Affero General Public License         *
*                                                                                  *
* Visual Define-XML Editor is distributed in the hope that it will be useful,      *
* but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY   *
* or FITNESS FOR A PARTICULAR PURPOSE. See the GNU Affero General Public License   *
* version 3 (http://www.gnu.org/licenses/agpl-3.0.txt) for more details.           *
***********************************************************************************/

// Credentials are kept in memory for the current session only and are never written to disk:
// what gets stored in the settings is a random token which means nothing after a restart.
// Values saved by earlier versions therefore decrypt to '' and have to be entered again.
/* global crypto */
const secrets = new Map();

const encrypt = (text) => {
    if (!text) {
        return '';
    }
    for (const [token, secret] of secrets) {
        if (secret === text) {
            return token;
        }
    }
    const random = Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0'));
    const token = 'session:' + random.join('');
    secrets.set(token, text);
    return token;
};

const decrypt = (token) => secrets.get(token) || '';

export { encrypt, decrypt };
export default { encrypt, decrypt };
