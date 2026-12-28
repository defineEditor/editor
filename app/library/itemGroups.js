// @ts-check
// Datasets, domains, data structures and classes of a product
// Ported from cla-wrapper, Copyright (c) 2019 Dmitry Kolosov, Sergei Krivtcov. MIT License: see LICENSE
// in this folder.
import { LibraryObject, lastSegment } from './libraryObject.js';
import { Variable, Field } from './items.js';

// An object per raw entry, with the name and the endpoint of the entry
const create = (Type, raw, coreObject) => {
    const object = new Type({ name: raw.name, href: raw._links?.self?.href, coreObject });
    object.parseResponse(raw);
    return object;
};

const byId = objects => Object.fromEntries(objects.map(object => [object.id, object]));

// Items of several groups in one object
const mergeItems = groups => {
    let result = {};
    groups.forEach(group => {
        result = { ...result, ...group.getItems() };
    });
    return result;
};

// Standard names are patterns: TRxxPGy matches TR01PG12, --DTC matches AEDTC, *DT matches ADT
const matches = (name, item) => {
    let pattern = item.name;
    if (/[-*wxyz]/.test(pattern)) {
        pattern = pattern
            .replace(/[xzw]/g, '\\d')
            .replace(/y/g, '[1-9]?\\d')
            .replace(/\*/g, '\\w+')
            .replace(/-/g, '\\w');
    }
    return new RegExp('^' + pattern + '$', 'i').test(name);
};

class ItemGroup extends LibraryObject {
    /** @param {any} parameters */
    constructor ({ id, name, label, itemType, type, href, coreObject }) {
        super();
        this.itemType = itemType;
        this.name = name || lastSegment(href);
        this.id = id || this.name;
        this.label = label;
        this.href = href;
        this.type = type;
        this.coreObject = coreObject;
    }

    parseResponse (raw) {
        this.name = raw.name;
        this.label = raw.label;
        const Type = this.itemType === 'fields' ? Field : Variable;
        const items = byId((raw[this.itemType] || []).map(item => create(Type, item, this.coreObject)));
        if (raw._links?.self?.type) {
            this.type = raw._links.self.type;
        }
        this[this.itemType] = items;
    }

    /** Fields of CDASH scenarios overlap: only one of them is returned */
    getItems () {
        const self = /** @type {any} */ (this);
        let result = {};
        Object.values(self[this.itemType] || {}).forEach(item => {
            result[item.id] = item;
        });
        if (self.scenarios) {
            result = { ...result, ...mergeItems(Object.values(self.scenarios)) };
        }
        return result;
    }

    findMatchingItems (name) {
        const self = /** @type {any} */ (this);
        let result = Object.values(self[this.itemType] || {}).filter(item => matches(name, item));
        Object.values(self.scenarios || {}).forEach(scenario => {
            result = result.concat(scenario.findMatchingItems(name));
        });
        return result;
    }
}

export class Dataset extends ItemGroup {
    /** @param {any} [parameters] */
    constructor ({ id, name, label, description, dataStructure, datasetVariables = {}, href, coreObject } = {}) {
        super({ id, name, label, itemType: 'datasetVariables', href, coreObject });
        this.description = description;
        this.dataStructure = dataStructure;
        this.datasetVariables = datasetVariables;
    }

    parseResponse (raw) {
        super.parseResponse(raw);
        this.description = raw.description;
        this.dataStructure = raw.dataStructure;
    }
}

class AnalysisVariableSet extends ItemGroup {
    /** @param {any} [parameters] */
    constructor ({ id, name, label, analysisVariables = {}, href, coreObject } = {}) {
        super({ id, name, label, itemType: 'analysisVariables', href, coreObject });
        this.analysisVariables = analysisVariables;
    }
}

class Scenario extends LibraryObject {
    /** @param {any} [parameters] */
    constructor ({ id, domain, scenario, type, fields = {}, href, coreObject } = {}) {
        super();
        if (id) {
            this.id = id;
        } else if (href) {
            this.id = lastSegment(href);
        }
        this.domain = domain;
        this.scenario = scenario;
        this.type = type;
        this.fields = fields;
        this.href = href;
        this.coreObject = coreObject;
    }

    parseResponse (raw) {
        this.domain = raw.domain;
        this.scenario = raw.scenario;
        const fields = Array.isArray(raw.fields) ? raw.fields : [];
        const items = byId(fields.map(field => create(Field, field, this.coreObject)));
        if (raw._links?.self?.type) {
            this.type = raw._links.self.type;
        }
        this.fields = items;
    }

    getItems () {
        return byId(Object.values(this.fields));
    }

    findMatchingItems (name) {
        return Object.values(this.fields).filter(item => matches(name, item));
    }
}

export class Domain extends ItemGroup {
    /** @param {any} [parameters] */
    constructor ({ id, name, label, fields = {}, scenarios, href, coreObject } = {}) {
        super({ id, name, label, itemType: 'fields', href, coreObject });
        this.fields = fields;
        this.scenarios = scenarios;
    }

    parseResponse (raw, scenariosRaw) {
        super.parseResponse(raw);
        if (raw._links && Array.isArray(raw._links.scenarios)) {
            this.scenarios = byId(raw._links.scenarios.map(({ href }) => {
                const scenario = new Scenario({ href, coreObject: this.coreObject });
                const found = Array.isArray(scenariosRaw) &&
                    scenariosRaw.find(entry => entry?._links?.self?.href === scenario.href);
                if (found) {
                    scenario.parseResponse(found);
                }
                return scenario;
            }));
        }
    }
}

export class DataStructure extends LibraryObject {
    /** @param {any} [parameters] */
    constructor ({ name, label, description, className, analysisVariableSets, href, coreObject } = {}) {
        super();
        this.id = lastSegment(href);
        this.name = name;
        this.label = label;
        this.description = description;
        this.className = className;
        this.analysisVariableSets = analysisVariableSets;
        this.href = href;
        this.coreObject = coreObject;
    }

    parseResponse (raw) {
        this.name = raw.name;
        this.label = raw.label || raw.title;
        this.description = raw.description;
        this.className = raw.className;
        this.analysisVariableSets = byId((raw.analysisVariableSets || []).map(set => {
            const href = set._links?.self?.href;
            const result = new AnalysisVariableSet({
                id: (href && lastSegment(href)) || set.name,
                name: set.name,
                href,
                coreObject: this.coreObject,
            });
            result.parseResponse(set);
            return result;
        }));
    }

    getItems () {
        return mergeItems(Object.values(this.analysisVariableSets || {}));
    }

    /** @returns {any} labels by the IDs of the variable sets, with descriptions; otherwise the IDs */
    getVariableSetList ({ descriptions = false } = {}) {
        const sets = this.analysisVariableSets || {};
        return descriptions
            ? Object.fromEntries(Object.keys(sets).map(id => [id, sets[id].label]))
            : Object.keys(sets);
    }
}

export class DataClass extends LibraryObject {
    /** @param {any} [parameters] */
    constructor ({ ordinal, name, label, description, datasets, domains, classVariables, cdashModelFields, href, coreObject } = {}) {
        super();
        this.id = lastSegment(href);
        this.ordinal = ordinal;
        this.name = name;
        this.label = label;
        this.description = description;
        this.datasets = datasets;
        this.domains = domains;
        this.classVariables = classVariables;
        this.cdashModelFields = cdashModelFields;
        this.href = href;
        this.coreObject = coreObject;
    }

    /**
     * @param {any} raw
     * @param {any[]} [domainsRaw] CDASH has the domains next to the classes, not in them
     */
    parseResponse (raw, domainsRaw) {
        this.name = raw.name;
        this.ordinal = raw.ordinal;
        this.label = raw.label;
        this.description = raw.description;
        if (!this.href && raw._links && raw._links.self) {
            this.href = raw._links.self.href;
        }
        const groupId = (href, entry) => (href && lastSegment(href)) || entry.name;
        if (raw.hasOwnProperty('datasets')) {
            this.datasets = Object.fromEntries(raw.datasets.map(entry => {
                const href = entry._links?.self?.href;
                const id = groupId(href, entry);
                const dataset = new Dataset({ id, name: entry.name, href, coreObject: this.coreObject });
                dataset.parseResponse(entry);
                return [id, dataset];
            }));
        }
        if (raw.hasOwnProperty('domains') || domainsRaw !== undefined) {
            const own = (raw.domains || domainsRaw)
                .filter(entry => entry?._links?.parentClass && entry._links.parentClass.href === this.href);
            this.domains = Object.fromEntries(own.map(entry => {
                const href = entry._links?.self?.href;
                const id = groupId(href, entry);
                const domain = new Domain({ id, name: entry.name, href, coreObject: this.coreObject });
                domain.parseResponse(entry, raw.scenarios);
                return [id, domain];
            }));
        }
        if (raw.hasOwnProperty('classVariables')) {
            this.classVariables = byId(raw.classVariables.map(entry => create(Variable, entry, this.coreObject)));
        }
        if (raw.hasOwnProperty('cdashModelFields')) {
            this.cdashModelFields = byId(raw.cdashModelFields.map(entry => create(Field, entry, this.coreObject)));
        }
    }

    /** With immediate, only the variables of the class itself */
    getItems ({ immediate = false } = {}) {
        const result = immediate
            ? {}
            : mergeItems([...Object.values(this.datasets || {}), ...Object.values(this.domains || {})]);
        [this.classVariables, this.cdashModelFields].forEach(items => {
            Object.values(items || {}).forEach(item => {
                result[item.id] = item;
            });
        });
        return result;
    }

    getItemGroups () {
        if (typeof this.domains === 'object' && Object.keys(this.domains).length > 0) {
            return { ...this.domains };
        } else if (typeof this.datasets === 'object' && Object.keys(this.datasets).length > 0) {
            return { ...this.datasets };
        }
        return {};
    }
}
