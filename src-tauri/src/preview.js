// Runs in the preview window before the page's own scripts (find.js precedes it in one closure).
// Links are handed to the application, and Ctrl+F opens a find bar.
const encode = encodeURIComponent;
const go = window.location.assign.bind(window.location);
let bar;

window.addEventListener('click', event => {
    if (!event.isTrusted || !event.target.closest) {
        return;
    }
    const link = event.target.closest('a[href], area[href]');
    const href = link && link.getAttribute('href');
    if (!href || href.startsWith('#')) {
        return;
    }
    // Also keeps the stylesheet's own handler from opening a new window
    event.preventDefault();
    event.stopImmediatePropagation();
    go('/open/__TOKEN__/' + encode(href));
}, true);

const createBar = () => {
    const host = document.createElement('div');
    host.id = 'define-find';
    const root = host.attachShadow({ mode: 'closed' });
    root.innerHTML = '<style>div{position:fixed;right:10px;bottom:10px;z-index:2147483647;display:flex;' +
        'align-items:center;gap:6px;padding:6px 10px;background:#eee;border:2px solid #ccc;border-radius:12px;' +
        'font:14px sans-serif;color:#222}div.none{background:#ff6347;border-color:#ff6347}input[type=text]{width:200px}' +
        'span{min-width:5em;text-align:center;font-family:monospace}label{white-space:nowrap}</style>' +
        '<div><input type="text" placeholder="Search" spellcheck="false"><span></span>' +
        '<label><input type="checkbox"> Match case</label><button title="Previous">&#9650;</button>' +
        '<button title="Next">&#9660;</button><button title="Close">&#10005;</button></div>';
    const box = root.querySelector('div');
    const [input, matchCase] = root.querySelectorAll('input');
    const [previous, next, close] = root.querySelectorAll('button');
    const count = root.querySelector('span');
    const finder = createFinder(document.body, host);
    const search = (forward = true) => {
        const result = finder.find(input.value, { matchCase: matchCase.checked, forward });
        count.textContent = result.matches > 0 ? `${result.activeMatchOrdinal}/${result.matches}` : '';
        box.className = result.matches === 0 && input.value !== '' ? 'none' : '';
    };
    const hide = () => {
        finder.clear();
        host.remove();
        bar = undefined;
    };
    input.addEventListener('input', () => search());
    matchCase.addEventListener('change', () => search());
    previous.addEventListener('click', () => search(false));
    next.addEventListener('click', () => search());
    close.addEventListener('click', hide);
    host.addEventListener('keydown', event => {
        if (event.key === 'Enter') {
            event.preventDefault();
            search(!event.shiftKey);
        } else if (event.key === 'Escape') {
            hide();
        }
    });
    document.documentElement.appendChild(host);
    return input;
};

window.addEventListener('keydown', event => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f') {
        event.preventDefault();
        bar = bar || createBar();
        bar.focus();
        bar.select();
    }
}, true);
