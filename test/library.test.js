import { afterEach, describe, expect, it, vi } from 'vitest';
import { CdiscLibrary } from 'cla-wrapper';
import { libraryRequest } from '../app/platform/native.js';
import request, { parseResponse } from '../app/platform/requestShim.js';
import { getNciCtList, getNciCtPackage, nciSiteUrl } from '../app/utils/nciCt.js';

// The package "request" is not installed: the build replaces it (vite.config.mjs), but here Node loads
// cla-wrapper. The library takes its answers from the cache in these tests, so it is never called.
await vi.hoisted(async () => {
    const { registerHooks } = await import('node:module');
    registerHooks({
        resolve: (name, context, next) =>
            name === 'request' ? { url: 'stub:request', format: 'commonjs', shortCircuit: true } : next(name, context),
        load: (url, context, next) =>
            url === 'stub:request'
                ? {
                      format: 'commonjs',
                      source: 'module.exports = () => { throw new Error("request was called"); };',
                      shortCircuit: true,
                  }
                : next(url, context),
    });
});

vi.mock('../app/platform/native.js', () => ({ libraryRequest: vi.fn() }));

// What src-tauri/src/library.rs answers with
const answer = (description, body) => {
    const encoder = new TextEncoder();
    const head = encoder.encode(JSON.stringify(description));
    const tail = encoder.encode(body);
    const result = new Uint8Array(4 + head.length + tail.length);
    new DataView(result.buffer).setUint32(0, head.length, true);
    result.set(head, 4);
    result.set(tail, 4 + head.length);
    return result.buffer;
};

const description = (statusCode = 200) => ({
    statusCode,
    headers: { 'content-type': 'text/plain' },
    bytesRead: 7,
    bytesWritten: 3,
});

const send = options =>
    new Promise((resolve, reject) => {
        request(options, (error, response) => (error ? reject(error) : resolve(response)));
    });

afterEach(() => {
    delete globalThis.libraryError;
});

describe('the replacement of the request package', () => {
    it('gives a text or binary body and counts traffic', async () => {
        const text = parseResponse(answer(description(), 'héllo'));
        expect(text).toEqual({
            statusCode: 200,
            headers: { 'content-type': 'text/plain' },
            body: 'héllo',
            connection: { bytesRead: 7, bytesWritten: 3 },
        });
        const binary = parseResponse(answer(description(), 'abc'), null).body;
        expect(Array.from(binary)).toEqual([97, 98, 99]);
    });

    it('keeps the reason of a failure for the message', async () => {
        vi.mocked(libraryRequest).mockRejectedValueOnce(new Error('Could not connect to example.org'));
        await expect(send({ url: 'https://example.org/' })).rejects.toThrow('Could not connect');
        expect(globalThis.libraryError).toBe('Could not connect to example.org');

        vi.mocked(libraryRequest).mockResolvedValueOnce(answer(description(401), '{}'));
        expect((await send({ url: 'https://example.org/', headers: { Accept: 'a' } })).statusCode).toBe(401);
        expect(libraryRequest).toHaveBeenLastCalledWith('https://example.org/', { Accept: 'a' });
        expect(globalThis.libraryError).toBe('The server answered with status 401');
    });
});

const xml = `<?xml version="1.0"?>
<ODM Originator="CDISC" SourceSystemVersion="2023-12-15"><Study>
<GlobalVariables><StudyDescription>Terminology</StudyDescription></GlobalVariables>
<MetaDataVersion><nciodm:CodeList OID="CL.C1.ACN" Name="Action" nciodm:ExtCodeID="C1" nciodm:CodeListExtensible="No">
<EnumeratedItem CodedValue="A" nciodm:ExtCodeID="C2"></EnumeratedItem>
<nciodm:CDISCSubmissionValue>ACN</nciodm:CDISCSubmissionValue>
</nciodm:CodeList></MetaDataVersion></Study></ODM>`;

describe('Controlled Terminology on the NCI site', () => {
    const requested = [];
    const library = files =>
        new CdiscLibrary({
            nciSiteUrl,
            cache: {
                match: async ({ url }) => {
                    requested.push(url);
                    const folder = url.match(/folder\?folder=(.*)$/);
                    const body =
                        folder === null
                            ? xml
                            : JSON.stringify({
                                  Contents: files.filter(key => key.startsWith(folder[1])).map(Key => ({ Key })),
                              });
                    return { statusCode: 200, headers: { 'content-type': '' }, body };
                },
            },
        }).coreObject;

    it('lists the packages of the folders and downloads one', async () => {
        const coreObject = library([
            'CDISC/SDTM/Archive/SDTM/SDTM Terminology 2023-12-15.odm.xml',
            'CDISC/SDTM/Archive/SDTM/SDTM Terminology 2023-12-15.pdf',
            'CDISC/SDTM/Archive/QRS/QS-FT Terminology 2014-09-26.odm.xml',
            'CDISC/ADaM/Archive/adam-terminology.odm.xml',
            'CDISC/Glossary/Archive/CDISC Glossary 2017-12-22.odm.xml',
        ]);
        const list = await getNciCtList(coreObject);
        expect(Object.keys(list).sort()).toEqual(['glossaryct-2017-12-22', 'qs-ftct-2014-09-26', 'sdtmct-2023-12-15']);
        expect(list['sdtmct-2023-12-15']).toMatchObject({
            label: 'SDTM Controlled Terminology Effective 2023-12-15',
            version: '2023-12-15',
            model: 'SDTM',
        });
        expect(requested).toContain('https://evs.nci.nih.gov/ftp1/folder?folder=CDISC/SDTM/Archive/SDTM/');

        const ct = await getNciCtPackage(coreObject, list['sdtmct-2023-12-15']);
        expect(requested.at(-1)).toBe(
            'https://evs.nci.nih.gov/ftp1/CDISC/SDTM/Archive/SDTM/SDTM Terminology 2023-12-15.odm.xml'
        );
        expect(Object.keys(ct.codelists)).toEqual(['C1']);
        expect(list['sdtmct-2023-12-15'].codelists).toEqual({});
    });

    it('fails when the site cannot be reached', async () => {
        vi.mocked(libraryRequest).mockRejectedValue(new Error('offline'));
        const coreObject = library([]);
        coreObject.cache = undefined;
        coreObject.apiRequest = async () => ({});
        await expect(getNciCtList(coreObject)).rejects.toThrow('could not be read');
        await expect(getNciCtPackage(coreObject, { href: '/nciSite/x' })).rejects.toThrow('could not be downloaded');
    });
});
