// Controlled Terminology on the NCI site. cla-wrapper can list the packages only from the directory
// pages which the site had before, so its JSON folder listing is used here.
import { Product } from 'cla-wrapper';

export const nciSiteUrl = 'https://evs.nci.nih.gov/ftp1';

const folders = [
    'SDTM/Archive/SDTM',
    'SDTM/Archive/CDASH',
    'SDTM/Archive/QRS',
    'ADaM/Archive',
    'Define-XML/Archive',
    'SEND/Archive',
    'Protocol/Archive',
    'Glossary/Archive',
];

const listFolder = async (coreObject, folder) => {
    const response = await coreObject.apiRequest(`/nciSite/folder?folder=CDISC/${folder}/`);
    // A cached response is a string
    const data = typeof response === 'string' ? JSON.parse(response) : response;
    if (!Array.isArray(data.Contents)) {
        throw new Error('The list of packages could not be read');
    }
    return data.Contents.map(file => file.Key);
};

// All packages by their ID, for example sdtmct-2023-12-15
export const getNciCtList = async coreObject => {
    const result = {};
    const keys = (await Promise.all(folders.map(folder => listFolder(coreObject, folder)))).flat();
    keys.forEach(key => {
        const match = key.match(/\/(?:(CDISC Glossary)|([^/]+?) Terminology) (\d{4}-\d{2}-\d{2})\.odm\.xml$/);
        if (match === null) return;
        const [, glossary, type, version] = match;
        const name = glossary || type;
        const id = `${glossary ? 'glossary' : type.toLowerCase()}ct-${version}`;
        result[id] = new Product({
            id,
            href: `/nciSite/${key}`,
            datasetType: 'codelists',
            type: 'Terminology',
            label: `${name} Controlled Terminology Effective ${version}`,
            model: key.split('/')[1],
            version,
            coreObject,
        });
    });
    return result;
};

// A new object with the code lists, the listed one stays small
export const getNciCtPackage = async (coreObject, listed) => {
    const xml = await coreObject.apiRequest(listed.href);
    if (typeof xml !== 'string' || !xml.includes('<ODM')) {
        throw new Error('The package could not be downloaded');
    }
    const product = new Product({ ...listed });
    product.parseResponse(xml, true);
    return product;
};
