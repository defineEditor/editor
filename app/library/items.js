// @ts-check
// Variables, fields and codelists
// Ported from cla-wrapper, Copyright (c) 2019 Dmitry Kolosov, Sergei Krivtcov. MIT License: see LICENSE
// in this folder.
import { LibraryObject, lastSegment } from './libraryObject.js';

export class CodeList extends LibraryObject {
    /** @param {any} [parameters] */
    constructor ({ conceptId, extensible, name, submissionValue, definition, preferredTerm, synonyms, terms = [], href, coreObject } = {}) {
        super();
        if (conceptId) {
            this.conceptId = conceptId;
        } else if (href) {
            this.conceptId = lastSegment(href);
        }
        this.name = name;
        this.extensible = extensible;
        this.submissionValue = submissionValue;
        this.definition = definition;
        this.preferredTerm = preferredTerm;
        this.synonyms = synonyms;
        this.terms = terms;
        this.href = href;
        this.coreObject = coreObject;
    }

    parseResponse (raw) {
        this.conceptId = raw.conceptId;
        this.name = raw.name;
        if (raw.extensible === 'true') {
            this.extensible = true;
        } else if (raw.extensible === 'false') {
            this.extensible = false;
        }
        this.submissionValue = raw.submissionValue;
        this.definition = raw.definition;
        this.preferredTerm = raw.preferredTerm;
        this.synonyms = raw.synonyms;
        this.terms = raw.terms;
    }

    /** A codelist of the NCI ODM file, as given by parseNciOdm */
    parseNciResponse (raw) {
        const list = value => Array.isArray(value) ? value : [value];
        this.conceptId = raw._ExtCodeID;
        this.name = raw._Name;
        this.extensible = raw._CodeListExtensible === 'Yes';
        this.submissionValue = raw.CDISCSubmissionValue;
        this.definition = raw?.Description?.TranslatedText['#text'];
        this.preferredTerm = raw.PreferredTerm;
        if (raw.CDISCSynonym !== undefined) {
            this.synonyms = list(raw.CDISCSynonym);
        }
        const items = raw.EnumeratedItem === undefined ? [] : list(raw.EnumeratedItem);
        this.terms = items.map(item => ({
            conceptId: item._ExtCodeID,
            submissionValue: item._CodedValue,
            definition: item.CDISCDefinition,
            preferredTerm: item.PreferredTerm,
            synonyms: item.CDISCSynonym === undefined ? undefined : list(item.CDISCSynonym),
        }));
    }

    getFormattedTerms () {
        return this.terms;
    }
}

class Item extends LibraryObject {
    /** @param {any} parameters */
    constructor ({ id, ordinal, name, label, simpleDatatype, codelist, codelistHref, type, href, coreObject }) {
        super();
        if (id) {
            this.id = id;
        } else if (href !== undefined) {
            // Items of datasets, data structures and domains are prefixed with its name
            this.id = /\/(?:datastructures|datasets|domains)\//.test(href)
                ? href.replace(/.*\/(?:datastructures|datasets|domains)\/(.*?)\/.*\/(.*)$/, '$1.$2')
                : lastSegment(href);
        }
        this.ordinal = ordinal;
        this.name = name;
        this.label = label;
        this.simpleDatatype = simpleDatatype;
        this.codelist = codelist;
        this.codelistHref = codelistHref;
        this.type = type;
        this.href = href;
        this.coreObject = coreObject;
    }

    parseItemResponse (raw) {
        this.ordinal = raw.ordinal;
        this.name = raw.name;
        this.label = raw.label;
        this.simpleDatatype = raw.simpleDatatype;
        if (raw.hasOwnProperty('_links')) {
            const link = raw._links.codelist;
            const href = Array.isArray(link) && link.length > 0 && link[0].href ? link[0].href : link?.href;
            if (href) {
                this.codelistHref = href;
                this.codelist = href.replace(/.*\/(\S+)/, '$1');
            }
            if (raw._links?.self?.type) {
                this.type = raw._links.self.type;
            }
        }
    }

    /** The latest version of the codelist of the item */
    async getCodeList () {
        if (this.codelistHref) {
            const root = /** @type {any} */ (await this.getRawResponse(this.codelistHref));
            const versions = root?._links?.versions;
            if (versions) {
                const { href } = versions[versions.length - 1];
                if (href) {
                    const codeList = new CodeList({ href, coreObject: this.coreObject });
                    await codeList.load();
                    return codeList;
                }
            }
        }
    }
}

export class Variable extends Item {
    /** @param {any} [parameters] */
    constructor ({
        id, ordinal, name, label, description, core, simpleDatatype, role, roleDescription,
        valueList = [], codelist, codelistHref, describedValueDomain, type, href, coreObject,
    } = {}) {
        super({ id, ordinal, name, label, simpleDatatype, codelist, codelistHref, type, href, coreObject });
        this.description = description;
        this.core = core;
        this.role = role;
        this.roleDescription = roleDescription;
        this.valueList = valueList;
        this.describedValueDomain = describedValueDomain;
    }

    parseResponse (raw) {
        this.parseItemResponse(raw);
        this.description = raw.description;
        this.core = raw.core;
        this.role = raw.role;
        this.roleDescription = raw.roleDescription;
        this.valueList = raw.valueList;
        this.describedValueDomain = raw.describedValueDomain;
    }
}

export class Field extends Item {
    /** @param {any} [parameters] */
    constructor ({
        id, ordinal, name, label, definition, questionText, prompt, completionInstructions, implementationNotes,
        simpleDatatype, mappingInstructions, sdtmigDatasetMappingTargetsHref, codelist, codelistHref, type, href, coreObject,
    } = {}) {
        super({ id, ordinal, name, label, simpleDatatype, codelist, codelistHref, type, href, coreObject });
        this.definition = definition;
        this.questionText = questionText;
        this.prompt = prompt;
        this.completionInstructions = completionInstructions;
        this.implementationNotes = implementationNotes;
        this.mappingInstructions = mappingInstructions;
        this.sdtmigDatasetMappingTargetsHref = sdtmigDatasetMappingTargetsHref;
    }

    parseResponse (raw) {
        this.parseItemResponse(raw);
        this.definition = raw.definition;
        this.questionText = raw.questionText;
        this.prompt = raw.prompt;
        this.completionInstructions = raw.completionInstructions;
        this.implementationNotes = raw.implementationNotes;
        this.mappingInstructions = raw.mappingInstructions;
        if (raw._links?.sdtmigDatasetMappingTargets?.href) {
            this.sdtmigDatasetMappingTargetsHref = raw._links.sdtmigDatasetMappingTargets.href;
        }
    }
}
