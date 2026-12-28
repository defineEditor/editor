// @ts-check
// Replaces electron-store: same file names and JSON shape. Files are read once by initStores()
// before the Redux store is created, so get() stays synchronous; writes are atomic and serialised.
import { fs } from './fs.js';
import { path } from './path.js';
import { report } from './report.js';

const files = new Map();

const load = async (file) => {
    let text;
    try {
        text = await fs.readFile(file, 'utf8');
    } catch (error) {
        // Any other read error is fatal: starting empty would overwrite the existing file later
        if (!(await fs.exists(file))) {
            return {};
        }
        throw error;
    }
    try {
        const data = JSON.parse(text);
        if (data === null || typeof data !== 'object' || Array.isArray(data)) {
            throw new Error('Not a JSON object');
        }
        return data;
    } catch (error) {
        const aside = file.replace(/\.json$/, `.corrupt-${Date.now()}.json`);
        await fs.rename(file, aside);
        report(`Settings file is damaged and was moved to ${aside}`, error);
        return {};
    }
};

export async function initStores ({ directory, names, readOnly = false }) {
    files.clear();
    await fs.mkdir(directory, { recursive: true }).catch(error => {
        if (!readOnly) {
            throw error;
        }
    });
    for (const name of names) {
        const file = path.join(directory, `${name}.json`);
        files.set(name, { file, readOnly, data: await load(file), queue: Promise.resolve(), scheduled: false, failed: false });
    }
}

const write = async (entry) => {
    entry.scheduled = false;
    try {
        await fs.writeFile(entry.file, JSON.stringify(entry.data, undefined, '\t'));
        entry.failed = false;
    } catch (error) {
        entry.failed = true;
        report(`Failed to save ${entry.file}: ${error.message}`, error);
    }
};

// Changes made in the same tick (clear() then set()) result in a single write
const schedule = (entry) => {
    if (!entry.readOnly && !entry.scheduled) {
        entry.scheduled = true;
        entry.queue = entry.queue.then(() => write(entry));
    }
};

// Wait for all writes; a failed one is retried once and rejects if it fails again
export async function flushStores () {
    for (const entry of files.values()) {
        await entry.queue;
        if (entry.failed) {
            schedule(entry);
            await entry.queue;
            if (entry.failed) {
                throw new Error(`Failed to save ${entry.file}`);
            }
        }
    }
}

// Stops all further writes, e.g. while the files are being replaced. Returns a function to resume them.
export function freezeStores () {
    const entries = [...files.values()].filter(entry => !entry.readOnly);
    entries.forEach(entry => { entry.readOnly = true; });
    return () => entries.forEach(entry => { entry.readOnly = false; });
}

const copy = value => JSON.parse(JSON.stringify(value));

export class Store {
    constructor ({ name }) {
        this.entry = files.get(name);
        if (this.entry === undefined) {
            throw new Error(`Store "${name}" was not initialised`);
        }
    }

    get (key) {
        const data = copy(this.entry.data);
        return key === undefined ? data : data[key];
    }

    set (key, value) {
        const update = typeof key === 'string' ? { [key]: value } : key;
        Object.assign(this.entry.data, copy(update));
        schedule(this.entry);
    }

    clear () {
        this.entry.data = {};
        schedule(this.entry);
    }
}
