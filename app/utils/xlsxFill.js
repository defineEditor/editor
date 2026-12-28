// @ts-check
// Fills cells of an existing .xlsx workbook. Only the worksheets written to are changed, and in them
// only the cells, rows and the used range: styles, column widths and all other parts stay as they are.
// The XML is edited as text, so no DOM is needed. This expects what spreadsheet programs write:
// no namespace prefixes and an r attribute on every row and cell.
import Jszip from 'jszip';

// Excel's limit of characters in a cell, in UTF-16 code units
export const maxCellLength = 32767;
const truncationMark = ' [truncated]';

// An element with its attributes and, unless self-closing, its content
/** @param {string} name */
const elementPattern = name => new RegExp(`<${name}(?=[\\s/>])((?:[^>"']|"[^"]*"|'[^']*')*?)(?:/>|>([\\s\\S]*?)</${name}>)`, 'g');

/**
 * @param {string} attributes
 * @param {string} name
 * @returns {string | undefined}
 */
const attribute = (attributes, name) => {
    const match = attributes.match(new RegExp(`(?:^|\\s)${name}=(?:"([^"]*)"|'([^']*)')`));
    return match ? match[1] ?? match[2] : undefined;
};

/** @param {string} text */
const unescapeXml = text => text.replace(/&(amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);/g, (match, entity) => {
    if (entity[0] === '#') {
        return String.fromCodePoint(Number(entity[1] === 'x' ? '0' + entity.slice(1) : entity.slice(1)));
    }
    return { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[entity] || match;
});

// Characters which XML 1.0 does not allow are written as _xHHHH_, as Excel does, so an underscore
// which would be read as the start of such a code is written as a code itself. Unpaired surrogates
// become U+FFFD: LibreOffice cuts the text off at their code
/** @param {string} text */
const escapeCellText = text => text
    .replace(/_(?=x[0-9a-fA-F]{4}_)/g, '_x005F_')
    // With the u flag the surrogate range only matches unpaired surrogates
    .replace(/[\uD800-\uDFFF]/gu, '\uFFFD')
    // eslint-disable-next-line no-control-regex
    .replace(/[\0-\x08\x0B\x0C\x0E-\x1F\uFFFE\uFFFF]/g,
        char => `_x${char.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0')}_`)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    // A literal carriage return would be read as a line feed
    .replace(/\r/g, '&#13;');

// Longer text would make Excel report the file as damaged
/** @param {string} text */
const limitLength = text => {
    if (text.length <= maxCellLength) return text;
    let end = maxCellLength - truncationMark.length;
    // Do not cut a surrogate pair in half
    if (/[\uD800-\uDBFF]/.test(text[end - 1])) end -= 1;
    return text.slice(0, end) + truncationMark;
};

/**
 * @param {string} reference e.g. 'A1'
 * @returns {{ row: number, column: number }} both starting at 1
 */
const parseReference = reference => {
    const match = reference.match(/^([A-Z]+)([1-9]\d*)$/);
    if (!match) throw new Error('Invalid cell reference: ' + reference);
    const column = [...match[1]].reduce((result, letter) => result * 26 + letter.charCodeAt(0) - 64, 0);
    return { row: Number(match[2]), column };
};

/** @param {number} column */
const columnName = column => {
    let name = '';
    for (let rest = column; rest > 0; rest = Math.floor((rest - 1) / 26)) {
        name = String.fromCharCode(65 + (rest - 1) % 26) + name;
    }
    return name;
};

/**
 * @param {string} reference
 * @param {string | undefined} style
 * @param {unknown} value numbers and booleans keep their type, undefined and null give an empty cell
 */
const cellXml = (reference, style, value) => {
    const start = `<c r="${reference}"` + (style === undefined ? '' : ` s="${style}"`);
    if (value === undefined || value === null) return start + '/>';
    if (typeof value === 'number' && Number.isFinite(value)) return `${start}><v>${value}</v></c>`;
    if (typeof value === 'boolean') return `${start} t="b"><v>${value ? 1 : 0}</v></c>`;
    const text = escapeCellText(limitLength(String(value)));
    return `${start} t="inlineStr"><is><t xml:space="preserve">${text}</t></is></c>`;
};

/**
 * @param {string} xml worksheet
 * @param {string} start top left cell of the block
 * @param {unknown[][]} values rows, which may differ in length
 */
const fillSheet = (xml, start, values) => {
    const origin = parseReference(start);
    const width = values.reduce((result, row) => Math.max(result, row.length), 0);
    if (width === 0) return xml;

    // Styles of new cells come from their row or else their column
    const columnStyles = [...xml.matchAll(elementPattern('col'))].map(([, attributes]) => ({
        min: Number(attribute(attributes, 'min')),
        max: Number(attribute(attributes, 'max')),
        style: attribute(attributes, 'style'),
    })).filter(column => column.style !== undefined && column.style !== '0');

    const sheetData = elementPattern('sheetData').exec(xml);
    if (!sheetData) throw new Error('The worksheet has no sheetData');

    /** @type {Map<number, { attributes: string, content: string, xml?: string }>} */
    const rows = new Map();
    for (const [rowXml, attributes, content = ''] of (sheetData[2] || '').matchAll(elementPattern('row'))) {
        rows.set(Number(attribute(attributes, 'r')), { attributes, content, xml: rowXml });
    }

    values.forEach((rowValues, rowIndex) => {
        if (rowValues.length === 0) return;
        const rowNumber = origin.row + rowIndex;
        const row = rows.get(rowNumber) || { attributes: ` r="${rowNumber}"`, content: '' };
        const rowStyle = ['1', 'true'].includes(attribute(row.attributes, 'customFormat') || '')
            ? attribute(row.attributes, 's')
            : undefined;

        /** @type {Map<number, { xml: string, style?: string }>} */
        const cells = new Map();
        for (const [cell, attributes] of row.content.matchAll(elementPattern('c'))) {
            const { column } = parseReference(attribute(attributes, 'r') || '');
            cells.set(column, { xml: cell, style: attribute(attributes, 's') });
        }
        rowValues.forEach((value, columnIndex) => {
            const column = origin.column + columnIndex;
            const cell = cells.get(column);
            const style = cell
                ? cell.style
                : rowStyle ?? columnStyles.find(({ min, max }) => min <= column && column <= max)?.style;
            if (!cell && style === undefined && (value === undefined || value === null)) return;
            cells.set(column, { xml: cellXml(columnName(column) + rowNumber, style, value) });
        });

        const content = [...cells.keys()].sort((a, b) => a - b).map(column => cells.get(column)?.xml).join('');
        // spans is an optional hint about the used columns, which may no longer be true
        const attributes = row.attributes.replace(/\sspans=("[^"]*"|'[^']*')/, '');
        rows.set(rowNumber, { attributes, content, xml: `<row${attributes}>${content}</row>` });
    });

    const data = '<sheetData>' + [...rows.keys()].sort((a, b) => a - b).map(number => rows.get(number)?.xml).join('') + '</sheetData>';
    const result = xml.slice(0, sheetData.index) + data + xml.slice(sheetData.index + sheetData[0].length);

    // Extend the used range
    return result.replace(/(<dimension\s+ref=")([A-Z0-9:]+)(")/, (match, before, range, after) => {
        const [first, last = first] = range.split(':').map(parseReference);
        const top = Math.min(first.row, origin.row);
        const left = Math.min(first.column, origin.column);
        const bottom = Math.max(last.row, origin.row + values.length - 1);
        const right = Math.max(last.column, origin.column + width - 1);
        return `${before}${columnName(left)}${top}:${columnName(right)}${bottom}${after}`;
    });
};

/** @param {Uint8Array | ArrayBuffer} template an .xlsx file */
export async function openWorkbook (template) {
    const zip = await Jszip.loadAsync(template);

    /** @param {string} name */
    const read = name => {
        const file = zip.file(name);
        if (!file) throw new Error('The workbook has no ' + name);
        return file.async('string');
    };

    const targets = new Map([...(await read('xl/_rels/workbook.xml.rels')).matchAll(elementPattern('Relationship'))]
        .map(([, attributes]) => [attribute(attributes, 'Id'), attribute(attributes, 'Target') || '']));
    const paths = new Map([...(await read('xl/workbook.xml')).matchAll(elementPattern('sheet'))].map(([, attributes]) => {
        const target = targets.get(attribute(attributes, 'r:id')) || '';
        return [unescapeXml(attribute(attributes, 'name') || ''), target.startsWith('/') ? target.slice(1) : 'xl/' + target];
    }));

    return {
        /**
         * Writes a block of values with its top left corner at the given cell
         * @param {string} sheetName
         * @param {string} start e.g. 'A2'
         * @param {unknown[][]} values
         */
        async setValues (sheetName, start, values) {
            const path = paths.get(sheetName);
            if (!path) throw new Error('The workbook has no sheet ' + sheetName);
            const xml = await read(path);
            zip.file(path, fillSheet(xml, start, values), { date: zip.file(path)?.date, createFolders: false });
        },
        toUint8Array: () => zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' }),
    };
}
