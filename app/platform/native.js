// The application's own commands (src-tauri/src/files.rs)
import { invoke } from '@tauri-apps/api/core';

const call = async (command, args, options) => {
    try {
        return await invoke(command, args, options);
    } catch (error) {
        const result = new Error(String(error));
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
