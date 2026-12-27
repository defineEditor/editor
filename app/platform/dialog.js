// The part of Electron's dialog used by the ported handlers. Chosen paths are added to the fs scope.
import { open } from '@tauri-apps/plugin-dialog';

export const dialog = {
    async showOpenDialog ({ title, defaultPath, filters, properties = [] }) {
        const multiple = properties.includes('multiSelections');
        const result = await open({
            title,
            defaultPath,
            filters,
            multiple,
            directory: properties.includes('openDirectory'),
        });
        const filePaths = result === null ? [] : [].concat(result);
        return { canceled: filePaths.length === 0, filePaths };
    },
};
