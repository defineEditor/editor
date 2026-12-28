// @ts-check
// Failures are logged and shown in the snackbar; those raised before the app is mounted are kept.
import { createBus } from './bus.js';

const pending = [];

export const bus = createBus((error, channel) => report(`Error while handling "${channel}": ${error.message || error}`, error));

export function report (message, error) {
    console.error(message, error === undefined ? '' : error);
    if (bus.listenerCount('snackbar') > 0) {
        bus.send('snackbar', { type: 'error', message, props: { duration: 8000 } });
    } else {
        pending.push(message);
    }
}

export function flushReports () {
    if (pending.length > 0) {
        bus.send('snackbar', { type: 'error', message: pending.splice(0).join(' '), props: { duration: 30000 } });
    }
}
