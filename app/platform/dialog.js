// The part of Electron's dialog used by the ported handlers. Chosen paths are added to the fs scope.
import { message, open, save } from '@tauri-apps/plugin-dialog';

export const dialog = {
    // With recursive, the contents of the subfolders of a chosen folder are accessible as well
    async showOpenDialog ({ title, defaultPath, filters, properties = [], recursive = false }) {
        const multiple = properties.includes('multiSelections');
        const result = await open({
            title,
            defaultPath,
            filters,
            multiple,
            directory: properties.includes('openDirectory'),
            recursive,
        });
        const filePaths = result === null ? [] : [].concat(result);
        return { canceled: filePaths.length === 0, filePaths };
    },
    async showSaveDialog ({ title, defaultPath, filters }) {
        const filePath = await save({ title, defaultPath, filters });
        return filePath === null ? { canceled: true } : { canceled: false, filePath };
    },
    // One button, or two: the second one cancels
    async showMessageBox ({ title, message: text, type, buttons }) {
        const options = { title, kind: type === 'error' ? 'error' : type === 'question' ? 'warning' : 'info' };
        if (buttons !== undefined && buttons.length === 2) {
            options.buttons = { ok: buttons[0], cancel: buttons[1] };
        }
        const result = await message(text, options);
        return { response: options.buttons === undefined || result === buttons[0] || result === 'Ok' ? 0 : 1 };
    },
};
