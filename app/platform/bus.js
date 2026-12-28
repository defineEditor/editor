// @ts-check
/* global structuredClone */
// In-webview replacement for Electron IPC: same channel names, listener signature (event, ...args),
// asynchronous ordered delivery, and arguments copied with structured clone so no side shares objects.
/** @param {(error: any, channel: string) => void} [onError] */
export function createBus (onError = error => console.error(error)) {
    const channels = new Map();

    const add = (channel, listener, once) => {
        channels.set(channel, [...(channels.get(channel) || []), { listener, once }]);
    };

    const bus = {
        on (channel, listener) {
            add(channel, listener, false);
            return bus;
        },
        once (channel, listener) {
            add(channel, listener, true);
            return bus;
        },
        removeListener (channel, listener) {
            const entries = channels.get(channel) || [];
            const index = entries.map(entry => entry.listener).lastIndexOf(listener);
            if (index !== -1) {
                channels.set(channel, entries.filter((entry, i) => i !== index));
            }
            return bus;
        },
        removeAllListeners (channel) {
            if (channel === undefined) {
                channels.clear();
            } else {
                channels.delete(channel);
            }
            return bus;
        },
        listenerCount (channel) {
            return (channels.get(channel) || []).length;
        },
        send (channel, ...args) {
            // Throws here, at the caller, for values which cannot be cloned (as Electron does)
            const copy = structuredClone(args);
            setTimeout(() => {
                const entries = channels.get(channel) || [];
                channels.set(channel, entries.filter(entry => !entry.once));
                entries.forEach(({ listener }) => {
                    try {
                        listener({ sender: bus }, ...copy);
                    } catch (error) {
                        onError(error, channel);
                    }
                });
            }, 0);
        },
    };

    return bus;
}
