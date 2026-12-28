// Builds a synthetic SAS XPORT v5 file with one dataset
const record = text => text.padEnd(80, ' ');
const header = (kind, tail) => record(`HEADER RECORD*******${kind.padEnd(8)}HEADER RECORD!!!!!!!${tail}`);

// IBM System/360 double: sign, excess-64 exponent of 16, 56 bit fraction
// A missing value is given as its SAS name: '.', '._' or '.A' to '.Z'
const ibmFloat = (value) => {
    const buffer = Buffer.alloc(8);
    if (typeof value === 'string') {
        buffer.write(value.slice(-1), 'latin1');
        return buffer;
    }
    if (value === 0) {
        return buffer;
    }
    let magnitude = Math.abs(value);
    let exponent = 64;
    while (magnitude >= 1) {
        magnitude /= 16;
        exponent++;
    }
    while (magnitude < 1 / 16) {
        magnitude *= 16;
        exponent--;
    }
    buffer[0] = (value < 0 ? 128 : 0) + exponent;
    for (let i = 1; i < 8; i++) {
        magnitude *= 256;
        buffer[i] = Math.floor(magnitude);
        magnitude -= buffer[i];
    }
    return buffer;
};

export function buildXpt ({ name, label, variables, rows }) {
    const namestrs = Buffer.concat(variables.map((variable, index) => {
        const data = Buffer.alloc(140);
        data.writeInt16BE(variable.type === 'num' ? 1 : 2, 0);
        data.writeInt16BE(variable.length, 4);
        data.writeInt16BE(index + 1, 6);
        data.write(variable.name.padEnd(8), 8, 'latin1');
        data.write((variable.label || '').padEnd(40), 16, 'latin1');
        data.write(''.padEnd(8), 56, 'latin1');
        data.write(''.padEnd(8), 72, 'latin1');
        return data;
    }));
    const padded = buffer => Buffer.concat([buffer, Buffer.alloc((80 - buffer.length % 80) % 80, ' ')]);
    const text = value => Buffer.from(value, 'latin1');
    const date = '01JAN26:00:00:00';
    const observations = Buffer.concat(rows.map(row => Buffer.concat(variables.map((variable, index) =>
        variable.type === 'num' ? ibmFloat(row[index]) : text(row[index].padEnd(variable.length))))));
    return new Uint8Array(Buffer.concat([
        text(header('LIBRARY', '000000000000000000000000000000') + record('SAS     SAS     SASLIB') + record(date)),
        text(header('MEMBER', '000000000000000001600000000140') + header('DSCRPTR', '000000000000000000000000000000')),
        text(record(`SAS     ${name.padEnd(8)}SASDATA ${''.padEnd(16)}${''.padEnd(24)}${date}`)),
        text(record(`${date}${''.padEnd(16)}${label.padEnd(40)}`)),
        text(header('NAMESTR', `000000${String(variables.length).padStart(4, '0')}00000000000000000000`)),
        padded(namestrs),
        text(header('OBS', '000000000000000000000000000000')),
        padded(observations),
    ]));
}
