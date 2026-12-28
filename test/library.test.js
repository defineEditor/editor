import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { libraryRequest } from '../app/platform/native.js';
import { CdiscLibrary } from 'library/cdiscLibrary.js';
import { CoreObject, parseResponse } from 'library/coreObject.js';
import { Product } from 'library/product.js';
import { getNciCtList, getNciCtPackage, nciSiteUrl } from '../app/utils/nciCt.js';
import { respond, encodeAnswer, server } from './fixtures/library/api.js';
import { runScenario } from './fixtures/library/scenario.js';

vi.mock('../app/platform/native.js', () => ({ libraryRequest: vi.fn() }));

const answer = (description, body) => encodeAnswer({ ...description, body });

const description = (statusCode = 200) => ({
    statusCode,
    headers: { 'content-type': 'text/plain' },
    bytesRead: 7,
    bytesWritten: 3,
});

beforeEach(() => {
    vi.mocked(libraryRequest).mockReset();
});

describe('requests of the library', () => {
    it('gives the text and the traffic', async () => {
        const text = parseResponse(answer(description(), 'héllo'));
        expect(text).toEqual({
            statusCode: 200,
            headers: { 'content-type': 'text/plain' },
            body: 'héllo',
            connection: { bytesRead: 7, bytesWritten: 3 },
        });
    });

    it('keeps the reason of a failure for the message', async () => {
        const coreObject = new CoreObject({ baseUrl: 'https://example.org' });
        expect(coreObject.lastError).toBeUndefined();

        vi.mocked(libraryRequest).mockRejectedValueOnce(new Error('Could not connect to example.org'));
        expect(await coreObject.apiRequest('/')).toEqual({});
        expect(coreObject.lastError).toBe('Could not connect to example.org');

        vi.mocked(libraryRequest).mockResolvedValueOnce(answer(description(401), '{}'));
        expect((await coreObject.apiRequest('/', { returnRaw: true })).statusCode).toBe(401);
        expect(libraryRequest).toHaveBeenLastCalledWith('https://example.org/', { Accept: 'application/json' });
        expect(coreObject.lastError).toBe('The server answered with status 401');
    });
});

describe('the same results as cla-wrapper', () => {
    const expected = JSON.parse(readFileSync(new URL('fixtures/library/expected.json', import.meta.url), 'utf8'));
    let results;

    it('runs the scenario', async () => {
        vi.mocked(libraryRequest).mockImplementation(async (url, headers) => encodeAnswer(respond(url, headers)));
        results = await runScenario({
            CdiscLibrary,
            parseNci: (coreObject, xml) => {
                const product = new Product({
                    id: 'sdtmct-2023-12-15', datasetType: 'codelists', type: 'Terminology', model: 'SDTM', coreObject,
                });
                product.parseNciResponse(xml);
                return product;
            },
            takeError: coreObject => {
                const reason = coreObject.lastError;
                delete coreObject.lastError;
                return reason;
            },
        });
        server.mode = 'ok';
        expect(Object.keys(results)).toEqual(Object.keys(expected));
    });

    it.each(Object.keys(expected))('%s', name => {
        const result = JSON.parse(JSON.stringify(results[name]));
        expect(result).toEqual(expected[name]);
        // Also the order of the properties and of the headers
        expect(JSON.stringify(result)).toBe(JSON.stringify(expected[name]));
    });
});

const xml = `<?xml version="1.0"?>
<ODM Originator="CDISC" SourceSystemVersion="2023-12-15"><Study>
<GlobalVariables><StudyDescription>Terminology</StudyDescription></GlobalVariables>
<MetaDataVersion><nciodm:CodeList OID="CL.C1.ACN" Name="Action" nciodm:ExtCodeID="C1" nciodm:CodeListExtensible="No">
<EnumeratedItem CodedValue="A" nciodm:ExtCodeID="C2"></EnumeratedItem>
<nciodm:CDISCSubmissionValue>ACN</nciodm:CDISCSubmissionValue>
</nciodm:CodeList></MetaDataVersion></Study></ODM>`;

describe('values of the NCI files', () => {
    const parse = body => {
        const product = new Product({ id: 'sdtmct-2023-12-15', datasetType: 'codelists', type: 'Terminology' });
        product.parseNciResponse(
            `<ODM Originator="A &amp; B" SourceSystemVersion="1"><Study><GlobalVariables/><MetaDataVersion>${body}</MetaDataVersion></Study></ODM>`
        );
        return Object.values(product.codelists);
    };

    // cla-wrapper gave numbers and booleans here, and left the entities as they were written
    it('are strings with decoded entities', () => {
        const [codeList] = parse(
            '<CodeList Name="001" ExtCodeID="C1"><EnumeratedItem CodedValue="007" ExtCodeID="C2">' +
                '<CDISCSynonym>1.50</CDISCSynonym><CDISCDefinition>true</CDISCDefinition>' +
                '<PreferredTerm>&lt;5 &amp; &#62;1</PreferredTerm></EnumeratedItem></CodeList>'
        );
        expect(codeList.name).toBe('001');
        expect(codeList.terms).toEqual([
            { conceptId: 'C2', submissionValue: '007', definition: 'true', preferredTerm: '<5 & >1', synonyms: ['1.50'] },
        ]);
    });

    it('may have a codelist without terms', () => {
        expect(parse('<CodeList Name="A" ExtCodeID="C1"/>')[0].terms).toEqual([]);
    });

    it('rejects a broken file', () => {
        expect(() => parse('<CodeList>')).toThrow();
    });
});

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
        const coreObject = library([]);
        coreObject.cache = undefined;
        coreObject.apiRequest = async () => ({});
        await expect(getNciCtList(coreObject)).rejects.toThrow('could not be read');
        await expect(getNciCtPackage(coreObject, { href: '/nciSite/x' })).rejects.toThrow('could not be downloaded');
    });
});
