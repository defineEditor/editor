// @ts-check
// Products and the groups they are listed in
// Ported from cla-wrapper, Copyright (c) 2019 Dmitry Kolosov, Sergei Krivtcov. MIT License: see LICENSE
// in this folder.
import { LibraryObject, lastSegment } from './libraryObject.js';
import { CodeList } from './items.js';
import { DataClass, DataStructure, Dataset, Domain } from './itemGroups.js';
import { parseNciOdm } from './nciOdm.js';

// The last part of codelist package and ADaM endpoints, the last two parts otherwise (sdtmig-3-4)
const idFromHref = href => href.startsWith('/mdr/ct/') || href.startsWith('/mdr/adam/')
    ? lastSegment(href)
    : href.replace(/.*\/(.*)\/(.*)$/, '$1-$2');

const normalized = id => id.toLowerCase().replace(/[-. ]/g, '');

export class Product extends LibraryObject {
    /** @param {any} [parameters] */
    constructor ({
        id, name, title, label, type, description, source, effectiveDate,
        registrationStatus, version, dataClasses, dataStructures, codelists, href,
        coreObject, model, datasetType, fullyLoaded = false, dependencies,
    } = {}) {
        super();
        if (id) {
            this.id = id;
        } else if (href !== undefined) {
            this.id = idFromHref(href);
        }
        this.name = name;
        this.label = title || label;
        this.type = type;
        this.description = description;
        this.source = source;
        this.effectiveDate = effectiveDate;
        this.registrationStatus = registrationStatus;
        this.href = href;
        this.coreObject = coreObject;
        this.dataStructures = dataStructures;
        this.dataClasses = dataClasses;
        this.codelists = codelists;
        if (version) {
            this.version = version;
        } else if (/(\d+-?)+$/.test(href)) {
            const number = href.replace(/.*?(\d[\d-]*$)/, '$1');
            this.version = this.type === 'Terminology' ? number : number.replace(/-/g, '.');
        }
        if (model) {
            this.model = model;
        } else if (this.id.startsWith('adam')) {
            this.model = 'ADaM';
        } else if (this.id.startsWith('sdtm')) {
            this.model = 'SDTM';
        } else if (this.id.startsWith('send')) {
            this.model = 'SEND';
        } else if (this.id.startsWith('cdash')) {
            this.model = 'CDASH';
        } else if (this.type === 'Terminology') {
            this.model = 'SDTM';
        }
        if (datasetType) {
            this.datasetType = datasetType;
        } else if (this.type === 'Terminology') {
            this.datasetType = 'codelists';
        } else if (this.model === 'ADaM') {
            this.datasetType = 'dataStructures';
        } else if (this.model === 'SDTM' || this.model === 'SEND') {
            this.datasetType = 'datasets';
        } else if (this.model === 'CDASH') {
            this.datasetType = 'domains';
        }

        if (this.datasetType === 'codelists') {
            this.codelists = {};
        } else {
            if (this.model === 'ADaM' && !this.dataStructures) {
                this.dataStructures = {};
            }
            if (['SDTM', 'SEND', 'CDASH'].includes(this.model) && !this.dataClasses) {
                this.dataClasses = {};
            }
        }
        this.fullyLoaded = fullyLoaded;
        this.dependencies = dependencies;
    }

    parseResponse (raw) {
        const { coreObject } = this;
        this.name = raw.name;
        this.description = raw.description;
        this.source = raw.source;
        this.effectiveDate = raw.effectiveDate;
        this.registrationStatus = raw.registrationStatus;
        this.version = raw.version;
        if (raw.hasOwnProperty('dataStructures')) {
            this.dataStructures = Object.fromEntries(raw.dataStructures.map(entry => {
                const dataStructure = new DataStructure({ name: entry.name, href: entry._links?.self?.href, coreObject });
                dataStructure.parseResponse(entry);
                return [dataStructure.id, dataStructure];
            }));
        }
        if (raw.hasOwnProperty('classes')) {
            this.dataClasses = Object.fromEntries(raw.classes.map(entry => {
                const dataClass = new DataClass({ name: entry.name, href: entry._links?.self?.href, coreObject });
                dataClass.parseResponse(entry, raw.hasOwnProperty('domains') ? raw.domains : undefined);
                return [dataClass.id, dataClass];
            }));
        }
        if (raw.hasOwnProperty('codelists')) {
            this.codelists = Object.fromEntries(raw.codelists.map(entry => {
                const codeList = new CodeList({ name: entry.name, href: entry._links?.self?.href, coreObject });
                codeList.parseResponse(entry);
                if (codeList.href === undefined && this.href !== undefined) {
                    codeList.href = this.href + '/codelists/' + codeList.conceptId;
                }
                return [codeList.conceptId, codeList];
            }));
        }
        if (raw._links) {
            this.dependencies = Object.fromEntries(Object.keys(raw._links)
                .filter(link => link !== 'self')
                .map(link => [link, { ...raw._links[link], id: idFromHref(raw._links[link].href) }]));
        }
    }

    /** A Controlled Terminology file of the NCI site (ODM XML) */
    parseNciResponse (xml) {
        const { ODM } = parseNciOdm(xml);
        this.href = '/mdr/ct/packages/' + this.id;
        this.description = ODM.Study.GlobalVariables.StudyDescription;
        this.source = ODM._Originator;
        this.effectiveDate = ODM._SourceSystemVersion;
        this.registrationStatus = 'Final';
        this.version = ODM._SourceSystemVersion;
        this.name = `${this.model} CT ${this.version}`;
        const raw = ODM.Study.MetaDataVersion.CodeList;
        this.codelists = Object.fromEntries((Array.isArray(raw) ? raw : [raw]).map(entry => {
            const codeList = new CodeList({ name: entry._Name, coreObject: this.coreObject });
            codeList.parseNciResponse(entry);
            codeList.href = this.href + '/codelists/' + codeList.conceptId;
            return [codeList.conceptId, codeList];
        }));
    }

    /** Datasets, domains or data structures which are loaded, by their IDs */
    getCurrentItemGroups () {
        let result = {};
        if (this.dataStructures) {
            return this.dataStructures;
        }
        Object.values(this.dataClasses || {}).forEach(dataClass => {
            result = { ...result, ...dataClass.getItemGroups() };
        });
        return result;
    }

    /** Only names and labels of the datasets: the product is not loaded for them */
    async getItemGroups () {
        const result = {};
        if (this.fullyLoaded) {
            Object.values(this.getCurrentItemGroups()).forEach(({ name, label }) => {
                result[name] = { name, label };
            });
        } else {
            const raw = await this.coreObject.apiRequest(`${this.href}/${this.datasetType.toLowerCase()}`);
            (raw?._links[this.datasetType] || []).forEach(({ href, title }) => {
                const name = lastSegment(href);
                result[name] = { name, label: title };
            });
        }
        return result;
    }

    /** A dataset, domain or data structure, loaded on its own if needed. null if it does not exist. */
    async getItemGroup (name) {
        const loaded = this.getCurrentItemGroups();
        const present = Object.values(loaded).find(group => group.name.toUpperCase() === name.toUpperCase());
        if (present?.id) {
            return loaded[present.id];
        }
        if (this.fullyLoaded) {
            return;
        }
        const type = this.datasetType.toLowerCase();
        const href = `${this.href}/${type}/${name.toUpperCase()}`;
        const raw = await this.coreObject.apiRequest(href);
        if (Object.keys(raw).length === 0) {
            return null;
        }
        const Type = { datastructures: DataStructure, datasets: Dataset, domains: Domain }[type];
        if (Type === undefined) {
            return;
        }
        const result = new Type({ name: raw.name, href, coreObject: this.coreObject });
        result.parseResponse(raw);
        if (type === 'datastructures') {
            this.dataStructures[result.id] = result;
        } else if (raw._links?.parentClass) {
            // Add the class to have a place for the item group in the product
            const dataClass = new DataClass({ ...raw._links.parentClass, coreObject: this.coreObject });
            dataClass.name = dataClass.id;
            if (this.dataClasses?.hasOwnProperty(dataClass.id)) {
                this.dataClasses[dataClass.id][this.datasetType][result.id] = result;
            } else {
                dataClass[this.datasetType] = { [result.id]: result };
                this.dataClasses[dataClass.id] = dataClass;
            }
        }
        return result;
    }
}

class ProductGroup extends LibraryObject {
    /** @param {any} [parameters] */
    constructor ({ name, products = {}, coreObject } = {}) {
        super();
        this.name = name;
        this.products = products;
        this.coreObject = coreObject;
    }

    /**
     * @param {any[]} raw
     * @param {string} [name]
     */
    parseResponse (raw, name) {
        this.name = name;
        this.products = Object.fromEntries(raw.map(entry => {
            const product = new Product({ ...entry, coreObject: this.coreObject });
            return [product.id, product];
        }));
    }

    getProducts () {
        return this.products || {};
    }

    /** Exact ID, then without "-", "." and spaces, then as a part of an ID */
    getProductIdByAlias (alias) {
        const ids = Object.values(this.getProducts()).map(product => product.id);
        const productId = ids.find(id => alias.toLowerCase() === id.toLowerCase()) ||
            ids.find(id => normalized(alias) === normalized(id)) ||
            ids.find(id => normalized(id).includes(normalized(alias)));
        if (productId) {
            return { productId };
        }
    }

    async getFullProduct (alias) {
        const found = this.getProductIdByAlias(alias);
        if (found === undefined) {
            return;
        }
        const id = found.productId;
        const raw = await this.coreObject.apiRequest(this.products[id].href);
        const product = new Product({ ...this.products[id] });
        product.parseResponse(raw);
        product.fullyLoaded = true;
        this.products[id] = product;
        return product;
    }
}

export class ProductClass extends LibraryObject {
    /** @param {any} [parameters] */
    constructor ({ name, productGroups, coreObject } = {}) {
        super();
        this.name = name;
        this.productGroups = productGroups;
        this.coreObject = coreObject;
    }

    /**
     * @param {any} raw
     * @param {string} [name]
     */
    parseResponse (raw, name) {
        this.name = name;
        this.productGroups = Object.fromEntries(Object.keys(raw._links || {})
            .filter(id => id !== 'self')
            .map(id => {
                const productGroup = new ProductGroup({ coreObject: this.coreObject });
                productGroup.parseResponse(raw._links[id], id);
                return [id, productGroup];
            }));
    }

    getProductGroups () {
        return this.productGroups || {};
    }

    getProductIdByAlias (alias) {
        for (const [productGroupId, productGroup] of Object.entries(this.getProductGroups())) {
            const found = productGroup.getProductIdByAlias(alias);
            if (found !== undefined) {
                return { productGroupId, ...found };
            }
        }
    }
}
