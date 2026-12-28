// SAS version 5 transport files; all data here is synthetic
import { describe, expect, it } from 'vitest';
import { setFsBackend } from 'platform/fs.js';
import { ibmToNumber, readXptMetadata, readXptRecords } from 'utils/xpt.js';
import { createMemoryFs } from './helpers/memoryFs.js';

const record = text => text.padEnd(80, ' ');
const header = (kind, tail = '0'.repeat(30)) => record(`HEADER RECORD*******${kind.padEnd(8)}HEADER RECORD!!!!!!!${tail}`);
const latin1 = text => Uint8Array.from(text, char => char.charCodeAt(0));
const join = parts => {
    const result = new Uint8Array(parts.reduce((total, part) => total + part.length, 0));
    parts.reduce((offset, part) => {
        result.set(part, offset);
        return offset + part.length;
    }, 0);
    return result;
};
const padded = data => join([data, latin1(' '.repeat((80 - data.length % 80) % 80))]);

const namestr = (variable, index, size) => {
    const data = new Uint8Array(size);
    const view = new DataView(data.buffer);
    const text = (offset, length, value = '') => data.set(latin1(value.padEnd(length)), offset);
    view.setInt16(0, variable.num ? 1 : 2);
    view.setInt16(4, variable.length);
    view.setInt16(6, variable.number || index + 1);
    text(8, 8, variable.name);
    text(16, 40, variable.label);
    text(56, 8, variable.format);
    view.setInt16(64, variable.formatWidth || 0);
    view.setInt16(66, variable.formatDecimals || 0);
    text(72, 8, variable.informat);
    view.setInt16(80, variable.informatWidth || 0);
    return data;
};

// Observations are strings (character values) and arrays of bytes (numbers)
const buildXpt = ({ variables, rows = [], size = 140 }) => join([
    latin1(header('LIBRARY') + record('SAS     SAS     SASLIB') + record('')),
    latin1(header('MEMBER', `${'0'.repeat(17)}16${'0'.repeat(8)}${size}`) + header('DSCRPTR')),
    latin1(record('SAS     DM      SASDATA ') + record(`${''.padEnd(32)}Demographics`)),
    latin1(header('NAMESTR', `000000${String(variables.length).padStart(4, '0')}${'0'.repeat(20)}`)),
    padded(join(variables.map((variable, index) => namestr(variable, index, size)))),
    latin1(header('OBS')),
    padded(join(rows.flatMap(row => row.map((value, index) => (
        typeof value === 'string' ? latin1(value.padEnd(variables[index].length)) : Uint8Array.from(value)
    ))))),
]);

const one = [0x41, 0x10, 0, 0, 0, 0, 0, 0];
const minusHundredAndHalf = [0xc2, 0x64, 0x80, 0, 0, 0, 0, 0];
const missing = code => [code.charCodeAt(0), 0, 0, 0, 0, 0, 0, 0];
const sex = { name: 'SEX', label: 'Sex', length: 8 };
const age = { name: 'AGE', label: 'Age', length: 8, num: true };

// A backend whose reads return at most "step" bytes
const withFile = (data, step = Infinity) => {
    const memory = createMemoryFs();
    memory.files.set('/dm.xpt', data);
    setFsBackend({
        ...memory.backend,
        open: async (...args) => {
            const handle = await memory.backend.open(...args);
            return { ...handle, read: buffer => handle.read(buffer.subarray(0, step)) };
        },
    });
    return memory;
};
const closed = memory => memory.operations.filter(([name]) => name === 'close').length;
const readAll = async (options) => {
    const result = [];
    for await (const observation of readXptRecords('/dm.xpt', options)) {
        result.push(observation);
    }
    return result;
};

describe('XPT metadata', () => {
    it.each([136, 140])('reads variables in the order of their numbers (descriptions of %i bytes)', async (size) => {
        withFile(buildXpt({
            size,
            variables: [
                { ...age, number: 2, format: 'BEST', formatWidth: 8, formatDecimals: 2 },
                { ...sex, number: 1, format: '$CHAR', formatWidth: 8, informat: 'F', informatWidth: 3 },
            ],
        }));
        expect(await readXptMetadata('/dm.xpt')).toEqual({
            name: 'DM',
            label: 'Demographics',
            variables: [
                { dataset: 'DM', name: 'SEX', label: 'Sex', length: 8, type: 'Char', format: '$CHAR8.', informat: 'F3.' },
                { dataset: 'DM', name: 'AGE', label: 'Age', length: 8, type: 'Num', format: 'BEST8.2' },
            ],
        });
    });

    it('closes the file', async () => {
        const memory = withFile(buildXpt({ variables: [sex] }));
        await readXptMetadata('/dm.xpt');
        expect(closed(memory)).toBe(1);
    });
});

describe('XPT records', () => {
    const rows = [['F', one], [' M ', minusHundredAndHalf], ['', missing('.')], ['\xc9', missing('_')], ['x', missing('Z')]];
    const expected = [
        { SEX: 'F', AGE: 1 },
        { SEX: 'M', AGE: -100.5 },
        { SEX: '', AGE: undefined },
        { SEX: '\xc9', AGE: undefined },
        { SEX: 'x', AGE: undefined },
    ];

    it.each([Infinity, 7, 80, 101])('reads observations (reads of %s bytes)', async (step) => {
        const memory = withFile(buildXpt({ variables: [sex, age], rows }), step);
        expect(await readAll()).toEqual(expected);
        expect(closed(memory)).toBe(1);
    });

    it('reads texts in UTF-8 and in Windows-1252', async () => {
        const bytes = text => String.fromCharCode(...new TextEncoder().encode(text));
        const texts = [
            [bytes('5 µg €'), '5 µg €'],
            // The last character is cut
            [bytes('µg1234€').slice(0, 9), 'µg1234'],
            ['5 \xb5g \x80', '5 µg €'],
            ['caf\xe9', 'café'],
            ['\xb5\xc5', 'µÅ'],
        ];
        withFile(buildXpt({ variables: [{ ...sex, length: 10 }], rows: texts.map(([raw]) => [raw]) }));
        expect((await readAll()).map(({ SEX }) => SEX)).toEqual(texts.map(([, text]) => text));
    });

    it('returns the variables to keep, named in any case', async () => {
        withFile(buildXpt({ variables: [sex, age], rows: rows.slice(0, 2) }));
        expect(await readAll({ keep: ['age'] })).toEqual([{ AGE: 1 }, { AGE: -100.5 }]);
        expect(await readAll({ keep: [] })).toEqual(expected.slice(0, 2));
    });

    it('closes the file when the reading is stopped', async () => {
        const memory = withFile(buildXpt({ variables: [sex, age], rows }));
        for await (const observation of readXptRecords('/dm.xpt')) {
            expect(observation).toEqual(expected[0]);
            break;
        }
        expect(closed(memory)).toBe(1);
    });

    it.each([1, 3, 8, 30, 80, 200])('tells blank observations from the filling of the last record (%i bytes)', async (length) => {
        const variables = [{ name: 'A', length }];
        const read = async (values) => {
            withFile(buildXpt({ variables, rows: values.map(value => [value]) }));
            return (await readAll()).map(observation => observation.A);
        };
        // Blank observations followed by data are all kept
        expect(await read(['', '', 'x'])).toEqual(['', '', 'x']);
        // At the end of the file only those which are more than the filling of a record
        const trailing = await read(['x', ...Array(200).fill('')]);
        const bytes = 201 * length + (80 - (201 * length) % 80) % 80 - length;
        expect(trailing.length - 1).toBe(Math.max(0, Math.ceil((bytes - 79) / length)));
        expect((await read(['x'])).length).toBe(1);
    });

    it('reads a dataset without observations', async () => {
        withFile(buildXpt({ variables: [sex, age] }));
        expect(await readAll()).toEqual([]);
    });
});

describe('XPT files which are not read', () => {
    const file = buildXpt({ variables: [sex, age], rows: Array(20).fill(['F', one]) });
    const changed = (offset, text) => {
        const data = file.slice();
        data.set(latin1(text), offset);
        return data;
    };
    it.each([
        ['an empty file', new Uint8Array(0)],
        ['a text file', latin1('dataset,label\n'.repeat(100))],
        ['a file cut within the headers', file.subarray(0, 640)],
        ['a version 8 file', changed(20, 'LIBV8   ')],
        ['a broken member header', changed(240, 'X')],
        ['an unknown description size', changed(240 + 75, '999')],
        ['a broken number of variables', changed(560 + 54, 'abcd')],
        ['too large a number of variables', changed(560 + 54, '9999')],
        ['a broken variable description', changed(640, '\x00\x07')],
        ['a second dataset', join([file, file.subarray(240)])],
    ])('rejects %s', async (name, data) => {
        const memory = withFile(data);
        await expect(readXptMetadata('/dm.xpt')).rejects.toThrow();
        await expect(readAll()).rejects.toThrow();
        expect(closed(memory)).toBe(2);
    });

    it.each([
        ['without the filling', data => data],
        ['filled up with zeros', data => join([data, new Uint8Array(20)])],
    ])('reads files of other programs %s', async (name, change) => {
        const one = buildXpt({ variables: [{ name: 'A', length: 60 }], rows: [['x']] });
        withFile(change(one.subarray(0, one.length - 20)));
        expect(await readAll()).toEqual([{ A: 'x' }]);
    });

    it('rejects a file cut within an observation', async () => {
        const one = buildXpt({ variables: [{ name: 'A', length: 60 }], rows: [['x'], ['y']] });
        withFile(one.subarray(0, one.length - 160 + 65));
        await expect(readAll()).rejects.toThrow('truncated');
    });

    it('rejects an observation cut at the end of a record', async () => {
        const two = buildXpt({ variables: [{ name: 'A', length: 60 }], rows: [['x'], ['y']] });
        // The second observation continues in the last record
        withFile(two.subarray(0, two.length - 80));
        await expect(readAll()).rejects.toThrow('truncated');
    });
});

// The exact value of the number rounded half to even, computed with integers
const reference = (bytes) => {
    let fraction = 0n;
    for (let i = 1; i < 8; i++) {
        fraction = (fraction << 8n) | BigInt(i < bytes.length ? bytes[i] : 0);
    }
    let scale = 4 * ((bytes[0] & 0x7f) - 64) - 56;
    const excess = BigInt(Math.max(0, fraction.toString(2).length - 53));
    if (excess > 0n) {
        const rest = fraction & ((1n << excess) - 1n);
        const half = 1n << (excess - 1n);
        fraction >>= excess;
        if (rest > half || (rest === half && (fraction & 1n))) {
            fraction += 1n;
        }
        scale += Number(excess);
    }
    const magnitude = Number(fraction) * 2 ** scale;
    return bytes[0] & 0x80 ? -magnitude : magnitude;
};

describe('IBM floating point numbers', () => {
    it('are converted to the nearest double', () => {
        let seed = 1;
        const random = () => {
            seed = (seed * 48271) % 2147483647;
            return (seed >> 8) & 0xff;
        };
        for (let n = 0; n < 20000; n++) {
            // Shorter than 8 bytes as well; the last byte is never zero, so no missing values
            const bytes = Array.from({ length: 2 + n % 7 }, random);
            bytes[bytes.length - 1] |= 1;
            expect(ibmToNumber(Uint8Array.from(bytes), 0, bytes.length)).toBe(reference(bytes));
        }
    });

    it('include zero, the missing values and short numbers', () => {
        expect(ibmToNumber(new Uint8Array(8))).toBe(0);
        for (const code of ['.', '_', 'A', 'Z']) {
            expect(ibmToNumber(Uint8Array.from(missing(code)))).toBeUndefined();
        }
        // 1 and .A start with the same byte
        expect(ibmToNumber(Uint8Array.from(one))).toBe(1);
        expect(ibmToNumber(Uint8Array.from([9, 0x41, 0x10, 9]), 1, 2)).toBe(1);
    });
});
