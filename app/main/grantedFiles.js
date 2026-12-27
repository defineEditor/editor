// Files and folders chosen by the user stay accessible across restarts. For a stored path without
// access (e.g. taken over from another installation) the user is asked, with that path preselected.
import { dialog, fs, writeUserFile } from 'platform';

// Writes a file and returns where, or undefined if the user cancelled
export async function writeGrantedFile (filePath, data, { title, filters } = {}) {
    try {
        await writeUserFile(filePath, data);
        return filePath;
    } catch (error) {
        if (error.code !== 'EFORBIDDEN') {
            throw error;
        }
    }
    const result = await dialog.showSaveDialog({ title, filters, defaultPath: filePath });
    if (result.canceled) {
        return undefined;
    }
    await writeUserFile(result.filePath, data);
    return result.filePath;
}

// Runs action(folder), asking for the folder if it is not accessible. Returns undefined if cancelled.
export async function withGrantedFolder (folder, { title, recursive }, action) {
    try {
        return await action(folder);
    } catch (error) {
        if (error.code !== 'EFORBIDDEN') {
            throw error;
        }
    }
    const result = await dialog.showOpenDialog({ title, defaultPath: folder, properties: ['openDirectory'], recursive });
    return result.canceled ? undefined : action(result.filePaths[0]);
}

export async function readGrantedFile (filePath, { title, filters } = {}) {
    try {
        return await fs.readFile(filePath);
    } catch (error) {
        if (error.code !== 'EFORBIDDEN') {
            throw error;
        }
    }
    const result = await dialog.showOpenDialog({ title, filters, defaultPath: filePath, properties: ['openFile'] });
    if (result.canceled) {
        throw new Error('No access to ' + filePath);
    }
    return fs.readFile(result.filePaths[0]);
}
