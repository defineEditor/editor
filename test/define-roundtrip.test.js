import fs from 'node:fs';
import JSZip from 'jszip';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import createDefine from 'core/createDefine.js';
import { fixturePath, normalise, parseXmlString, refOid } from './helpers/define.js';

vi.mock('electron', () => ({ app: { name: 'Visual Define-XML Editor', getVersion: () => '9.9.9-test' } }));

// Make generated XML comparable between runs and platforms
const stableXml = xml => xml.replace(/\r\n/g, '\n').replace(/CreationDateTime="[^"]*"/, 'CreationDateTime="<now>"');
const names = (mdv, group) => group.itemRefOrder.map(oid => mdv.itemDefs[group.itemRefs[oid].itemOid].name);

describe('Define-XML 2.0 round trip: synthetic fixture (hand written, not real study data)', () => {
    let odm, mdv, xml, reparsed;

    beforeAll(async () => {
        odm = await parseXmlString(fs.readFileSync(fixturePath, 'utf8'));
        mdv = odm.study.metaDataVersion;
        xml = createDefine(odm, {});
        reparsed = await parseXmlString(xml);
    });

    it('parses the header', () => {
        expect(odm.stylesheetLocation).toBe('define2-0-0.xsl');
        expect(odm.fileOid).toBe('SYNTH.DEFINE');
        expect(odm.study.globalVariables.studyDescription).toBe('Synthetic study with & and <brackets>');
        expect(mdv.defineVersion).toBe('2.0.0');
        expect(mdv.model).toBe('ADaM');
        expect(Object.values(mdv.standards)).toMatchObject([{ name: 'ADaM-IG', version: '1.1', isDefault: 'Yes', type: 'IG' }]);
    });

    it('parses datasets, variable order and keys', () => {
        expect(mdv.order.itemGroupOrder).toEqual(['IG.ADSL', 'IG.ADLB']);
        const adlb = mdv.itemGroups['IG.ADLB'];
        expect(names(mdv, adlb)).toEqual(['USUBJID', 'PARAMCD', 'AVAL']);
        expect(adlb.keyOrder).toEqual([refOid(adlb, 'IT.ADLB.PARAMCD'), refOid(adlb, 'IT.ADSL.USUBJID')]);
        expect(adlb.alias).toMatchObject({ context: 'DomainDescription', name: 'Laboratory' });
        expect(mdv.itemGroups['IG.ADSL'].leaf).toMatchObject({ id: 'LF.ADSL', href: 'adsl.xpt', title: 'adsl.xpt' });
        expect(mdv.itemDefs['IT.ADSL.USUBJID'].sources.itemGroups).toEqual(['IG.ADSL', 'IG.ADLB']);
    });

    it('parses value lists, where clauses, codelists, methods, comments and leafs', () => {
        expect(mdv.itemDefs['IT.ADLB.AVAL']).toMatchObject({ valueListOid: 'VL.ADLB.AVAL', fractionDigits: '2', displayFormat: '8.2' });
        expect(mdv.itemDefs['IT.ADLB.AVAL.ALT'].parentItemDefOid).toBe('IT.ADLB.AVAL');
        expect(mdv.whereClauses['WC.OTHER'].rangeChecks).toMatchObject([
            { comparator: 'NOTIN', itemOid: 'IT.ADLB.PARAMCD', itemGroupOid: 'IG.ADLB', checkValues: ['ALT', 'AST'] },
        ]);
        const sex = mdv.codeLists['CL.SEX'];
        expect(sex.itemOrder.map(oid => sex.codeListItems[oid].codedValue)).toEqual(['F', 'M', 'X']);
        expect(mdv.codeLists['CL.PARAMCD'].codeListType).toBe('enumerated');
        expect(mdv.codeLists['CL.ROLE'].externalCodeList).toMatchObject({ dictionary: 'MedDRA', version: '22.0' });
        expect(mdv.methods['MT.AVAL'].formalExpressions).toMatchObject([{ context: 'SAS 9.4', value: 'aval = lbstresn;' }]);
        expect(mdv.methods['MT.AVAL'].sources.itemGroups['IG.ADLB']).toHaveLength(1);
        expect(mdv.methods['MT.AVAL'].sources.valueLists['VL.ADLB.AVAL']).toHaveLength(1);
        expect(mdv.comments['COM.WC'].sources.whereClauses).toEqual(['WC.ALT']);
        expect(mdv.leafs['LF.acrf']).toMatchObject({ type: 'annotatedCrf', isPdf: true });
        expect(mdv.leafs['LF.guide'].type).toBe('supplementalDoc');
    });

    it('parses Analysis Results Metadata', () => {
        const arm = mdv.analysisResultDisplays;
        expect(arm.resultDisplayOrder).toEqual(['RD.T1']);
        const result = arm.analysisResults['AR.T1.R1'];
        expect(result).toMatchObject({
            parameterOid: 'IT.ADLB.PARAMCD',
            analysisReason: 'SPECIFIED IN SAP',
            analysisPurpose: 'PRIMARY OUTCOME MEASURE',
            analysisDatasetsCommentOid: 'COM.ARM',
        });
        expect(result.analysisDatasets['IG.ADLB']).toMatchObject({ whereClauseOid: 'WC.ALT', analysisVariableOids: ['IT.ADLB.AVAL'] });
        expect(result.programmingCode).toMatchObject({ context: 'SAS version 9.4', code: 'proc means data=adlb;\n  where paramcd < "B";\nrun;' });
    });

    it('keeps the model after write and re-read (except schemaLocation, see below)', () => {
        const expected = normalise(odm);
        delete expected.schemaLocation;
        expect(normalise(reparsed)).toEqual(expected);
    });

    it('writes identical XML on the second pass, apart from the lost schemaLocation', () => {
        const withoutSchema = text => stableXml(text).replace(/\n\s*xsi:schemalocation="[^"]*"/, '');
        expect(withoutSchema(createDefine(reparsed, {}))).toBe(withoutSchema(xml));
    });

    it('matches the recorded XML output', async () => {
        await expect(stableXml(xml)).toMatchFileSnapshot('./fixtures/synthetic-define-2.0.written.xml');
    });

    it('stamps the application version when SourceSystem is the application itself', () => {
        expect(createDefine({ ...odm, sourceSystem: 'Visual Define-XML Editor' }, {})).toContain('SourceSystemVersion="9.9.9-test"');
    });

    // CURRENT BEHAVIOUR, apparent bug (core/createDefine.js): the attribute is written as
    // "xsi:schemalocation" (lower case l), which the parser and XML schema tools do not recognise.
    it('writes xsi:schemalocation in lower case and loses schemaLocation on re-read', () => {
        expect(xml).toContain('xsi:schemalocation="');
        expect(reparsed.schemaLocation).toBeUndefined();
    });

    // CURRENT BEHAVIOUR, apparent bug (ItemGroup constructor defaults leaf to an empty Leaf):
    // a dataset without a leaf is written with an empty <def:leaf/>.
    it('writes an empty def:leaf element for a dataset without a leaf', () => {
        const adlb = xml.slice(xml.indexOf('OID="IG.ADLB"'), xml.indexOf('</ItemGroupDef>', xml.indexOf('OID="IG.ADLB"')));
        expect(adlb).toContain('<def:leaf/>');
    });

    // CURRENT BEHAVIOUR, apparent bug (parsers/parseArm.js parseDocument reads pDFPageRef[0] every time):
    // the fixture has a NamedDestination and a PhysicalRef 3-4; the second one is lost.
    it('replaces every PDFPageRef of a document with a copy of the first one', () => {
        const refs = mdv.methods['MT.AVAL'].documents[0].pdfPageRefs;
        expect(refs).toHaveLength(2);
        expect(refs[1]).toEqual(refs[0]);
        expect(refs[0]).toMatchObject({ type: 'NamedDestination', pageRefs: 'section1' });
    });
});

describe('Define-XML 2.0 round trip: bundled sample study (app/static/sampleStudy)', () => {
    let stored, first, second;

    beforeAll(async () => {
        const zip = await JSZip.loadAsync(fs.readFileSync('app/static/sampleStudy/NG.DEF.SAMPLE.SDTM.nogz'));
        const json = JSON.parse(await zip.file('odm.json').async('string'));
        stored = json.odm || json;
        first = await parseXmlString(createDefine(stored, {}));
        second = await parseXmlString(createDefine(first, {}));
    });

    it('keeps object counts, dataset order and variable names from the stored model', () => {
        const source = stored.study.metaDataVersion;
        const mdv = first.study.metaDataVersion;
        const count = model => ['itemGroups', 'itemDefs', 'codeLists', 'comments', 'methods', 'whereClauses', 'valueLists', 'leafs']
            .map(key => Object.keys(model[key]).length);
        expect(count(source)).toEqual([4, 91, 25, 12, 13, 33, 3, 2]);
        expect(count(mdv)).toEqual(count(source));
        expect(mdv.order.itemGroupOrder).toEqual(source.order.itemGroupOrder);
        source.order.itemGroupOrder.forEach(oid => {
            expect(names(mdv, mdv.itemGroups[oid])).toEqual(names(source, source.itemGroups[oid]));
        });
    });

    it('is stable from the first XML generation on', () => {
        expect(normalise(second)).toEqual(normalise(first));
    });
});
