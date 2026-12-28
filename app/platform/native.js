// @ts-check
// The application's own commands (src-tauri/src/files.rs)
import { invoke } from '@tauri-apps/api/core';

const call = async (command, args, options) => {
    try {
        return await invoke(command, args, options);
    } catch (error) {
        const result = /** @type {Error & { code?: string }} */ (new Error(String(error)));
        if (result.message.startsWith('forbidden path')) {
            result.code = 'EFORBIDDEN';
        } else if (/os error [23]\)/.test(result.message)) {
            result.code = 'ENOENT';
        }
        throw result;
    }
};

// Atomically writes a file which the user has chosen in a dialog. data: Uint8Array or string.
export const writeUserFile = (file, data) => call(
    'write_user_file',
    typeof data === 'string' ? new TextEncoder().encode(data) : data,
    { headers: { path: encodeURIComponent(file) } },
);
// Copies the bundled Define-XML 2.0 stylesheet to a location relative to a written XML file
export const writeStylesheet = (xmlPath, location) => call('write_stylesheet', { xmlPath, location });
export const openDocumentFile = (file) => call('open_document', { path: file });
export const restartApp = () => call('restart_app');

const encoded = data => typeof data === 'string' ? new TextEncoder().encode(data) : data;
// Shows XML (string or Uint8Array) through the bundled stylesheet in a preview window. folder: where
// the file is, if known, for its links to documents.
export const showPreview = (content, folder) => call(
    'show_preview',
    encoded(content),
    { headers: folder === undefined ? {} : { base: encodeURIComponent(folder) } },
);
// Writes HTML or PDF, by the extension of file, which has been chosen in a dialog
export const exportDocument = (file, xml, stylesheetLocation = '') => call(
    'export_document',
    encoded(xml),
    { headers: { path: encodeURIComponent(file), stylesheet: encodeURIComponent(stylesheetLocation) } },
);
// PDF files are shown in the application, at a page (page=N) or named destination
export const showDocument = (file, fragment = '') => call('show_document', { path: file, fragment });
// An https GET made by the application (CDISC Library, NCI site): see library/coreObject.js for the answer
export const libraryRequest = (url, headers) => call('library_request', { url, headers });
// The CDISC Library API key in the keychain of the system
/** @returns {Promise<string | null>} */
export const loadApiKey = () => call('load_api_key');
export const storeApiKey = (key) => call('store_api_key', { key });
// The data of the Electron version: a summary or null, and a copy of it into the staging folder of
// replaceDataFiles (src-tauri/src/old_data.rs)
/** @returns {Promise<{ defines: number, terminology: number, size: number, modified: number, startedWithFile: boolean } | null>} */
export const findOldData = () => call('find_old_data');
/** @returns {Promise<string[]>} the names created in the staging folder */
export const copyOldData = () => call('copy_old_data');
