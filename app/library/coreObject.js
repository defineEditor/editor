// @ts-check
// Requests to the CDISC Library and the NCI site, their cache and the traffic count
// Ported from cla-wrapper, Copyright (c) 2019 Dmitry Kolosov, Sergei Krivtcov. MIT License: see LICENSE
// in this folder.
import { libraryRequest } from 'platform/native.js';

/**
 * @typedef {{ url: string, headers: Record<string, string> }} Request
 * @typedef {{ statusCode: number, headers: any, body: any, connection?: { bytesRead: number, bytesWritten: number } }} Response
 * @typedef {{ match: (request: Request) => Promise<any>, put: (request: Request, response: Response) => Promise<any> }} Cache
 */

// The answer of the command (src-tauri/src/library.rs): length of the JSON description, the
// description and the body.
export const parseResponse = buffer => {
    const length = new DataView(buffer).getUint32(0, true);
    const decoder = new TextDecoder();
    const { statusCode, headers, bytesRead, bytesWritten } = JSON.parse(
        decoder.decode(new Uint8Array(buffer, 4, length))
    );
    const body = decoder.decode(new Uint8Array(buffer, 4 + length));
    return { statusCode, headers, body, connection: { bytesRead, bytesWritten } };
};

export class CoreObject {
    // Why the last request failed, for the message shown to the user
    /** @type {string | undefined} */
    lastError;

    /**
     * @param {{ apiKey?: string, baseUrl?: string, cache?: Cache, traffic?: { incoming: number, outgoing: number },
     *     nciSiteUrl?: string }} options
     */
    constructor ({
        apiKey,
        baseUrl = 'https://library.cdisc.org/api',
        cache,
        traffic,
        nciSiteUrl = 'https://evs.nci.nih.gov/ftp1/CDISC',
    }) {
        this.apiKey = apiKey;
        this.cache = cache;
        this.baseUrl = baseUrl;
        this.traffic = traffic !== undefined ? traffic : { incoming: 0, outgoing: 0 };
        this.nciSiteUrl = nciSiteUrl;
    }

    // The URL and headers, in this order, are what the keys of the users' caches are made of
    /** @returns {Request} */
    buildRequest (endpoint) {
        if (endpoint.startsWith('/nciSite/')) {
            const page = endpoint.replace(/\/nciSite(\/.*?)$/, '$1');
            return { url: this.nciSiteUrl + page, headers: { Accept: 'text/html' } };
        }
        /** @type {Record<string, string>} */
        const headers = { Accept: 'application/json' };
        if (this.apiKey !== undefined && this.apiKey !== '') {
            headers['api-key'] = this.apiKey;
        }
        return { url: this.baseUrl + endpoint, headers };
    }

    /**
     * @param {Request} request
     * @returns {Promise<Response>}
     */
    async send ({ url, headers }) {
        let response;
        try {
            response = parseResponse(await libraryRequest(url, headers));
        } catch (error) {
            this.lastError = error.message;
            throw error;
        }
        if (response.statusCode >= 400) {
            this.lastError = `The server answered with status ${response.statusCode}`;
        }
        return response;
    }

    /**
     * Never throws: a failed request gives an empty object, or with returnRaw a status of -1
     *
     * @param {string} endpoint
     * @param {{ returnRaw?: boolean, noCache?: boolean }} [options]
     * @returns {Promise<any>}
     */
    async apiRequest (endpoint, { returnRaw = false, noCache = false } = {}) {
        try {
            const request = this.buildRequest(endpoint);
            const cache = noCache ? undefined : this.cache;
            let response;
            if (cache !== undefined && typeof cache.match === 'function') {
                response = await cache.match(request);
                if (response === undefined) {
                    response = await this.send(request);
                    if (response.statusCode === 200) {
                        await cache.put(request, response);
                    }
                }
            } else {
                response = await this.send(request);
            }
            // Cached responses have no connection
            if (response.connection !== undefined && response.connection !== null) {
                this.traffic.incoming += response.connection.bytesRead;
                this.traffic.outgoing += response.connection.bytesWritten;
            }
            if (returnRaw) {
                return response;
            }
            if (response.statusCode !== 200) {
                throw new Error('Request failed');
            }
            return response.headers['content-type']?.includes('application/json')
                ? JSON.parse(response.body)
                : response.body;
        } catch (error) {
            return returnRaw ? { statusCode: -1, description: 'Request failed' } : {};
        }
    }
}
