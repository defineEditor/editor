// @ts-check
// What xport-js imports as Node's "fs" (see vite.config.mjs)
export { createReadStream } from './fs.js';

export function createWriteStream () {
    throw new Error('Writing through xport-js is not supported');
}
