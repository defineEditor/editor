// @ts-check
/***********************************************************************************
 * This file is part of Visual Define-XML Editor. A program which allows to review  *
 * and edit XML files created using the CDISC Define-XML standard.                  *
 * Copyright (C) 2020 Dmitry Kolosov                                                *
 *                                                                                  *
 * Visual Define-XML Editor is free software: you can redistribute it and/or modify *
 * it under the terms of version 3 of the GNU Affero General Public License         *
 *                                                                                  *
 * Visual Define-XML Editor is distributed in the hope that it will be useful,      *
 * but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY   *
 * or FITNESS FOR A PARTICULAR PURPOSE. See the GNU Affero General Public License   *
 * version 3 (http://www.gnu.org/licenses/agpl-3.0.txt) for more details.           *
 ***********************************************************************************/

// Reader of SAS version 5 transport (XPORT) files with one dataset. Not supported: version 8 files
// and files with several datasets. The format does not say which encoding
// the texts have: they are read as UTF-8 if they are valid, or else as Windows-1252.
import { createReadStream } from 'platform/fs.js';

/**
 * @typedef {{ dataset: string, name: string, label: string, length: number, type: 'Num' | 'Char',
 *     format?: string, informat?: string }} XptVariable
 * @typedef {{ name: string, label: string, variables: XptVariable[] }} XptMetadata
 */

// The file consists of records of this length, headers start on their boundaries
const RECORD = 80;
const BLANK = 0x20;

const headerText = (kind, tail = '') => `HEADER RECORD*******${kind.padEnd(8)}HEADER RECORD!!!!!!!${tail}`;
const zeros = count => '0'.repeat(count);
const memberHeader = headerText('MEMBER');

/** @param {Uint8Array} bytes */
const latin1 = (bytes, start = 0, end = bytes.length) => {
    let result = '';
    for (let i = start; i < end; i += 0x2000) {
        result += String.fromCharCode.apply(null, /** @type {any} */ (bytes.subarray(i, Math.min(end, i + 0x2000))));
    }
    return result;
};

const utf8 = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
const windows1252 = new TextDecoder('windows-1252');

/** @param {Uint8Array} bytes */
const decodeText = (bytes, start = 0, end = bytes.length) => {
    let position = start;
    while (position < end && bytes[position] < 0x80) {
        position++;
    }
    if (position === end) {
        return latin1(bytes, start, end);
    }
    const text = bytes.subarray(start, end);
    try {
        return utf8.decode(text);
    } catch {
        // SAS cuts long values at the length in bytes, which can be inside of a character
        const last = text.findLastIndex(byte => byte >= 0xc0);
        const complete = text.subarray(0, last);
        if (text.length - last < 4 && complete.some(byte => byte >= 0x80)) {
            try {
                return utf8.decode(complete);
            } catch {
                // Not UTF-8
            }
        }
        return windows1252.decode(text);
    }
};

/** @param {Uint8Array} bytes */
const startsWith = (bytes, offset, text) => {
    for (let i = 0; i < text.length; i++) {
        if (bytes[offset + i] !== text.charCodeAt(i)) {
            return false;
        }
    }
    return true;
};

/** @param {Uint8Array} bytes */
const isBlank = (bytes, start = 0, end = bytes.length) => {
    for (let i = start; i < end; i++) {
        if (bytes[i] !== BLANK) {
            return false;
        }
    }
    return true;
};

const concat = (first, second) => {
    if (first.length === 0) {
        return second;
    }
    const result = new Uint8Array(first.length + second.length);
    result.set(first);
    result.set(second, first.length);
    return result;
};

/**
 * IBM System/360 floating point number of up to 8 bytes (shorter ones are cut off on the right),
 * rounded to the nearest double. SAS missing values give undefined.
 * @param {Uint8Array} bytes
 */
export const ibmToNumber = (bytes, offset = 0, length = 8) => {
    const first = bytes[offset];
    let high = 0;
    let low = 0;
    for (let i = 1; i < 8; i++) {
        const byte = i < length ? bytes[offset + i] : 0;
        if (i < 4) {
            high = high * 256 + byte;
        } else {
            low = low * 256 + byte;
        }
    }
    // ".", "_" or A-Z followed by zeros only
    if (high === 0 && low === 0 && (first === 0x2e || first === 0x5f || (first >= 0x41 && first <= 0x5a))) {
        return undefined;
    }
    // Both parts are exact, so their sum is rounded only once; scaling by a power of two is exact
    const magnitude = (high * 2 ** 32 + low) * 2 ** (4 * ((first & 0x7f) - 64) - 56);
    return first & 0x80 ? -magnitude : magnitude;
};

// Chunks of the file cut to whole records, only the last one may be shorter
async function * readBlocks (file) {
    let rest = new Uint8Array(0);
    for await (const chunk of createReadStream(file)) {
        const data = concat(rest, chunk);
        const whole = data.length - data.length % RECORD;
        rest = data.slice(whole);
        if (whole > 0) {
            yield data.subarray(0, whole);
        }
    }
    // Files of other programs are not always filled up to a whole record
    if (rest.length > 0) {
        yield rest;
    }
}

const checkOneMember = (block) => {
    for (let offset = 0; offset < block.length; offset += RECORD) {
        if (startsWith(block, offset, memberHeader)) {
            throw new Error('Transport files with more than one dataset are not supported');
        }
    }
    return block;
};

const parseVariable = (bytes) => {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const text = (start, length) => decodeText(bytes, start, start + length).trim();
    const type = view.getInt16(0);
    const length = view.getInt16(4);
    const name = text(8, 8);
    if ((type !== 1 && type !== 2) || length < 1 || (type === 1 && length > 8) || name === '') {
        throw new Error('Corrupt transport file: invalid variable description');
    }
    const format = (nameStart, widthStart) => {
        const formatName = text(nameStart, 8);
        if (formatName === '') {
            return undefined;
        }
        const decimals = view.getInt16(widthStart + 2);
        return `${formatName}${view.getInt16(widthStart)}.${decimals !== 0 ? decimals : ''}`;
    };
    return {
        type: /** @type {'Num' | 'Char'} */ (type === 1 ? 'Num' : 'Char'),
        length,
        number: view.getInt16(6),
        name,
        label: text(16, 40),
        format: format(56, 64),
        informat: format(72, 80),
    };
};

/**
 * Reads the headers; "data" yields the observation records which follow them.
 * The caller has to call "close".
 */
const openXpt = async (file) => {
    const blocks = readBlocks(file);
    const close = () => blocks.return(undefined);
    try {
        let buffer = new Uint8Array(0);
        const need = async (length) => {
            while (buffer.length < length) {
                const { value, done } = await blocks.next();
                if (done) {
                    throw new Error('Not a SAS transport file or the file is truncated: the headers are incomplete');
                }
                buffer = concat(buffer, value);
            }
        };
        const expect = (record, text) => {
            if (!startsWith(buffer, record * RECORD, text)) {
                throw new Error('Not a SAS version 5 transport file or the file is corrupt');
            }
        };

        await need(RECORD);
        if (startsWith(buffer, 0, headerText('LIBV8'))) {
            throw new Error('SAS version 8 transport files are not supported');
        }
        expect(0, headerText('LIBRARY'));
        await need(8 * RECORD);
        expect(3, memberHeader + zeros(17) + '16' + zeros(8));
        const descriptorSize = Number(latin1(buffer, 3 * RECORD + 75, 3 * RECORD + 78));
        if (descriptorSize !== 140 && descriptorSize !== 136) {
            throw new Error('Corrupt transport file: unknown size of the variable descriptions');
        }
        expect(4, headerText('DSCRPTR'));
        expect(5, 'SAS     ');
        if (!startsWith(buffer, 5 * RECORD + 16, 'SASDATA ')) {
            throw new Error('Corrupt transport file: invalid dataset description');
        }
        expect(7, headerText('NAMESTR', zeros(6)));
        const count = latin1(buffer, 7 * RECORD + 54, 7 * RECORD + 58);
        if (!/^\d{4}$/.test(count)) {
            throw new Error('Corrupt transport file: invalid number of variables');
        }
        const obsHeader = 8 * RECORD + Math.ceil(Number(count) * descriptorSize / RECORD) * RECORD;
        await need(obsHeader + RECORD);
        expect(obsHeader / RECORD, headerText('OBS', zeros(30)));

        const name = latin1(buffer, 5 * RECORD + 8, 5 * RECORD + 16).trim();
        const label = decodeText(buffer, 6 * RECORD + 32, 6 * RECORD + 72).trim();
        const variables = Array.from({ length: Number(count) }, (_, index) => {
            const start = 8 * RECORD + index * descriptorSize;
            return parseVariable(buffer.subarray(start, start + descriptorSize));
        }).sort((first, second) => first.number - second.number);
        if (new Set(variables.map(variable => variable.name)).size !== variables.length) {
            throw new Error('Corrupt transport file: duplicate variable names');
        }

        const rest = buffer.subarray(obsHeader + RECORD);
        const data = async function * () {
            yield checkOneMember(rest);
            for await (const block of blocks) {
                yield checkOneMember(block);
            }
        };
        return { name, label, variables, data: data(), close };
    } catch (error) {
        await close();
        throw error;
    }
};

/**
 * Dataset and variable attributes. The whole file is passed through to make sure that there is
 * only one dataset.
 * @returns {Promise<XptMetadata>}
 */
export const readXptMetadata = async (file) => {
    const xpt = await openXpt(file);
    try {
        while (!(await xpt.data.next()).done) {
            // every block is checked for a second dataset
        }
        const variables = xpt.variables.map(({ name, label, length, type, format, informat }) => {
            /** @type {XptVariable} */
            const result = { dataset: xpt.name, name, label, length, type };
            if (format !== undefined) {
                result.format = format;
            }
            if (informat !== undefined) {
                result.informat = informat;
            }
            return result;
        });
        return { name: xpt.name, label: xpt.label, variables };
    } finally {
        await xpt.close();
    }
};

/**
 * Observations as objects: numbers (undefined when missing) and trimmed strings.
 * "keep" limits the variables (names in any case); without it or when empty all are returned.
 * @param {string} file
 * @param {{ keep?: string[] }} [options]
 * @returns {AsyncGenerator<Record<string, number | string | undefined>>}
 */
export async function * readXptRecords (file, { keep = [] } = {}) {
    const xpt = await openXpt(file);
    try {
        const wanted = new Set(keep.map(name => name.toUpperCase()));
        const fields = [];
        let size = 0;
        xpt.variables.forEach(({ name, type, length }) => {
            if (wanted.size === 0 || wanted.has(name.toUpperCase())) {
                fields.push({ name, numeric: type === 'Num', offset: size, length });
            }
            size += length;
        });
        const decode = (data, position) => {
            const observation = {};
            for (const { name, numeric, offset, length } of fields) {
                const start = position + offset;
                if (numeric) {
                    observation[name] = ibmToNumber(data, start, length);
                } else {
                    let end = start + length;
                    while (end > start && data[end - 1] === BLANK) {
                        end--;
                    }
                    observation[name] = decodeText(data, start, end).trim();
                }
            }
            return observation;
        };

        // The last record of the file is filled up with blanks: blank observations are only
        // returned once data follow
        const blankData = new Uint8Array(size).fill(BLANK);
        let blank = 0;
        let rest = new Uint8Array(0);
        for await (const block of xpt.data) {
            const data = concat(rest, block);
            let position = 0;
            for (; size > 0 && position + size <= data.length; position += size) {
                if (isBlank(data, position, position + size)) {
                    blank++;
                    continue;
                }
                for (; blank > 0; blank--) {
                    yield decode(blankData, 0);
                }
                yield decode(data, position);
            }
            rest = data.slice(position);
            if (size === 0) {
                if (!isBlank(rest)) {
                    throw new Error('Corrupt transport file: data without variables');
                }
                rest = new Uint8Array(0);
            }
        }
        // More than the filling: observations which are blank themselves
        const filled = blank * size + rest.length;
        const count = size > 0 ? Math.max(0, Math.ceil((filled - (RECORD - 1)) / size)) : 0;
        if ((!isBlank(rest) && !rest.every(byte => byte === 0)) || count > blank) {
            throw new Error('The transport file is truncated: it ends within an observation');
        }
        for (let i = 0; i < count; i++) {
            yield decode(blankData, 0);
        }
    } finally {
        await xpt.close();
    }
}
