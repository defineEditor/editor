/* global structuredClone */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readXml from 'utils/readXml.js';
import parseDefine from 'parsers/parseDefine.js';

/** Parse a Define-XML string the way the app does (readXml only accepts a path). */
export async function parseXmlString (xml) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'define-test-'));
    try {
        const file = path.join(dir, 'define.xml');
        fs.writeFileSync(file, xml);
        return parseDefine(await readXml(file));
    } finally {
        fs.rmSync(dir, { recursive: true, force: true });
    }
}

/**
 * Plain-JSON copy of a model with the randomly generated OIDs replaced by stable names:
 * ItemRef and coded value OIDs are not part of Define-XML and are regenerated on every parse,
 * as is the OID of the 2.0 standard. creationDateTime is set to "now" by createDefine.
 */
export function normalise (odm) {
    let json = JSON.stringify(odm);
    const model = JSON.parse(json);
    const mdv = model.study.metaDataVersion;
    const names = new Map();
    Object.entries({ ...mdv.itemGroups, ...mdv.valueLists }).forEach(([groupOid, group]) => {
        Object.values(group.itemRefs).forEach(ref => names.set(ref.oid, `IR[${groupOid}|${ref.itemOid}]`));
    });
    Object.values(mdv.codeLists).forEach(codeList => {
        Object.entries(codeList.codeListItems || codeList.enumeratedItems || {}).forEach(([oid, item]) => {
            names.set(oid, `CI[${codeList.oid}|${item.codedValue}]`);
        });
    });
    Object.values(mdv.standards).forEach(standard => names.set(standard.oid, `STD[${standard.name}]`));
    json = json.replace(/(NG\.IR|NG\.CI|STD)\.[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}/g, oid => names.get(oid) || oid);
    const result = JSON.parse(json);
    delete result.creationDateTime;
    return result;
}

export const fixturePath = new URL('../fixtures/synthetic-define-2.0.xml', import.meta.url);

/** Plain-object copy of the parsed synthetic fixture, shaped like the Redux store's "odm" branch. */
export async function loadSyntheticOdm () {
    return structuredClone(await parseXmlString(fs.readFileSync(fixturePath, 'utf8')));
}

/** Freeze an object graph so that any in-place mutation by the code under test throws. */
export function deepFreeze (value) {
    if (value !== null && typeof value === 'object') {
        Object.values(value).forEach(deepFreeze);
        Object.freeze(value);
    }
    return value;
}

/** ItemRef OIDs are random: find one by the ItemDef it points to. */
export const refOid = (group, itemOid) => Object.values(group.itemRefs).find(ref => ref.itemOid === itemOid).oid;
