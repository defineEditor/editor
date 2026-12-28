// @ts-check
// Node's "events" as far as xml2js uses it (see vite.config.mjs)
// xml2js does not call the constructor, so there is none
class EventEmitter {
    /** @type {Map<string, Function[]> | undefined} */
    listenersByName;

    on (name, listener) {
        this.listenersByName ??= new Map();
        this.listenersByName.set(name, [...(this.listenersByName.get(name) || []), listener]);
        return this;
    }

    emit (name, ...args) {
        const listeners = this.listenersByName?.get(name) || [];
        if (listeners.length === 0 && name === 'error') {
            throw args[0];
        }
        listeners.forEach(listener => listener.apply(this, args));
        return listeners.length > 0;
    }

    removeAllListeners () {
        this.listenersByName = undefined;
        return this;
    }
}
// What require('events') returns to the CommonJS caller
export { EventEmitter as 'module.exports' };
