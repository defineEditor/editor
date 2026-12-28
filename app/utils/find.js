// Find in page with the CSS Custom Highlight API: nothing in the document is changed.
// Also put into the preview window's script (src-tauri/src/preview.rs), so: no imports, and only
// "export function" declarations.

// Same length as the text, so that positions stay valid
export function foldText (text, matchCase) {
    let result = text.replace(/\s/g, ' ');
    if (!matchCase) {
        result = result.replace(/[^]/gu, character => {
            const lower = character.toLowerCase();
            return lower.length === character.length ? lower : character;
        });
    }
    return result;
}

// pieces: [{ text, block }] in document order. A match may span pieces of the same block only.
// Runs of white space count as one space. Returns [{ start: [piece, offset], end: [piece, offset] }],
// where the end offset is after the last character.
export function findMatches (pieces, query, matchCase) {
    const needle = foldText(query, matchCase).replace(/ +/g, ' ');
    const result = [];
    if (needle === '') {
        return result;
    }
    let first = 0;
    while (first < pieces.length) {
        let text = '';
        const positions = [];
        let last = first;
        for (; last < pieces.length && pieces[last].block === pieces[first].block; last++) {
            const folded = foldText(pieces[last].text, matchCase);
            for (let offset = 0; offset < folded.length; offset++) {
                if (folded[offset] !== ' ' || !text.endsWith(' ')) {
                    text += folded[offset];
                    positions.push([last, offset]);
                }
            }
        }
        for (let at = text.indexOf(needle); at !== -1; at = text.indexOf(needle, at + needle.length)) {
            const end = positions[at + needle.length - 1];
            result.push({ start: positions[at], end: [end[0], end[1] + 1] });
        }
        first = last;
    }
    return result;
}

// The visible text of an element, without the excluded one (the find bar)
export function textPieces (root, excluded) {
    const skipped = ['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'TEMPLATE', 'SELECT'];
    const blocks = new Map();
    const pieces = [];
    const blockOf = element => {
        if (!blocks.has(element)) {
            const display = window.getComputedStyle(element).display;
            const inline = (display.startsWith('inline') && display !== 'inline-block') || display === 'contents';
            blocks.set(element, inline && element.parentElement ? blockOf(element.parentElement) : element);
        }
        return blocks.get(element);
    };
    const walk = element => {
        if (element === excluded || skipped.includes(element.tagName) || window.getComputedStyle(element).display === 'none') {
            return;
        }
        const visible = window.getComputedStyle(element).visibility === 'visible';
        for (let node = element.firstChild; node !== null; node = node.nextSibling) {
            if (node.nodeType === 1) {
                if (node.tagName === 'BR') {
                    pieces.push({ text: ' ', block: blockOf(element) });
                } else {
                    walk(node);
                }
            } else if (node.nodeType === 3 && visible) {
                pieces.push({ text: node.nodeValue, block: blockOf(element), node });
            }
        }
    };
    walk(root);
    return pieces;
}

export function createFinder (root, excluded) {
    let current = 0;
    let previous;

    const clear = () => {
        previous = undefined;
        window.CSS.highlights.delete('define-find');
        window.CSS.highlights.delete('define-find-current');
    };

    const addStyle = () => {
        if (document.getElementById('define-find-style') === null) {
            const style = document.createElement('style');
            style.id = 'define-find-style';
            style.textContent = '::highlight(define-find) { background-color: var(--mui-palette-app-findBg, #ffe066); color: #000; }' +
                '::highlight(define-find-current) { background-color: var(--mui-palette-app-findCurrentBg, #ff8c1a); color: #000; }';
            document.head.appendChild(style);
        }
    };

    const toRange = (pieces, match) => {
        // A match may start or end in a line break, which has no text node
        const [startPiece, startOffset] = match.start;
        const [endPiece, endOffset] = match.end;
        const range = document.createRange();
        let first = startPiece;
        while (pieces[first].node === undefined && first < endPiece) first++;
        let last = endPiece;
        while (pieces[last].node === undefined && last > first) last--;
        if (pieces[first].node === undefined) {
            return undefined;
        }
        range.setStart(pieces[first].node, first === startPiece ? startOffset : 0);
        range.setEnd(pieces[last].node, last === endPiece ? endOffset : pieces[last].node.length);
        return range;
    };

    // The same search again moves to the next (or previous) match
    const find = (query, { matchCase = false, forward = true } = {}) => {
        const key = JSON.stringify([query, matchCase]);
        const repeated = key === previous;
        clear();
        const pieces = textPieces(root, excluded);
        const ranges = findMatches(pieces, query, matchCase)
            .map(match => toRange(pieces, match))
            .filter(range => range !== undefined);
        if (ranges.length === 0) {
            return { matches: 0, activeMatchOrdinal: 0 };
        }
        previous = key;
        current = repeated ? nextIndex(current, ranges.length, forward) : 0;
        addStyle();
        window.CSS.highlights.set('define-find', new window.Highlight(...ranges));
        const active = new window.Highlight(ranges[current]);
        active.priority = 1;
        window.CSS.highlights.set('define-find-current', active);
        ranges[current].startContainer.parentElement.scrollIntoView({ block: 'center', inline: 'nearest' });
        return { matches: ranges.length, activeMatchOrdinal: current + 1 };
    };

    return { find, clear };
}

export function nextIndex (index, length, forward) {
    return ((Math.min(index, length - 1) + (forward ? 1 : -1)) % length + length) % length;
}
