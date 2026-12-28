// @ts-check
// What the objects of the library have in common
// Ported from cla-wrapper, Copyright (c) 2019 Dmitry Kolosov, Sergei Krivtcov. MIT License: see LICENSE
// in this folder.

// Assignments in the constructors of the subclasses, not class fields: the order of the properties and
// which of them exist stay as they were
export class LibraryObject {
    /** Loads the object from its (or the given) endpoint */
    async load (href) {
        const response = await this.getRawResponse(href);
        if (response === undefined) {
            return false;
        }
        this.parseResponse(response);
        return true;
    }

    async getRawResponse (href) {
        const self = /** @type {any} */ (this);
        const link = href === undefined ? self.href : href;
        if (self.coreObject !== undefined && link !== undefined) {
            const response = await self.coreObject.apiRequest(link);
            if (typeof response === 'object') {
                return response;
            }
        }
    }

    /** @param {any} response */
    parseResponse (response) {
        throw new Error('Not implemented');
    }
}

export const lastSegment = href => href.replace(/.*\/(.*)$/, '$1');
