// @ts-check
// cla-wrapper uses the Node "request" package; CDISC Library access is not ported yet
import { report } from './report.js';

function request (options, callback) {
    const message = 'CDISC Library access is not available in this version yet';
    report(message);
    callback(new Error(message));
}
export default request;
// What require('request') returns to the CommonJS caller
export { request as 'module.exports' };
