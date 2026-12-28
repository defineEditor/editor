// Writes THIRD-PARTY-NOTICES.txt: the licences of all code of others which is in the application.
//   node scripts/licenses.mjs           writes the file
//   node scripts/licenses.mjs --check   fails if the file is not up to date
// The npm packages are those which the build really contains, the crates those which are linked on any
// of the systems. What is copied into the repository is listed in "included" below.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
const target = join(root, 'THIRD-PARTY-NOTICES.txt');
const read = path => readFileSync(join(root, path), 'utf8');

// The text between two marks of a source file, without the comment signs
const fromSource = (path, start, end) => {
    const text = read(path);
    const from = text.indexOf(start);
    const to = text.indexOf(end, from);
    if (from < 0 || to < 0) throw new Error(`The licence text in ${path} has not been found`);
    return text.slice(from, to + end.length).replace(/^[ \t]*(\/\/|\*)? ?/gm, '');
};

const mit = `Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated
documentation files (the "Software"), to deal in the Software without restriction, including without limitation the
rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit
persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the
Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE
WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR
OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.`;

const webView2 = `Copyright (C) Microsoft Corporation. All rights reserved.

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are
met:

   * Redistributions of source code must retain the above copyright
notice, this list of conditions and the following disclaimer.
   * Redistributions in binary form must reproduce the above
copyright notice, this list of conditions and the following disclaimer
in the documentation and/or other materials provided with the
distribution.
   * The name of Microsoft Corporation, or the names of its contributors
may not be used to endorse or promote products derived from this
software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS
"AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT
LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR
A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT
OWNER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL,
SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT
LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE,
DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY
THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
(INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.`;

const pdfjs = 'app/static/pdfjs';
const pdfVersion = read(`${pdfjs}/VERSION.md`).match(/PDF\.js ([\d.]+)/)[1];
const vendored = read('src-tauri/xslt/vendor/VENDORED.md');
const vendoredVersion = name => vendored.match(new RegExp(`^\\| ${name}[^|]*\\| ([\\d.]+)`, 'm'))[1];

const included = [
    {
        name: 'cla-wrapper',
        license: 'MIT',
        url: 'https://github.com/defineEditor/cla-wrapper',
        use: 'Access to the CDISC Library, ported to app/library',
        texts: [read('app/library/LICENSE')],
    },
    {
        name: 'Define-XML 2.0 stylesheet',
        license: 'MIT',
        url: 'https://github.com/lexjansen/define-xml-2.0-stylesheets',
        use: 'define2-0.xsl, shown in the preview and saved with Define-XML files; also a changed, faster version of it',
        texts: [fromSource('app/static/stylesheets/define2-0.xsl', 'The MIT License (MIT)', 'SOFTWARE.')],
    },
    {
        name: 'Prism',
        license: 'MIT',
        url: 'https://prismjs.com',
        use: 'Language definitions and the style of highlighted code, ported to app/utils/highlight.js and app/css/code.css',
        texts: [`Copyright (c) 2012 Lea Verou\n\n${mit}`],
    },
    {
        name: 'Node.js',
        license: 'MIT',
        url: 'https://nodejs.org',
        use: 'lib/path.js, in app/platform/nodePath.js',
        texts: [fromSource('app/platform/nodePath.js', 'Copyright Joyent', 'USE OR OTHER DEALINGS IN THE SOFTWARE.')],
    },
    {
        name: 'Bootstrap 4 (Reboot), with parts of Normalize.css',
        license: 'MIT',
        url: 'https://getbootstrap.com',
        use: 'Base rules of the elements in app/css/app.global.css',
        texts: [`Copyright 2011-2018 The Bootstrap Authors
Copyright 2011-2018 Twitter, Inc.
Copyright Nicolas Gallagher and Jonathan Neal (Normalize.css)

${mit}`],
    },
    {
        name: `PDF.js ${pdfVersion}`,
        license: 'Apache-2.0',
        url: 'https://github.com/mozilla/pdf.js',
        use: 'Viewer of annotated CRFs and other PDF documents',
        texts: [read(`${pdfjs}/LICENSE`)],
    },
    ...['web/cmaps', 'web/iccs', 'web/standard_fonts', 'web/wasm'].flatMap(folder =>
        readdirSync(join(root, pdfjs, folder)).filter(file => file.startsWith('LICENSE')).sort().map(file => ({
            name: `PDF.js: ${folder}/${file}`,
            use: 'Part of the PDF.js viewer',
            texts: [read(`${pdfjs}/${folder}/${file}`)],
        }))),
    {
        name: `libxml2 ${vendoredVersion('libxml2')}`,
        license: 'MIT',
        url: 'https://gitlab.gnome.org/GNOME/libxml2',
        use: 'XML parser of the preview and the HTML export',
        texts: [read('src-tauri/xslt/vendor/libxml2/Copyright')],
    },
    {
        name: `libxslt and libexslt ${vendoredVersion('libxslt')}, with security fixes`,
        license: 'MIT',
        url: 'https://gitlab.gnome.org/GNOME/libxslt',
        use: 'Applies the stylesheet in the preview and the HTML export',
        texts: [read('src-tauri/xslt/vendor/libxslt/Copyright')],
    },
    {
        name: 'Rust standard library',
        license: 'MIT OR Apache-2.0',
        url: 'https://www.rust-lang.org',
        use: 'Linked into the program',
        texts: [`Copyright (c) The Rust Project Contributors\n\n${mit}`],
    },
    {
        name: 'Microsoft Edge WebView2 SDK (loader)',
        license: 'BSD-3-Clause',
        url: 'https://www.nuget.org/packages/Microsoft.Web.WebView2',
        use: 'Opens the webview on Windows; part of the crate webview2-com-sys',
        texts: [webView2],
    },
];

const isLicenseFile = file => /^(un)?licen[sc]e|^copying|^copyright|^notice/i.test(file) && !/\.(json|js|rs|toml)$/i.test(file);
const isMit = text => /Permission is hereby granted, free of charge/i.test(text);

// With "MIT or something else" the MIT licence is used
const readTexts = (dir, license) => {
    const texts = readdirSync(dir, { withFileTypes: true })
        .filter(entry => entry.isFile() && isLicenseFile(entry.name))
        .map(entry => entry.name).sort()
        .map(file => readFileSync(join(dir, file), 'utf8'));
    const choice = /\bOR\b|\//.test(license) && !/\bAND\b/.test(license) && /\bMIT\b/.test(license);
    const chosen = choice ? texts.find(text => isMit(text) && !/Apache License/i.test(text)) : undefined;
    return chosen ? [chosen] : texts;
};

const getPackages = async () => {
    const dirs = new Set();
    await build({
        configFile: join(root, 'vite.config.mjs'),
        logLevel: 'error',
        build: { write: false, minify: false },
        plugins: [{
            name: 'collect-packages',
            moduleParsed ({ id }) {
                const dir = id.replaceAll('\\', '/').match(/^\0?(.*\/node_modules\/(?:@[^/]+\/)?[^/?]+)/);
                if (dir) dirs.add(dir[1]);
            },
        }],
    });
    return [...dirs].map(dir => {
        const { name, version, license, author } = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
        return {
            name: `${name} ${version}`,
            license,
            authors: [typeof author === 'object' ? author.name : author].filter(Boolean),
            url: `https://www.npmjs.com/package/${name}/v/${version}`,
            texts: readTexts(dir, license),
        };
    });
};

const getCrates = () => {
    const metadata = JSON.parse(execFileSync('cargo', ['metadata', '--locked', '--format-version', '1'], {
        cwd: join(root, 'src-tauri'), encoding: 'utf8', maxBuffer: 2 ** 28, stdio: ['ignore', 'pipe', 'inherit'],
    }));
    const nodes = new Map(metadata.resolve.nodes.map(node => [node.id, node]));
    const linked = new Set();
    const open = [...metadata.workspace_members];
    while (open.length > 0) {
        const id = open.pop();
        if (linked.has(id)) continue;
        linked.add(id);
        // Without the dependencies of builds and tests only
        nodes.get(id).deps.filter(dep => dep.dep_kinds.some(({ kind }) => kind === null)).forEach(dep => open.push(dep.pkg));
    }
    return metadata.packages.filter(({ id, source }) => source && linked.has(id)).map(crate => ({
        name: `${crate.name} ${crate.version}`,
        license: crate.license ?? 'see the text',
        authors: crate.authors.map(author => author.replace(/ *<[^>]*>/, '')),
        url: `https://crates.io/crates/${crate.name}/${crate.version}`,
        texts: readTexts(dirname(crate.manifest_path), crate.license ?? ''),
    }));
};

const clean = text => text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n')
    .replace(/^\n+|\s+$/g, '');

// The copyright notices before the terms of a short licence, and the terms
const split = text => {
    const start = text.search(/^.*(Permission is hereby granted|Permission to use, copy|Redistribution and use in source|This software is provided 'as-is')/m);
    if (start < 0 || start > 1500 || /Apache License|Mozilla Public License/i.test(text)) return { notices: [], terms: text };
    const notices = text.slice(0, start).split('\n').map(line => line.trim())
        .filter(line => line && !/^[-=#]+$/.test(line) && !/^#* *\(?(the )?(MIT|ISC|BSD|zlib)[\w -]*licen[sc]e\b[^a-z]*(\(?MIT\)?)?[^a-z]*$/i.test(line));
    return { notices, terms: text.slice(start) };
};
const keyOf = terms => terms.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

// A package without a licence file gets the terms of its licence from another one, with its authors
const addMissing = packages => {
    const known = ['MIT', 'BSD-3-Clause', 'Apache-2.0', 'BSL-1.0', 'MPL-2.0', 'ISC', 'Zlib'];
    const missing = packages.filter(({ texts }) => texts.length === 0);
    missing.forEach(item => {
        const id = known.find(name => new RegExp(`(^|[^\\w-])${name}($|[^\\w-])`).test(item.license));
        const donor = packages.find(({ license, texts, borrowed }) => license === id && texts.length === 1 && !borrowed);
        const text = id === 'MIT' ? mit : donor && split(clean(donor.texts[0])).terms;
        if (!text) throw new Error(`No licence text for ${item.name} (${item.license})`);
        item.borrowed = true;
        item.texts = [`Copyright (c) ${item.authors.join(', ') || `The authors of ${item.name.split(' ')[0]}`}\n\n${text}`];
        if (!/^(MIT|ISC|Zlib|BSD-3-Clause)$/.test(id)) item.texts = [text];
    });
};

const line = '='.repeat(100);
const heading = text => `${line}\n${text}\n${line}`;
const describe = ({ name, license, url, use }) =>
    [`${name}${license ? ` (${license})` : ''}`, use, url].filter(Boolean).join('\n    ');

const byName = (a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);

// Packages with the same terms are listed together, each with its copyright notices
const formatPackages = packages => {
    const groups = new Map();
    packages.sort(byName).forEach(item => item.texts.forEach(text => {
        const { notices, terms } = split(clean(text));
        const key = keyOf(terms);
        if (!groups.has(key)) groups.set(key, { terms, users: [] });
        groups.get(key).users.push([describe(item), ...notices.map(notice => `    ${notice}`)].join('\n'));
    }));
    return [...groups.values()].sort((a, b) => b.users.length - a.users.length)
        .map(({ terms, users }) => `${users.join('\n')}\n\n${terms}`).join(`\n\n${'-'.repeat(100)}\n\n`);
};

const packages = await getPackages();
const crates = getCrates();
addMissing(packages);
addMissing(crates);

const notices = `${heading('Visual Define-XML Editor: notices for the software of others')}

Visual Define-XML Editor is licensed under version 3 of the GNU Affero General Public License (LICENSE.txt).
It contains the software listed here, which is under the licences of its authors.
This file is written by "pnpm licenses:write": do not edit it.

1. Code and files included in the source of the editor
2. JavaScript packages, icons and fonts (${packages.length})
3. Rust crates (${crates.length}); some of them are used on one of the systems only

The packages for installation contain in addition: the Windows installer the code of NSIS (zlib/libpng licence,
https://nsis.sourceforge.io) and the AppImage libraries of the Linux distribution on which it was built, such as GTK and
WebKitGTK (mostly LGPL; their sources are available from that distribution, Ubuntu for the released files).

${heading('1. Code and files included in the source of the editor')}

${included.map(item => `${describe(item)}\n\n${item.texts.map(clean).join('\n\n')}`).join(`\n\n${'-'.repeat(100)}\n\n`)}

${heading('2. JavaScript packages, icons and fonts')}

${formatPackages(packages)}

${heading('3. Rust crates')}

${formatPackages(crates)}
`;

if (process.argv.includes('--check')) {
    if (!existsSync(target) || readFileSync(target, 'utf8') !== notices) {
        console.error('THIRD-PARTY-NOTICES.txt is not up to date: run "pnpm licenses:write"');
        process.exit(1);
    }
} else {
    writeFileSync(target, notices);
    const borrowed = [...packages, ...crates].filter(item => item.borrowed);
    console.log(`${packages.length} packages, ${crates.length} crates, ${Math.round(notices.length / 1024)} KB`);
    console.log(`Without a licence file: ${borrowed.map(({ name }) => name).join(', ')}`);
}
