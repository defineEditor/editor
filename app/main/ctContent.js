// @ts-check
// Content of a stored Controlled Terminology package. No platform access: also runs in a worker.
import Jszip from 'jszip';
import xml2js from 'xml2js';
import parseStdCodeLists from '../parsers/parseStdCodeLists.js';

export const zipCodeLists = async (stdCodeListOdm, info) => {
    let zip = new Jszip();
    zip.file('ct.json', JSON.stringify(stdCodeListOdm));
    // Write technical information
    zip.file('info.json', JSON.stringify(info));
    return zip.generateAsync({ type: 'uint8array', streamFiles: true, compression: 'DEFLATE', compressionOptions: { level: 6 } });
};

// What the list of packages shows
export const describeCodeLists = stdCodeListOdm => ({
    id: stdCodeListOdm.fileOid,
    version: stdCodeListOdm.sourceSystemVersion,
    name: stdCodeListOdm.study.globalVariables.studyName,
    codeListCount: Object.keys(stdCodeListOdm.study.metaDataVersion.codeLists).length,
    sourceSystem: stdCodeListOdm.sourceSystem,
    type: stdCodeListOdm.type,
});

export const convertCtXml = async (xml, info) => {
    const parsedXml = await new Promise((resolve, reject) => {
        xml2js.parseString(xml, (error, data) => error ? reject(error) : resolve(data));
    });
    if (!parsedXml || !parsedXml.ODM || !parsedXml.ODM.Study) {
        throw new Error('This is not a controlled terminology file');
    }
    // Second argument enables quickParse
    const stdCodeListOdm = parseStdCodeLists(parsedXml);
    return { description: describeCodeLists(stdCodeListOdm), content: await zipCodeLists(stdCodeListOdm, info) };
};
