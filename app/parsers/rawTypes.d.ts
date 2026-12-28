// The XML of a Define-XML file as utils/xmlToObject.js gives it, after removeNamespace and convertAttrsToLCC
// of parsers/parseUtils.js: names have no namespace prefix and start in lower case. Attributes are in "$",
// text of an element with attributes in "_", children are arrays. An element with neither is only its text:
// reading "$" or a child of such a string gives undefined, so it is typed as an element with nothing.
// "$" is required where an element without attributes is not accepted.
import type * as T from '../core/defineTypes';

export interface Element<Attributes> {
    $?: Attributes;
}

export type Alias = Element<T.Alias>;
export type TranslatedText = string | { $?: { lang?: string }; _?: string };
/** Description and Decode */
export interface Description {
    translatedText: TranslatedText[];
}
export type FormalExpression = string | { $?: { context?: string }; _?: string };

export type PdfPageRef = Element<T.PdfPageRef>;
export interface DocumentRef extends Element<{ leafId?: string }> {
    pDFPageRef?: PdfPageRef[];
}
/** AnnotatedCRF and SupplementalDoc */
export interface DocumentCollection {
    documentRef?: DocumentRef[];
}

export interface Leaf extends Element<{ id?: string; href?: string }> {
    title?: string[];
}

export interface Origin extends Element<{ type?: string; source?: string }> {
    description?: Description[];
    documentRef?: DocumentRef[];
}

export interface ItemRefAttributes extends Partial<T.ItemRef> {
    orderNumber?: string;
    keySequence?: string;
}
export interface ItemRef {
    $: ItemRefAttributes;
    whereClauseRef?: { $: { whereClauseOid: string } }[];
}

export interface ItemGroupAttributes extends Partial<Omit<T.ItemGroup, 'alias'>> {
    sASDatasetName?: string;
    class?: string;
    alias?: T.Alias;
}
export interface ItemGroupDef extends Element<ItemGroupAttributes> {
    description?: Description[];
    itemRef?: ItemRef[];
    alias?: Alias[];
    leaf?: Leaf[];
}

export interface ItemDefAttributes extends Partial<T.ItemDef> {
    sASFieldName?: string;
    significantDigits?: string;
    /** Parsed, but the model does not keep it */
    alias?: T.Alias;
}
export interface ItemDef extends Element<ItemDefAttributes> {
    description?: Description[];
    codeListRef?: { $: { codeListOid: string } }[];
    origin?: Origin[];
    valueListRef?: { $: { valueListOid: string } }[];
    alias?: Alias[];
}

export interface ValueListDef {
    $: Partial<T.ValueList>;
    description?: Description[];
    itemRef?: ItemRef[];
}

export interface RangeCheck {
    $: { comparator?: string; softHard?: string; itemOid?: string };
    checkValue?: string[];
}
export interface WhereClauseDef extends Element<Partial<T.WhereClause>> {
    rangeCheck?: RangeCheck[];
}

export type EnumeratedItemAttributes = T.EnumeratedItem & { orderNumber?: string };
export interface EnumeratedItem extends Element<EnumeratedItemAttributes> {
    alias?: Alias[];
}
export interface CodeListItem extends EnumeratedItem {
    decode?: Description[];
}
export interface CodeListAttributes extends Partial<T.CodeList> {
    sASFormatName?: string;
}
export interface CodeList extends Element<CodeListAttributes> {
    description?: Description[];
    alias?: Alias[];
    codeListItem?: CodeListItem[];
    enumeratedItem?: EnumeratedItem[];
    externalCodeList?: Element<T.ExternalCodeList>[];
}

export interface MethodDef {
    $: { oid: string; name?: string; type?: string };
    description?: Description[];
    documentRef?: DocumentRef[];
    formalExpression?: FormalExpression[];
}

export interface CommentDef {
    $: { oid: string };
    description?: Description[];
    documentRef?: DocumentRef[];
}

export interface AnalysisDataset extends Element<Partial<T.AnalysisDataset>> {
    whereClauseRef?: { $: { whereClauseOid: string } }[];
    analysisVariable?: { $: { itemOid: string } }[];
}
export interface ProgrammingCode extends Element<Partial<T.ProgrammingCode>> {
    code?: string[];
    documentRef?: DocumentRef[];
}
export interface AnalysisResult extends Element<Partial<T.AnalysisResult>> {
    description?: Description[];
    analysisDatasets?: (Element<{ commentOid?: string }> & { analysisDataset?: AnalysisDataset[] })[];
    documentation?: { description?: Description[]; documentRef?: DocumentRef[] }[];
    programmingCode?: ProgrammingCode[];
}
export interface ResultDisplay {
    $: Partial<T.ResultDisplay> & { oid: string };
    description?: Description[];
    documentRef?: DocumentRef[];
    analysisResult?: AnalysisResult[];
}
export interface AnalysisResultDisplays {
    resultDisplay?: ResultDisplay[];
}

export interface MetaDataVersionAttributes {
    oid?: string;
    name?: string;
    description?: string;
    defineVersion?: string;
    standardName?: string;
    standardVersion?: string;
    commentOid?: string;
}
export interface MetaDataVersion {
    $: MetaDataVersionAttributes;
    annotatedCrf?: DocumentCollection[];
    supplementalDoc?: DocumentCollection[];
    analysisResultDisplays?: AnalysisResultDisplays[];
    leaf?: Leaf[];
    valueListDef?: ValueListDef[];
    whereClauseDef?: WhereClauseDef[];
    itemGroupDef?: ItemGroupDef[];
    itemDef?: ItemDef[];
    codeList?: CodeList[];
    methodDef?: MethodDef[];
    commentDef?: CommentDef[];
}

export interface GlobalVariables {
    studyName?: string[];
    studyDescription?: string[];
    protocolName?: string[];
}

export interface Study {
    $: Partial<T.Study>;
    globalVariables: GlobalVariables[];
    metaDataVersion: MetaDataVersion[];
}

export interface Odm {
    $: Partial<T.Odm>;
    study: Study[];
}

/** Result of utils/readXml.js */
export interface Xml {
    data: { odm: Odm };
    stylesheetLocation?: string;
}
