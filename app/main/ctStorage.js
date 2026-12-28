// @ts-check
/* global Worker */
import { appInfo, fs, path } from 'platform';
import { convertCtXml } from './ctContent.js';
import getCtPublishingSet from '../utils/getCtPublishingSet.js';
import isSafeFileName from '../utils/safeFileName.js';

export const ctFolder = () => path.join(appInfo.dataDir, 'controlledTerminology');

export const ctInfo = () => ({
    datetime: new Date().toISOString(),
    appVersion: appInfo.version,
    userName: appInfo.userName,
});

// Large terminology files take seconds to parse: a worker keeps the window responsive
export const createCtConverter = () => {
    if (typeof Worker === 'undefined') {
        return { convert: convertCtXml, close: () => {} };
    }
    const worker = new Worker(new URL('./ctWorker.js', import.meta.url), { type: 'module' });
    return {
        convert: (xml, info) => new Promise((resolve, reject) => {
            worker.onmessage = ({ data }) => data.error === undefined ? resolve(data.result) : reject(new Error(data.error));
            worker.onerror = event => reject(new Error(event.message || 'Failed to parse the file'));
            worker.postMessage({ xml, info });
        }),
        close: () => worker.terminate(),
    };
};

// Stores the package and returns its file
export const storeCt = async (id, content) => {
    // The ID comes from the file: it must not lead out of the folder
    // eslint-disable-next-line no-control-regex
    const fileName = String(id).toLowerCase().replace(/[\\/:*?"<>|\x00-\x1f]/g, '_') + '.zip';
    if (!isSafeFileName(fileName) || fileName.startsWith('.')) {
        throw new Error('Invalid file OID: ' + id);
    }
    const pathToCt = path.join(ctFolder(), fileName);
    await fs.writeFile(pathToCt, content);
    return pathToCt;
};

export const ctEntry = (description, pathToFile, type) => {
    const isCdiscNci = description.sourceSystem === 'NCI Thesaurus';
    return {
        id: description.id,
        version: description.version,
        name: description.name,
        pathToFile,
        codeListCount: description.codeListCount,
        isCdiscNci,
        publishingSet: isCdiscNci ? getCtPublishingSet(description.id) : undefined,
        type: type !== undefined ? type : description.type,
    };
};

// Converts XML files one by one (they are large) and reports the progress
export const importCtFiles = async (mainWindow, files, errorMessage) => {
    await fs.mkdir(ctFolder(), { recursive: true });
    const stdCodeLists = {};
    const converter = createCtConverter();
    try {
        for (const file of files) {
            try {
                const { description, content } = await converter.convert(await fs.readFile(file, 'utf8'), ctInfo());
                const pathToCt = await storeCt(description.id, content);
                mainWindow.webContents.send('scanCtFolderFinishedFile', description.id);
                stdCodeLists[description.id] = ctEntry(description, pathToCt);
            } catch (error) {
                mainWindow.webContents.send('scanCtFolderError', errorMessage(file, error));
            }
        }
    } finally {
        converter.close();
    }
    return stdCodeLists;
};
