// @ts-check
// Replaces files and folders of the data directory as a whole: the old ones are moved aside and
// a journal is kept until all new ones are in place, so an interrupted replacement can be undone.
import { fs } from './fs.js';
import { path } from './path.js';

const places = dataDir => ({
    journal: path.join(dataDir, 'restore-journal.json'),
    staging: path.join(dataDir, 'restore-new'),
    previous: path.join(dataDir, 'restore-previous'),
});

const discard = async (directory) => {
    if (await fs.exists(directory)) {
        await fs.rm(directory);
    }
};

// Undo an unfinished replacement. Returns true if there was one.
export async function recoverDataFiles (dataDir) {
    const { journal, staging, previous } = places(dataDir);
    if (!(await fs.exists(journal))) {
        return false;
    }
    for (const { name, existed } of JSON.parse(await fs.readFile(journal, 'utf8'))) {
        const live = path.join(dataDir, name);
        const saved = path.join(previous, name);
        const movedOld = await fs.exists(saved);
        const movedNew = !existed && !(await fs.exists(path.join(staging, name)));
        if ((movedOld || movedNew) && (await fs.exists(live))) {
            await fs.rm(live);
        }
        if (movedOld) {
            await fs.rename(saved, live);
        }
    }
    await fs.unlink(journal);
    return true;
}

// prepare(staging) creates the new files and returns their names; it must throw if they are not usable
export async function replaceDataFiles (dataDir, prepare) {
    const { journal, staging, previous } = places(dataDir);
    await recoverDataFiles(dataDir);
    await discard(staging);
    await discard(previous);
    await fs.mkdir(staging, { recursive: true });
    try {
        const names = await prepare(staging);
        const entries = [];
        for (const name of names) {
            entries.push({ name, existed: await fs.exists(path.join(dataDir, name)) });
        }
        await fs.mkdir(previous, { recursive: true });
        await fs.writeFile(journal, JSON.stringify(entries));
        for (const { name, existed } of entries) {
            if (existed) {
                await fs.rename(path.join(dataDir, name), path.join(previous, name));
            }
            await fs.rename(path.join(staging, name), path.join(dataDir, name));
        }
        await fs.unlink(journal);
    } catch (error) {
        await recoverDataFiles(dataDir);
        await discard(staging);
        throw error;
    }
    // The new data is in place: leftovers are removed by the next replacement if this fails
    await discard(staging).catch(() => {});
    await discard(previous).catch(() => {});
}
