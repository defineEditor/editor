// @ts-check
// Node's "timers" as far as xml2js uses it (see vite.config.mjs)
export const setImmediate = callback => setTimeout(callback, 0);
