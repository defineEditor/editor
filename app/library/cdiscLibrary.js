// @ts-check
// The CDISC Library
// Ported from cla-wrapper, Copyright (c) 2019 Dmitry Kolosov, Sergei Krivtcov. MIT License: see LICENSE
// in this folder.
import { CoreObject } from './coreObject.js';
import { ProductClass } from './product.js';

export class CdiscLibrary {
    /** @param {ConstructorParameters<typeof CoreObject>[0]} [options] */
    constructor (options = {}) {
        this.coreObject = new CoreObject(options);
        /** @type {{ [name: string]: ProductClass } | undefined} */
        this.productClasses = undefined;
    }

    async checkConnection () {
        const response = await this.coreObject.apiRequest('/mdr/lastupdated', { returnRaw: true, noCache: true });
        /** @type {{ statusCode: number, description?: string }} */
        const result = { statusCode: response.statusCode };
        if (response.statusCode === 200) {
            try {
                if (JSON.parse(response.body).overall !== undefined) {
                    result.description = 'OK';
                } else {
                    result.statusCode = -1;
                    result.description = 'Could not connect';
                }
            } catch (error) {
                result.statusCode = -1;
                result.description = 'Check valid Basa URL is used';
            }
        } else if (response.statusCode === 401) {
            result.description = 'Authentication failed';
        } else if (response.statusCode === 404) {
            result.description = 'Resource not found';
        } else {
            result.description = 'Unknown';
        }
        return result;
    }

    /** The dates of the latest updates, an empty object if they could not be loaded */
    async getLastUpdated () {
        const result = await this.coreObject.apiRequest('/mdr/lastupdated', { noCache: true });
        if (result?._links !== undefined) {
            delete result._links;
        }
        return result === undefined ? {} : result;
    }

    /** @returns {Promise<{ [name: string]: any }>} an empty object if they could not be loaded */
    async getProductClasses () {
        if (this.productClasses !== undefined) {
            return this.productClasses;
        }
        const productClasses = {};
        const raw = await this.coreObject.apiRequest('/mdr/products');
        if (raw.hasOwnProperty('_links')) {
            Object.keys(raw._links).filter(id => id !== 'self').forEach(id => {
                productClasses[id] = new ProductClass({ coreObject: this.coreObject });
                productClasses[id].parseResponse(raw._links[id], id);
            });
            this.productClasses = productClasses;
        }
        return productClasses;
    }

    async getProductIdByAlias (alias) {
        const productClasses = this.productClasses || await this.getProductClasses();
        for (const [productClassId, productClass] of Object.entries(productClasses)) {
            const found = productClass.getProductIdByAlias(alias);
            if (found) {
                return { productClassId, ...found };
            }
        }
    }

    /**
     * @param {string} alias for example sdtmig3-3, sdtm1.7 or adamig11
     * @param {boolean} [loadBasicInfo] only what the list of products tells
     * @returns {Promise<any>} the Product, undefined if there is none
     */
    async getFullProduct (alias, loadBasicInfo) {
        const productClasses = await this.getProductClasses();
        const found = await this.getProductIdByAlias(alias);
        if (found) {
            const productGroup = productClasses[found.productClassId].productGroups[found.productGroupId];
            return loadBasicInfo
                ? productGroup.products[found.productId]
                : productGroup.getFullProduct(found.productId);
        }
    }

    /** All traffic of this instance, for example "1.5 MB" */
    getTrafficStats () {
        const units = [' kB', ' MB', ' GB', ' TB', 'PB', 'EB', 'ZB', 'YB'];
        let traffic = this.coreObject.traffic.incoming + this.coreObject.traffic.outgoing;
        let i = -1;
        do {
            traffic = traffic / 1024;
            i++;
        } while (traffic > 1024);
        return traffic === 0 ? '0 bytes' : Math.max(traffic, 0.1).toFixed(1) + units[i];
    }

    reset () {
        this.productClasses = undefined;
    }
}
