// @ts-check
// cla-wrapper uses the Node "request" package. Its requests are made by src-tauri/src/library.rs.
import { libraryRequest } from './native.js';

// The answer of the command: length of the JSON description, the description and the body
export const parseResponse = (buffer, encoding) => {
    const length = new DataView(buffer).getUint32(0, true);
    const decoder = new TextDecoder();
    const { statusCode, headers, bytesRead, bytesWritten } = JSON.parse(
        decoder.decode(new Uint8Array(buffer, 4, length))
    );
    const bytes = new Uint8Array(buffer, 4 + length);
    const body = encoding === null ? Buffer.from(buffer, 4 + length) : decoder.decode(bytes);
    return { statusCode, headers, body, connection: { bytesRead, bytesWritten } };
};

// cla-wrapper swallows errors: the last one is kept here for the message shown to the user. A global,
// as the development server may give the library its own copy of this module.
const failed = message => {
    /** @type {any} */ (globalThis).libraryError = message;
};

function request({ url, headers, encoding }, callback) {
    libraryRequest(url, headers || {})
        .then(buffer => {
            const response = parseResponse(buffer, encoding);
            if (response.statusCode >= 400) {
                failed(`The server answered with status ${response.statusCode}`);
            }
            callback(null, response, response.body);
        })
        .catch(error => {
            failed(error.message);
            callback(error);
        });
}
export default request;
// What require('request') returns to the CommonJS caller
export { request as 'module.exports' };
