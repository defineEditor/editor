import fs from 'node:fs';
import JSZip from 'jszip';
import { beforeAll, describe, expect, it } from 'vitest';
import createDefine from 'core/createDefine.js';
import { appInfo } from 'platform/appInfo.js';
import { fixturePath, normalise, parseXmlString, refOid } from './helpers/define.js';

Object.assign(appInfo, { name: 'Visual Define-XML Editor', version: '9.9.9-test' });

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

    it('keeps the model after write and re-read', () => {
        expect(normalise(reparsed)).toEqual(normalise(odm));
    });

    it('writes identical XML on the second pass', () => {
        expect(stableXml(createDefine(reparsed, {}))).toBe(stableXml(xml));
    });

    it('matches the recorded XML output', async () => {
        await expect(stableXml(xml)).toMatchFileSnapshot('./fixtures/synthetic-define-2.0.written.xml');
    });

    it('stamps the application version when SourceSystem is the application itself', () => {
        expect(createDefine({ ...odm, sourceSystem: 'Visual Define-XML Editor' }, {})).toContain('SourceSystemVersion="9.9.9-test"');
    });

    it('writes xsi:schemaLocation and keeps its value on re-read', () => {
        expect(odm.schemaLocation).toBe('http://www.cdisc.org/ns/odm/v1.3 define2-0-0.xsd');
        expect(xml).toContain('xsi:schemaLocation="http://www.cdisc.org/ns/odm/v1.3 define2-0-0.xsd"');
        expect(reparsed.schemaLocation).toBe(odm.schemaLocation);
    });

    it('writes no schemaLocation attribute when the value is undefined', () => {
        expect(createDefine({ ...odm, schemaLocation: undefined }, {})).not.toMatch(/schemaLocation=/i);
    });

    // CURRENT BEHAVIOUR, apparent bug (ItemGroup constructor defaults leaf to an empty Leaf):
    // a dataset without a leaf is written with an empty <def:leaf/>.
    it('writes an empty def:leaf element for a dataset without a leaf', () => {
        const adlb = xml.slice(xml.indexOf('OID="IG.ADLB"'), xml.indexOf('</ItemGroupDef>', xml.indexOf('OID="IG.ADLB"')));
        expect(adlb).toContain('<def:leaf/>');
    });

    it('reads each PDFPageRef of a document', () => {
        const refs = mdv.methods['MT.AVAL'].documents[0].pdfPageRefs;
        expect(refs).toHaveLength(2);
        expect(refs[0]).toMatchObject({ type: 'NamedDestination', pageRefs: 'section1' });
        expect(refs[1]).toMatchObject({ type: 'PhysicalRef', firstPage: '3', lastPage: '4' });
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
