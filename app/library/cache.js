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

// The answers of the CDISC Library and the list of the NCI site are kept in an IndexedDB database.
// The connection is closed after each use.
const databaseName = 'cdiscLibrary-store';
const storeName = 'cdiscLibrary';

/** @returns {Promise<IDBDatabase>} */
const open = () => new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(storeName);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
});

/**
 * @template T
 * @param {IDBTransactionMode} mode
 * @param {(store: IDBObjectStore) => IDBRequest<T>} action
 * @returns {Promise<T>} the result, once the changes are stored
 */
const run = async (mode, action) => {
    const database = await open();
    try {
        return await new Promise((resolve, reject) => {
            const transaction = database.transaction(storeName, mode);
            const request = action(transaction.objectStore(storeName));
            transaction.oncomplete = () => resolve(request.result);
            transaction.onabort = () => reject(transaction.error);
        });
    } finally {
        database.close();
    }
};

export const getCached = id => run('readonly', store => store.get(id));

export const putCached = (id, value) => run('readwrite', store => store.put(value, id));

export const countCached = () => run('readonly', store => store.count());

export const clearCache = () => run('readwrite', store => store.clear());

const forgetPrefix = prefix => run('readwrite', store => store.delete(IDBKeyRange.bound(prefix, prefix + '\uffff')));

/** The list of products and the root pages, which change with new versions of standards */
export const forgetProducts = async () => {
    await run('readwrite', store => store.delete('products'));
    await forgetPrefix('r/');
};

/** The list of the NCI site */
export const forgetNciList = () => forgetPrefix('nci/');
