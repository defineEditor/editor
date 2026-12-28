// A synthetic CDISC Library: invented content in the shape which the client reads
const base = 'https://library.cdisc.org/api';

const link = (href, type, title) => ({ href, ...(type && { type }), ...(title && { title }) });
const self = (href, type) => ({ self: link(href, type) });

const ct = '/mdr/ct/packages/sdtmct-2023-12-15';
const oldCt = '/mdr/ct/packages/sdtmct-2022-12-16';
const rootCodeList = '/mdr/root/ct/sdtmct/codelists/C66731';

const products = {
    _links: {
        self: link('/mdr/products'),
        'data-collection': {
            _links: {
                self: link('/mdr/products/DataCollection'),
                cdash: [link('/mdr/cdash/1-1', 'Foundational Model', 'CDASH Model v1.1')],
                cdashig: [link('/mdr/cdashig/2-0', 'Implementation Guide', 'CDASHIG v2.0')],
            },
        },
        'data-tabulation': {
            _links: {
                self: link('/mdr/products/DataTabulation'),
                sdtm: [link('/mdr/sdtm/1-7', 'Foundational Model', 'SDTM v1.7')],
                sdtmig: [
                    link('/mdr/sdtmig/3-2', 'Implementation Guide', 'SDTMIG v3.2'),
                    link('/mdr/sdtmig/3-3', 'Implementation Guide', 'SDTMIG v3.3'),
                ],
                sendig: [link('/mdr/sendig/3-1', 'Implementation Guide', 'SENDIG v3.1')],
            },
        },
        'data-analysis': {
            _links: {
                self: link('/mdr/products/DataAnalysis'),
                adam: [
                    link('/mdr/adam/adamig-1-1', 'Implementation Guide', 'ADaMIG v1.1'),
                    link('/mdr/adam/adam-occds-1-0', 'Implementation Guide', 'ADaM OCCDS v1.0'),
                ],
            },
        },
        terminology: {
            _links: {
                self: link('/mdr/products/Terminology'),
                packages: [
                    link(oldCt, 'Terminology', 'SDTM CT Package 45 Effective 2022-12-16'),
                    link(ct, 'Terminology', 'SDTM CT Package 49 Effective 2023-12-15'),
                ],
            },
        },
    },
};

const variable = (path, name, extra = {}, links = {}) => ({
    ordinal: '1',
    name,
    label: `Label of ${name}`,
    simpleDatatype: 'Char',
    description: `About ${name}`,
    ...extra,
    _links: { ...self(`${path}/variables/${name}`, 'Variable'), ...links },
});

const adslPath = '/mdr/adam/adamig-1-1/datastructures/ADSL';
const adsl = {
    name: 'ADSL',
    title: 'Subject-Level Analysis Dataset',
    description: 'One record per subject',
    className: 'SUBJECT LEVEL ANALYSIS DATASET',
    analysisVariableSets: [
        {
            name: 'Identifier',
            label: 'Identifier Variables',
            analysisVariables: [
                variable(adslPath, 'STUDYID', { core: 'Req' }),
                variable(adslPath, 'USUBJID', { core: 'Req', ordinal: '2' }),
            ],
            _links: self(`${adslPath}/varsets/Identifier`),
        },
        {
            name: 'Treatment',
            label: 'Treatment Variables',
            analysisVariables: [
                variable(adslPath, 'TRTxxP', { core: 'Req', valueList: ['A', 'B'] }, {
                    codelist: [link(rootCodeList)],
                }),
                variable(adslPath, 'TRTSDT', { simpleDatatype: 'Num', describedValueDomain: 'ISO 8601' }),
            ],
        },
    ],
    _links: self(adslPath),
};

const adam = {
    name: 'ADaMIG v1.1',
    description: 'Analysis',
    source: 'Prepared by nobody',
    effectiveDate: '2016-02-12',
    registrationStatus: 'Final',
    version: '1.1',
    dataStructures: [adsl],
    _links: {
        ...self('/mdr/adam/adamig-1-1'),
        model: link('/mdr/adam/adam-2-1', 'Foundational Model'),
        priorVersion: link('/mdr/adam/adamig-1-0', 'Implementation Guide'),
    },
};

const sdtmPath = '/mdr/sdtmig/3-3';
const specialClass = `${sdtmPath}/classes/SpecialPurpose`;
const eventClass = `${sdtmPath}/classes/Events`;

const dataset = (name, variables, parent) => ({
    name,
    label: `Dataset ${name}`,
    description: `About ${name}`,
    datasetStructure: 'One record',
    datasetVariables: variables.map((item, index) =>
        variable(`${sdtmPath}/datasets/${name}`, item, { ordinal: String(index + 1), core: 'Exp', role: 'Topic' }, {
            ...(item === 'SEX' && { codelist: [link(rootCodeList)] }),
            ...(item === 'ARMCD' && { codelist: link(rootCodeList) }),
        })),
    _links: {
        ...self(`${sdtmPath}/datasets/${name}`, 'SDTM Dataset'),
        ...(parent && { parentClass: link(parent, 'Class', 'Parent') }),
    },
});

const sdtmIg = {
    name: 'SDTMIG v3.3',
    version: '3.3',
    classes: [
        {
            name: 'Special-Purpose',
            ordinal: '1',
            label: 'Special-Purpose',
            description: 'Special',
            datasets: [dataset('DM', ['USUBJID', 'SEX']), dataset('TA', ['STUDYID', 'ARMCD'])],
            _links: self(specialClass),
        },
        {
            name: 'Events',
            ordinal: '2',
            label: 'Events',
            classVariables: [variable(eventClass, '--TERM')],
            datasets: [dataset('AE', ['USUBJID', 'AETERM'])],
            _links: self(eventClass),
        },
    ],
    _links: { ...self(sdtmPath), model: link('/mdr/sdtm/1-7') },
};

const sdtmModel = {
    name: 'SDTM v1.7',
    version: '1.7',
    classes: [
        {
            name: 'Events',
            ordinal: '1',
            label: 'Events',
            classVariables: [
                variable('/mdr/sdtm/1-7/classes/Events', '--TERM', { roleDescription: 'The topic' }),
                variable('/mdr/sdtm/1-7/classes/Events', '--DTC'),
            ],
            _links: self('/mdr/sdtm/1-7/classes/Events'),
        },
    ],
};

const cdashPath = '/mdr/cdashig/2-0';
const field = (path, name, extra = {}, links = {}) => ({
    ordinal: '1',
    name,
    label: `Field ${name}`,
    definition: 'Definition',
    questionText: 'Question?',
    prompt: 'Prompt',
    completionInstructions: 'Fill in',
    implementationNotes: 'Note',
    mappingInstructions: 'Map',
    simpleDatatype: 'Char',
    ...extra,
    _links: { ...self(`${path}/fields/${name}`, 'Field'), ...links },
});

const scenario = (id, name, fields) => ({
    domain: 'VS',
    scenario: name,
    fields: fields.map(item => field(`${cdashPath}/scenarios/${id}`, item)),
    _links: self(`${cdashPath}/scenarios/${id}`, 'Scenario'),
});

const findingsClass = `${cdashPath}/classes/Findings`;
const domain = (name, fields, links = {}) => ({
    name,
    label: `Domain ${name}`,
    ...(fields && { fields: fields.map(item => field(`${cdashPath}/domains/${name}`, item)) }),
    _links: { ...self(`${cdashPath}/domains/${name}`, 'Domain'), parentClass: link(findingsClass), ...links },
});

const vs = domain('VS', ['USUBJID'], {
    scenarios: [
        link(`${cdashPath}/scenarios/VS.Central`),
        link(`${cdashPath}/scenarios/VS.Local`),
        link(`${cdashPath}/scenarios/VS.Missing`),
    ],
});

const cdashIg = {
    name: 'CDASHIG v2.0',
    version: '2.0',
    classes: [
        {
            name: 'Findings',
            ordinal: '1',
            label: 'Findings',
            scenarios: [
                scenario('VS.Central', 'Central processing', ['VSORRES', 'VSDAT']),
                scenario('VS.Local', 'Local processing', ['VSDAT']),
            ],
            _links: self(findingsClass),
        },
    ],
    domains: [vs, domain('LB', ['LBTEST']), { name: 'NOCLASS', fields: [] }],
};

const cdashModel = {
    name: 'CDASH Model v1.1',
    classes: [
        {
            name: 'Events',
            ordinal: '1',
            cdashModelFields: [
                field('/mdr/cdash/1-1/classes/Events', '--TERM', {}, {
                    sdtmigDatasetMappingTargets: link('/mdr/sdtmig/3-3/datasets/AE/variables/AETERM'),
                }),
            ],
            _links: self('/mdr/cdash/1-1/classes/Events'),
        },
    ],
};

const codeList = {
    conceptId: 'C66731',
    name: 'Sex',
    extensible: 'false',
    submissionValue: 'SEX',
    definition: 'Sex of a subject',
    preferredTerm: 'CDISC SDTM Sex Terminology',
    synonyms: ['Gender', 'Sex'],
    terms: [
        { conceptId: 'C16576', submissionValue: 'F', definition: 'Female', preferredTerm: 'Female', synonyms: ['Woman'] },
        { conceptId: 'C20197', submissionValue: 'M', definition: 'Male', preferredTerm: 'Male' },
    ],
};

const ctPackage = {
    name: 'SDTM CT 2023-12-15',
    description: 'Terminology',
    source: 'NCI',
    effectiveDate: '2023-12-15',
    registrationStatus: 'Final',
    version: '2023-12-15',
    codelists: [
        { ...codeList, _links: self(`${ct}/codelists/C66731`) },
        { ...codeList, conceptId: 'C66742', name: 'No Yes Response', extensible: 'true', terms: [] },
        { ...codeList, conceptId: 'C1', extensible: undefined },
    ],
    _links: { ...self(ct), priorVersion: link(oldCt, 'Terminology') },
};

const responses = {
    '/mdr/lastupdated': {
        overall: '2024-03-01',
        'data-analysis': '2024-01-01',
        _links: self('/mdr/lastupdated'),
    },
    '/mdr/products': products,
    '/mdr/adam/adamig-1-1': adam,
    '/mdr/adam/adam-occds-1-0': { name: 'OCCDS', version: '1.0', dataStructures: [] },
    '/mdr/adam/adamig-1-1/datastructures': {
        _links: { dataStructures: [link(adslPath, 'Data Structure', 'Subject-Level Analysis Dataset')] },
    },
    [adslPath]: adsl,
    '/mdr/sdtmig/3-3': sdtmIg,
    '/mdr/sdtm/1-7': sdtmModel,
    [`${sdtmPath}/datasets`]: {
        _links: {
            datasets: [
                link(`${sdtmPath}/datasets/DM`, 'SDTM Dataset', 'Demographics'),
                link(`${sdtmPath}/datasets/AE`, 'SDTM Dataset', 'Adverse Events'),
            ],
        },
    },
    [`${sdtmPath}/datasets/DM`]: dataset('DM', ['USUBJID', 'SEX'], specialClass),
    [`${sdtmPath}/datasets/CO`]: dataset('CO', ['COVAL'], specialClass),
    [`${sdtmPath}/datasets/AE`]: dataset('AE', ['USUBJID'], eventClass),
    '/mdr/cdashig/2-0': cdashIg,
    [`${cdashPath}/domains/VS`]: vs,
    '/mdr/cdash/1-1': cdashModel,
    [ct]: ctPackage,
    [oldCt]: { ...ctPackage, version: '2022-12-16', codelists: undefined, _links: undefined },
    [rootCodeList]: {
        _links: {
            versions: [link(`${oldCt}/codelists/C66731`), link(`${ct}/codelists/C66731`)],
        },
    },
    [`${ct}/codelists/C66731`]: codeList,
};

export const nciXml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<!-- Synthetic -->',
    '<ODM xmlns="http://www.cdisc.org/ns/odm/v1.3" xmlns:nciodm="http://example.org/nci" FileType="Snapshot"',
    '    Originator="CDISC" SourceSystemVersion="2023-12-15">',
    '<Study OID="S"><GlobalVariables><StudyName>Name</StudyName>',
    '<StudyDescription>SDTM Terminology, synthetic</StudyDescription></GlobalVariables>',
    '<MetaDataVersion OID="M">',
    '<CodeList OID="CL.C66731.SEX" Name="Sex" DataType="text" nciodm:ExtCodeID="C66731" nciodm:CodeListExtensible="No">',
    '  <Description><TranslatedText xml:lang="en">Sex of a subject,',
    '  on two lines</TranslatedText></Description>',
    '  <EnumeratedItem CodedValue="F" nciodm:ExtCodeID="C16576">',
    '    <nciodm:CDISCSynonym>Woman</nciodm:CDISCSynonym>',
    '    <nciodm:CDISCSynonym>Female</nciodm:CDISCSynonym>',
    '    <nciodm:CDISCDefinition> A female person </nciodm:CDISCDefinition>',
    '    <nciodm:PreferredTerm>Female</nciodm:PreferredTerm>',
    '  </EnumeratedItem>',
    '  <EnumeratedItem CodedValue="UNKNOWN',
    'VALUE" nciodm:ExtCodeID="C17998">',
    '    <nciodm:CDISCSynonym>U</nciodm:CDISCSynonym>',
    '    <nciodm:CDISCDefinition><![CDATA[Not known <yet>]]></nciodm:CDISCDefinition>',
    '    <nciodm:PreferredTerm/>',
    '  </EnumeratedItem>',
    '  <nciodm:CDISCSubmissionValue>SEX</nciodm:CDISCSubmissionValue>',
    '  <nciodm:CDISCSynonym>Sex</nciodm:CDISCSynonym>',
    '  <nciodm:PreferredTerm>CDISC SDTM Sex Terminology</nciodm:PreferredTerm>',
    '</CodeList>',
    '<CodeList OID="CL.C2.ONE" Name="One term" nciodm:ExtCodeID="C2" nciodm:CodeListExtensible="Yes">',
    '  <EnumeratedItem CodedValue="Y" nciodm:ExtCodeID="C49488"></EnumeratedItem>',
    '  <nciodm:CDISCSubmissionValue>ONE</nciodm:CDISCSubmissionValue>',
    '</CodeList>',
    '</MetaDataVersion></Study></ODM>',
].join('\r\n');
// How the server answers: set by the scenario
export const server = { mode: 'ok', log: [] };

export const respond = (url, headers) => {
    server.log.push({ url, headers: Object.entries(headers) });
    if (server.mode === 'offline') {
        throw new Error('Could not connect to library.cdisc.org');
    }
    let statusCode = 200;
    let body;
    const data = responses[url.replace(base, '')];
    if (server.mode === '401') {
        statusCode = 401;
        body = '{"statusCode":401}';
    } else if (server.mode === 'badjson') {
        body = '<html></html>';
    } else if (server.mode === 'nooverall') {
        body = '{}';
    } else if (data === undefined || server.mode === '404') {
        statusCode = 404;
        body = '{"statusCode":404}';
    } else {
        body = JSON.stringify(data);
    }
    return {
        statusCode,
        headers: { 'content-type': 'application/json;charset=UTF-8' },
        body,
        bytesRead: body.length + 100,
        bytesWritten: url.length,
    };
};

// What src-tauri/src/library.rs answers with
export const encodeAnswer = ({ body, ...description }) => {
    const encoder = new TextEncoder();
    const head = encoder.encode(JSON.stringify(description));
    const tail = encoder.encode(body);
    const result = new Uint8Array(4 + head.length + tail.length);
    new DataView(result.buffer).setUint32(0, head.length, true);
    result.set(head, 4);
    result.set(tail, 4 + head.length);
    return result.buffer;
};
