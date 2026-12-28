// @ts-check
/* global self */
import { convertCtXml } from './ctContent.js';

self.onmessage = async ({ data: { xml, info } }) => {
    try {
        const result = await convertCtXml(xml, info);
        /** @type {any} */ (self).postMessage({ result }, [result.content.buffer]);
    } catch (error) {
        self.postMessage({ error: String(error) });
    }
};
