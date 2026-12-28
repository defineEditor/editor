// Types of the Define-XML model, for the JSDoc of the parsers, writers and model classes. Nothing here exists
// at run time. The interfaces describe the data as the Redux store and the saved files have it: plain objects,
// which are class instances only until they are copied. A property with "?" can be absent or undefined.
import type { ReviewComment } from './mainStructure.js';

/** Items of an object are looked up by OID */
export type ByOid<V> = Record<string, V>;
/** Attribute values are strings as parsed; some editors store numbers */
export type NumberValue = string | number;

export interface TranslatedText {
    lang?: string;
    value: string;
    /** The same text in other languages: the editor keeps them, but does not show them */
    translations?: { lang?: string; value: string }[];
}

export interface Alias {
    name?: string;
    context?: string;
}

export interface ExternalCodeList {
    dictionary?: string;
    version?: string;
    ref?: string;
    href?: string;
}

export interface Leaf {
    id?: string;
    href?: string;
    /** def:title */
    title?: string;
    /** Not part of Define-XML; documentTableEditor writes the string 'false' for a new document */
    isPdf?: boolean | string;
    /** Not part of Define-XML: annotatedCrf, supplementalDoc or other */
    type?: string;
}

export interface PdfPageRef {
    type?: string;
    pageRefs?: string;
    firstPage?: NumberValue;
    lastPage?: NumberValue;
    /** Define-XML 2.1 */
    title?: string;
}

/** def:DocumentRef */
export interface Document {
    leafId?: string;
    pdfPageRefs: PdfPageRef[];
}

export type DocumentCollection = ByOid<Document>;

export interface Origin {
    type?: string;
    /** Define-XML 2.1 */
    source?: string;
    descriptions: TranslatedText[];
    documents: Document[];
}

export interface RangeCheck {
    comparator?: string;
    softHard: string;
    itemOid?: string;
    checkValues: string[];
    /** Not part of Define-XML: dataset of the variable */
    itemGroupOid?: string;
}

export interface WhereClauseSources {
    valueLists: string[];
    /** ItemGroup OIDs by AnalysisResult OID */
    analysisResults: ByOid<string[]>;
}

export interface WhereClause {
    oid: string;
    commentOid?: string;
    rangeChecks: RangeCheck[];
    sources: WhereClauseSources;
}

export interface CodeListSources {
    itemDefs: string[];
}

export interface EnumeratedItem {
    codedValue?: string;
    rank?: NumberValue;
    /** def:ExtendedValue */
    extendedValue?: string;
    alias?: Alias;
    /** Aliases which the editor does not use, but keeps */
    otherAliases?: Alias[];
}

export interface CodeListItem extends EnumeratedItem {
    decodes: TranslatedText[];
}

export interface CodeList {
    oid: string;
    name: string;
    dataType?: string;
    /** Define-XML 2.1 */
    standardOid?: string;
    /** SASFormatName */
    formatName?: string;
    /** Define-XML 2.1 */
    commentOid?: string;
    externalCodeList?: ExternalCodeList;
    alias?: Alias;
    /** Aliases which the editor does not use, but keeps */
    otherAliases?: Alias[];
    descriptions: TranslatedText[];
    enumeratedItems?: ByOid<EnumeratedItem>;
    codeListItems?: ByOid<CodeListItem>;
    /** Order of the items, instead of OrderNumber */
    itemOrder: string[];
    /** Not part of Define-XML: decoded, enumerated or external */
    codeListType?: string;
    linkedCodeListOid?: string;
    cdiscSubmissionValue?: string;
    sources: CodeListSources;
    reviewCommentOids: string[];
}

export interface CommentSources {
    itemDefs: string[];
    itemGroups: string[];
    whereClauses: string[];
    codeLists: string[];
    metaDataVersion: string[];
    analysisResults: string[];
}

export interface Comment<Sources = CommentSources> {
    oid?: string;
    descriptions: TranslatedText[];
    documents: Document[];
    sources: Sources;
}

export interface MethodSources {
    /** ItemRef OIDs by ItemGroup OID */
    itemGroups: ByOid<string[]>;
    /** ItemRef OIDs by ValueList OID */
    valueLists: ByOid<string[]>;
}

export interface FormalExpression {
    context?: string;
    value?: string;
}

export interface Method extends Comment<MethodSources> {
    name: string;
    type: string;
    formalExpressions: FormalExpression[];
    /** Not part of Define-XML: the name is generated on save */
    autoMethodName: boolean;
}

export interface Standard {
    oid: string;
    name?: string;
    type?: string;
    publishingSet?: string;
    version?: string;
    isDefault?: string;
    commentOid?: string;
}

export interface DatasetSubClass {
    name?: string;
    parentClass?: string;
}

/** def:Class; an empty object for a dataset without one */
export interface DatasetClass {
    name?: string;
    subClasses?: DatasetSubClass[];
}

export interface ItemRef {
    /** Not part of Define-XML */
    oid: string;
    itemOid?: string;
    mandatory?: string;
    methodOid?: string;
    role?: string;
    roleCodeListOid?: string;
    whereClauseOid?: string;
    /** Define-XML 2.1 */
    isNonStandard?: string;
    /** Define-XML 2.1 */
    hasNoData?: string;
}

export interface ItemGroup {
    oid: string;
    name: string;
    domain?: string;
    /** SASDatasetName */
    datasetName?: string;
    repeating: string;
    isReferenceData?: string;
    purpose?: string;
    /** def:Structure */
    structure?: string;
    datasetClass: DatasetClass;
    archiveLocationId?: string;
    commentOid?: string;
    /** Define-XML 2.1 */
    isNonStandard?: string;
    /** Define-XML 2.1 */
    hasNoData?: string;
    /** Define-XML 2.1 */
    standardOid?: string;
    alias?: Alias;
    /** Aliases which the editor does not use, but keeps */
    otherAliases?: Alias[];
    /** Blank if the dataset has no location */
    leaf: Leaf;
    /** Programming note, not part of Define-XML */
    note?: string;
    descriptions: TranslatedText[];
    itemRefs: ByOid<ItemRef>;
    /** Order of the ItemRefs, instead of OrderNumber */
    itemRefOrder: string[];
    /** ItemRef OIDs, instead of KeySequence */
    keyOrder: string[];
    reviewCommentOids: string[];
}

export interface ItemDefSources {
    itemGroups: string[];
    valueLists: string[];
}

export interface ItemDef {
    oid: string;
    name: string;
    dataType?: string;
    length?: NumberValue;
    /** SignificantDigits */
    fractionDigits?: NumberValue;
    /** SASFieldName */
    fieldName?: string;
    /** def:DisplayFormat */
    displayFormat?: string;
    commentOid?: string;
    codeListOid?: string;
    valueListOid?: string;
    origins: Origin[];
    descriptions: TranslatedText[];
    /** Aliases which the editor does not use, but keeps */
    otherAliases?: Alias[];
    /** The rest is not part of Define-XML */
    parentItemDefOid?: string;
    reviewCommentOids: string[];
    note?: string;
    lengthAsData?: boolean;
    lengthAsCodeList?: boolean;
    sources: ItemDefSources;
}

export interface ValueList {
    oid: string;
    itemRefs: ByOid<ItemRef>;
    itemRefOrder: string[];
    /** Define-XML 2.1 */
    descriptions: TranslatedText[];
    keyOrder: string[];
    sources: { itemDefs: string[] };
}

export interface AnalysisDataset {
    itemGroupOid?: string;
    whereClauseOid?: string;
    analysisVariableOids: string[];
}

export interface Documentation {
    descriptions: TranslatedText[];
    documents: Document[];
}

export interface ProgrammingCode {
    context?: string;
    code?: string;
    documents: Document[];
}

export interface AnalysisResult {
    oid?: string;
    parameterOid?: string;
    analysisReason?: string;
    analysisPurpose?: string;
    descriptions: TranslatedText[];
    /** By ItemGroup OID */
    analysisDatasets: ByOid<AnalysisDataset>;
    analysisDatasetOrder: string[];
    analysisDatasetsCommentOid?: string;
    documentation?: Documentation;
    programmingCode?: ProgrammingCode;
    reviewCommentOids: string[];
    sources: { resultDisplays: string[] };
}

export interface ResultDisplay {
    oid?: string;
    name: string;
    descriptions: TranslatedText[];
    documents: Document[];
    analysisResultOrder: string[];
    /** Only while parsing and writing: the results are kept in AnalysisResultDisplays */
    analysisResults?: ByOid<AnalysisResult>;
    reviewCommentOids: string[];
}

export interface AnalysisResultDisplays {
    resultDisplays: ByOid<ResultDisplay>;
    resultDisplayOrder: string[];
    analysisResults: ByOid<AnalysisResult>;
}

/** Order of the objects, which Define-XML gives by the order of the elements */
export interface Order {
    itemGroupOrder: string[];
    codeListOrder: string[];
    leafOrder: string[];
    standardOrder?: string[];
}

export interface MetaDataVersion {
    oid: string;
    name?: string;
    defineVersion?: string;
    description?: string;
    /** Define-XML 2.1 */
    commentOid?: string;
    standards: ByOid<Standard>;
    annotatedCrf: DocumentCollection;
    supplementalDoc: DocumentCollection;
    valueLists: ByOid<ValueList>;
    whereClauses: ByOid<WhereClause>;
    itemGroups: ByOid<ItemGroup>;
    itemDefs: ByOid<ItemDef>;
    codeLists: ByOid<CodeList>;
    methods: ByOid<Method>;
    comments: ByOid<Comment>;
    leafs: ByOid<Leaf>;
    /** An empty object without Analysis Results Metadata */
    analysisResultDisplays: Partial<AnalysisResultDisplays>;
    /** Not part of Define-XML: ADaM, SDTM or SEND */
    model?: string;
    order: Order;
    lang: string;
    reviewCommentOids: string[];
}

export interface GlobalVariables {
    protocolName?: string;
    studyName?: string;
    studyDescription?: string;
    /** Not part of Define-XML */
    reviewCommentOids: string[];
}

export interface Study {
    oid?: string;
    globalVariables: GlobalVariables;
    metaDataVersion: MetaDataVersion;
}

export interface Odm {
    schemaLocation?: string;
    odmVersion?: string;
    fileType?: string;
    fileOid?: string;
    creationDateTime?: string;
    asOfDateTime?: string;
    originator?: string;
    sourceSystem?: string;
    sourceSystemVersion?: string;
    /** def:Context, Define-XML 2.1 */
    context?: string;
    /** Namespaces; arm is absent without Analysis Results Metadata */
    xlink?: string;
    arm?: string;
    def?: string;
    xmlns?: string;
    xsi?: string;
    study: Study;
    /** The rest is not part of Define-XML; stylesheetLocation is the xml-stylesheet instruction */
    stylesheetLocation?: string;
    defineId?: string;
    actualData?: unknown;
    reviewComments: ByOid<ReviewComment>;
    reviewCommentOids: string[];
}
