/***********************************************************************************
 * This file is part of Visual Define-XML Editor. A program which allows to review  *
 * and edit XML files created using the CDISC Define-XML standard.                  *
 * Copyright (C) 2026 Visual Define-XML Editor contributors                         *
 *                                                                                  *
 * Visual Define-XML Editor is free software: you can redistribute it and/or modify *
 * it under the terms of version 3 of the GNU Affero General Public License         *
 *                                                                                  *
 * Visual Define-XML Editor is distributed in the hope that it will be useful,      *
 * but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY   *
 * or FITNESS FOR A PARTICULAR PURPOSE. See the GNU Affero General Public License   *
 * version 3 (http://www.gnu.org/licenses/agpl-3.0.txt) for more details.           *
 ***********************************************************************************/

// @ts-check
/*! @license
 * The tokenizer and the SAS, R and Python grammars are taken from Prism 1.30.0 (https://github.com/PrismJS/prism),
 * reduced to what these three languages need. Their licence:
 *
 * Copyright (c) 2012 Lea Verou
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in
 * all copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
 * THE SOFTWARE.
 */

/**
 * @typedef {{ type: string, content: Stream | string, alias?: string | string[], length: number }} Token
 * @typedef {Array<string | Token>} Stream
 * @typedef {{ pattern: RegExp, lookbehind?: boolean, greedy?: boolean, alias?: string | string[], inside?: any }} Pattern
 * @typedef {{ value: any, prev: any, next: any }} Node
 * @typedef {{ head: Node, tail: Node, length: number }} List
 */

/* eslint-disable no-useless-escape -- the patterns are kept as Prism has them */
const stringPattern = /(?:"(?:""|[^"])*"(?!")|'(?:''|[^'])*'(?!'))/.source;

const number = /\b(?:\d[\da-f]*x|\d+(?:\.\d+)?(?:e[+-]?\d+)?)\b/i;
const numericConstant = {
    pattern: RegExp(stringPattern + '[bx]'),
    alias: 'number'
};

const macroVariable = {
    pattern: /&[a-z_]\w*/i
};

const macroKeyword = {
    pattern: /((?:^|\s|=|\())%(?:ABORT|BY|CMS|COPY|DISPLAY|DO|ELSE|END|EVAL|GLOBAL|GO|GOTO|IF|INC|INCLUDE|INDEX|INPUT|KTRIM|LENGTH|LET|LIST|LOCAL|PUT|QKTRIM|QSCAN|QSUBSTR|QSYSFUNC|QUPCASE|RETURN|RUN|SCAN|SUBSTR|SUPERQ|SYMDEL|SYMEXIST|SYMGLOBL|SYMLOCAL|SYSCALL|SYSEVALF|SYSEXEC|SYSFUNC|SYSGET|SYSRPUT|THEN|TO|TSO|UNQUOTE|UNTIL|UPCASE|WHILE|WINDOW)\b/i,
    lookbehind: true,
    alias: 'keyword'
};

const step = {
    pattern: /(^|\s)(?:proc\s+\w+|data(?!=)|quit|run)\b/i,
    alias: 'keyword',
    lookbehind: true
};

const comment = [
    /\/\*[\s\S]*?\*\//,
    {
        pattern: /(^[ \t]*|;\s*)\*[^;]*;/m,
        lookbehind: true
    }
];

const string = {
    pattern: RegExp(stringPattern),
    greedy: true
};

const punctuation = /[$%@.(){}\[\];,\\]/;

const func = {
    pattern: /%?\b\w+(?=\()/,
    alias: 'keyword'
};

const args = {
    'function': func,
    'arg-value': {
        pattern: /(=\s*)[A-Z\.]+/i,
        lookbehind: true
    },
    'operator': /=/,
    'macro-variable': macroVariable,
    'arg': {
        pattern: /[A-Z]+/i,
        alias: 'keyword'
    },
    'number': number,
    'numeric-constant': numericConstant,
    'punctuation': punctuation,
    'string': string
};

const format = {
    pattern: /\b(?:format|put)\b=?[\w'$.]+/i,
    inside: {
        'keyword': /^(?:format|put)(?==)/i,
        'equals': /=/,
        'format': {
            pattern: /(?:\w|\$\d)+\.\d?/,
            alias: 'number'
        }
    }
};

const altformat = {
    pattern: /\b(?:format|put)\s+[\w']+(?:\s+[$.\w]+)+(?=;)/i,
    inside: {
        'keyword': /^(?:format|put)/i,
        'format': {
            pattern: /[\w$]+\.\d?/,
            alias: 'number'
        }
    }
};

const globalStatements = {
    pattern: /((?:^|\s)=?)(?:catname|checkpoint execute_always|dm|endsas|filename|footnote|%include|libname|%list|lock|missing|options|page|resetline|%run|sasfile|skip|sysecho|title\d?)\b/i,
    lookbehind: true,
    alias: 'keyword'
};

const submitStatement = {
    pattern: /(^|\s)(?:submit(?:\s+(?:load|norun|parseonly))?|endsubmit)\b/i,
    lookbehind: true,
    alias: 'keyword'
};

const actionSets = /aStore|accessControl|aggregation|audio|autotune|bayesianNetClassifier|bioMedImage|boolRule|builtins|cardinality|cdm|clustering|conditionalRandomFields|configuration|copula|countreg|dataDiscovery|dataPreprocess|dataSciencePilot|dataStep|decisionTree|deduplication|deepLearn|deepNeural|deepRnn|ds2|ecm|entityRes|espCluster|explainModel|factmac|fastKnn|fcmpact|fedSql|freqTab|gVarCluster|gam|gleam|graphSemiSupLearn|hiddenMarkovModel|hyperGroup|ica|image|iml|kernalPca|langModel|ldaTopic|loadStreams|mbc|mixed|mlTools|modelPublishing|network|neuralNet|nmf|nonParametricBayes|nonlinear|optNetwork|optimization|panel|pca|percentile|phreg|pls|qkb|qlim|quantreg|recommend|regression|reinforcementLearn|robustPca|ruleMining|sampling|sandwich|sccasl|search(?:Analytics)?|sentimentAnalysis|sequence|session(?:Prop)?|severity|simSystem|simple|smartData|sparkEmbeddedProcess|sparseML|spatialreg|spc|stabilityMonitoring|svDataDescription|svm|table|text(?:Filters|Frequency|Mining|Parse|Rule(?:Develop|Score)|Topic|Util)|timeData|transpose|tsInfo|tsReconcile|uniTimeSeries|varReduce/.source;

const casActions = {
    pattern: RegExp(/(^|\s)(?:action\s+)?(?:<act>)\.[a-z]+\b[^;]+/.source.replace(/<act>/g, function () { return actionSets; }), 'i'),
    lookbehind: true,
    inside: {
        'keyword': RegExp(/(?:<act>)\.[a-z]+\b/.source.replace(/<act>/g, function () { return actionSets; }), 'i'),
        'action': {
            pattern: /(?:action)/i,
            alias: 'keyword'
        },
        'comment': comment,
        'function': func,
        'arg-value': args['arg-value'],
        'operator': args.operator,
        'argument': args.arg,
        'number': number,
        'numeric-constant': numericConstant,
        'punctuation': punctuation,
        'string': string
    }
};

const keywords = {
    pattern: /((?:^|\s)=?)(?:after|analysis|and|array|barchart|barwidth|begingraph|by|call|cas|cbarline|cfill|class(?:lev)?|close|column|computed?|contains|continue|data(?==)|define|delete|describe|document|do\s+over|do|dol|drop|dul|else|end(?:comp|source)?|entryTitle|eval(?:uate)?|exec(?:ute)?|exit|file(?:name)?|fill(?:attrs)?|flist|fnc|function(?:list)?|global|goto|group(?:by)?|headline|headskip|histogram|if|infile|keep|keylabel|keyword|label|layout|leave|legendlabel|length|libname|loadactionset|merge|midpoints|_?null_|name|noobs|nowd|ods|options|or|otherwise|out(?:put)?|over(?:lay)?|plot|print|put|raise|ranexp|rannor|rbreak|retain|return|select|session|sessref|set|source|statgraph|sum|summarize|table|temp|terminate|then\s+do|then|title\d?|to|var|when|where|xaxisopts|y2axisopts|yaxisopts)\b/i,
    lookbehind: true,
};

const sas = {
    'datalines': {
        pattern: /^([ \t]*)(?:cards|(?:data)?lines);[\s\S]+?^[ \t]*;/im,
        lookbehind: true,
        alias: 'string',
        inside: {
            'keyword': {
                pattern: /^(?:cards|(?:data)?lines)/i
            },
            'punctuation': /;/
        }
    },

    'proc-sql': {
        pattern: /(^proc\s+(?:fed)?sql(?:\s+[\w|=]+)?;)[\s\S]+?(?=^(?:proc\s+\w+|data|quit|run);|(?![\s\S]))/im,
        lookbehind: true,
        inside: {
            'sql': {
                pattern: RegExp(/^[ \t]*(?:select|alter\s+table|(?:create|describe|drop)\s+(?:index|table(?:\s+constraints)?|view)|create\s+unique\s+index|insert\s+into|update)(?:<str>|[^;"'])+;/.source.replace(/<str>/g, function () { return stringPattern; }), 'im'),
                alias: 'language-sql',
            },
            'global-statements': globalStatements,
            'sql-statements': {
                pattern: /(^|\s)(?:disconnect\s+from|begin|commit|exec(?:ute)?|reset|rollback|validate)\b/i,
                lookbehind: true,
                alias: 'keyword'
            },
            'number': number,
            'numeric-constant': numericConstant,
            'punctuation': punctuation,
            'string': string
        }
    },

    'proc-groovy': {
        pattern: /(^proc\s+groovy(?:\s+[\w|=]+)?;)[\s\S]+?(?=^(?:proc\s+\w+|data|quit|run);|(?![\s\S]))/im,
        lookbehind: true,
        inside: {
            'comment': comment,
            'groovy': {
                pattern: RegExp(/(^[ \t]*submit(?:\s+(?:load|norun|parseonly))?)(?:<str>|[^"'])+?(?=endsubmit;)/.source.replace(/<str>/g, function () { return stringPattern; }), 'im'),
                lookbehind: true,
                alias: 'language-groovy',
            },
            'keyword': keywords,
            'submit-statement': submitStatement,
            'global-statements': globalStatements,
            'number': number,
            'numeric-constant': numericConstant,
            'punctuation': punctuation,
            'string': string
        }
    },

    'proc-lua': {
        pattern: /(^proc\s+lua(?:\s+[\w|=]+)?;)[\s\S]+?(?=^(?:proc\s+\w+|data|quit|run);|(?![\s\S]))/im,
        lookbehind: true,
        inside: {
            'comment': comment,
            'lua': {
                pattern: RegExp(/(^[ \t]*submit(?:\s+(?:load|norun|parseonly))?)(?:<str>|[^"'])+?(?=endsubmit;)/.source.replace(/<str>/g, function () { return stringPattern; }), 'im'),
                lookbehind: true,
                alias: 'language-lua',
            },
            'keyword': keywords,
            'submit-statement': submitStatement,
            'global-statements': globalStatements,
            'number': number,
            'numeric-constant': numericConstant,
            'punctuation': punctuation,
            'string': string
        }
    },

    'proc-cas': {
        pattern: /(^proc\s+cas(?:\s+[\w|=]+)?;)[\s\S]+?(?=^(?:proc\s+\w+|quit|data);|(?![\s\S]))/im,
        lookbehind: true,
        inside: {
            'comment': comment,
            'statement-var': {
                pattern: /((?:^|\s)=?)saveresult\s[^;]+/im,
                lookbehind: true,
                inside: {

                    'statement': {
                        pattern: /^saveresult\s+\S+/i,
                        inside: {
                            keyword: /^(?:saveresult)/i
                        }
                    },
                    ...args
                }
            },
            'cas-actions': casActions,
            'statement': {
                pattern: /((?:^|\s)=?)(?:default|(?:un)?set|on|output|upload)[^;]+/im,
                lookbehind: true,
                inside: args
            },
            'step': step,
            'keyword': keywords,
            'function': func,
            'format': format,
            'altformat': altformat,
            'global-statements': globalStatements,
            'number': number,
            'numeric-constant': numericConstant,
            'punctuation': punctuation,
            'string': string
        }
    },

    'proc-args': {
        pattern: RegExp(/(^proc\s+\w+\s+)(?!\s)(?:[^;"']|<str>)+;/.source.replace(/<str>/g, function () { return stringPattern; }), 'im'),
        lookbehind: true,
        inside: args
    },
    /*Special keywords within macros*/
    'macro-keyword': macroKeyword,
    'macro-variable': macroVariable,
    'macro-string-functions': {
        pattern: /((?:^|\s|=))%(?:BQUOTE|NRBQUOTE|NRQUOTE|NRSTR|QUOTE|STR)\(.*?(?:[^%]\))/i,
        lookbehind: true,
        inside: {
            'function': {
                pattern: /%(?:BQUOTE|NRBQUOTE|NRQUOTE|NRSTR|QUOTE|STR)/i,
                alias: 'keyword'
            },
            'macro-keyword': macroKeyword,
            'macro-variable': macroVariable,
            'escaped-char': {
                pattern: /%['"()<>=¬^~;,#]/,
            },
            'punctuation': punctuation
        }
    },
    'macro-declaration': {
        pattern: /^%macro[^;]+(?=;)/im,
        inside: {
            'keyword': /%macro/i,
        }
    },
    'macro-end': {
        pattern: /^%mend[^;]+(?=;)/im,
        inside: {
            'keyword': /%mend/i,
        }
    },
    /*%_zscore(headcir, _lhc, _mhc, _shc, headcz, headcpct, _Fheadcz); */
    'macro': {
        pattern: /%_\w+(?=\()/,
        alias: 'keyword'
    },
    'input': {
        pattern: /\binput\s[-\w\s/*.$&]+;/i,
        inside: {
            'input': {
                alias: 'keyword',
                pattern: /^input/i,
            },
            'comment': comment,
            'number': number,
            'numeric-constant': numericConstant
        }
    },
    'options-args': {
        pattern: /(^options)[-'"|/\\<>*+=:()\w\s]*(?=;)/im,
        lookbehind: true,
        inside: args
    },
    'cas-actions': casActions,
    'comment': comment,
    'function': func,
    'format': format,
    'altformat': altformat,
    'numeric-constant': numericConstant,
    'datetime': {
        // '1jan2013'd, '9:25:19pm't, '18jan2003:9:27:05am'dt
        pattern: RegExp(stringPattern + '(?:dt?|t)'),
        alias: 'number'
    },
    'string': string,
    'step': step,
    'keyword': keywords,
    // In SAS Studio syntax highlighting, these operators are styled like keywords
    'operator-keyword': {
        pattern: /\b(?:eq|ge|gt|in|le|lt|ne|not)\b/i,
        alias: 'operator'
    },
    // Decimal (1.2e23), hexadecimal (0c1x)
    'number': number,
    'operator': /\*\*?|\|\|?|!!?|¦¦?|<[>=]?|>[<=]?|[-+\/=&]|[~¬^]=?/,
    'punctuation': punctuation
};

const r = {
    'comment': /#.*/,
    'string': {
        pattern: /(['"])(?:\\.|(?!\1)[^\\\r\n])*\1/,
        greedy: true
    },
    'percent-operator': {
        // Includes user-defined operators
        // and %%, %*%, %/%, %in%, %o%, %x%
        pattern: /%[^%\s]*%/,
        alias: 'operator'
    },
    'boolean': /\b(?:FALSE|TRUE)\b/,
    'ellipsis': /\.\.(?:\.|\d+)/,
    'number': [
        /\b(?:Inf|NaN)\b/,
        /(?:\b0x[\dA-Fa-f]+(?:\.\d*)?|\b\d+(?:\.\d*)?|\B\.\d+)(?:[EePp][+-]?\d+)?[iL]?/
    ],
    'keyword': /\b(?:NA|NA_character_|NA_complex_|NA_integer_|NA_real_|NULL|break|else|for|function|if|in|next|repeat|while)\b/,
    'operator': /->?>?|<(?:=|<?-)?|[>=!]=?|::?|&&?|\|\|?|[+*\/^$@~]/,
    'punctuation': /[(){}\[\],;]/
};

const python = {
    'comment': {
        pattern: /(^|[^\\])#.*/,
        lookbehind: true,
        greedy: true
    },
    'string-interpolation': {
        pattern: /(?:f|fr|rf)(?:("""|''')[\s\S]*?\1|("|')(?:\\.|(?!\2)[^\\\r\n])*\2)/i,
        greedy: true,
        inside: {
            'interpolation': {
                // "{" <expression> <optional "!s", "!r", or "!a"> <optional ":" format specifier> "}"
                pattern: /((?:^|[^{])(?:\{\{)*)\{(?!\{)(?:[^{}]|\{(?!\{)(?:[^{}]|\{(?!\{)(?:[^{}])+\})+\})+\}/,
                lookbehind: true,
                inside: {
                    'format-spec': {
                        pattern: /(:)[^:(){}]+(?=\}$)/,
                        lookbehind: true
                    },
                    'conversion-option': {
                        pattern: /![sra](?=[:}]$)/,
                        alias: 'punctuation'
                    }
                }
            },
            'string': /[\s\S]+/
        }
    },
    'triple-quoted-string': {
        pattern: /(?:[rub]|br|rb)?("""|''')[\s\S]*?\1/i,
        greedy: true,
        alias: 'string'
    },
    'string': {
        pattern: /(?:[rub]|br|rb)?("|')(?:\\.|(?!\1)[^\\\r\n])*\1/i,
        greedy: true
    },
    'function': {
        pattern: /((?:^|\s)def[ \t]+)[a-zA-Z_]\w*(?=\s*\()/g,
        lookbehind: true
    },
    'class-name': {
        pattern: /(\bclass\s+)\w+/i,
        lookbehind: true
    },
    'decorator': {
        pattern: /(^[\t ]*)@\w+(?:\.\w+)*/m,
        lookbehind: true,
        alias: ['annotation', 'punctuation'],
        inside: {
            'punctuation': /\./
        }
    },
    'keyword': /\b(?:_(?=\s*:)|and|as|assert|async|await|break|case|class|continue|def|del|elif|else|except|exec|finally|for|from|global|if|import|in|is|lambda|match|nonlocal|not|or|pass|print|raise|return|try|while|with|yield)\b/,
    'builtin': /\b(?:__import__|abs|all|any|apply|ascii|basestring|bin|bool|buffer|bytearray|bytes|callable|chr|classmethod|cmp|coerce|compile|complex|delattr|dict|dir|divmod|enumerate|eval|execfile|file|filter|float|format|frozenset|getattr|globals|hasattr|hash|help|hex|id|input|int|intern|isinstance|issubclass|iter|len|list|locals|long|map|max|memoryview|min|next|object|oct|open|ord|pow|property|range|raw_input|reduce|reload|repr|reversed|round|set|setattr|slice|sorted|staticmethod|str|sum|super|tuple|type|unichr|unicode|vars|xrange|zip)\b/,
    'boolean': /\b(?:False|None|True)\b/,
    'number': /\b0(?:b(?:_?[01])+|o(?:_?[0-7])+|x(?:_?[a-f0-9])+)\b|(?:\b\d+(?:_\d+)*(?:\.(?:\d+(?:_\d+)*)?)?|\B\.\d+(?:_\d+)*)(?:e[+-]?\d+(?:_\d+)*)?j?(?!\w)/i,
    'operator': /[-+%=]=?|!=|:=|\*\*?=?|\/\/?=?|<[<=>]?|>[=>]?|[&|^~]/,
    'punctuation': /[{}[\];(),.:]/
};

// An expression inside an f-string is Python again
Object.assign(python['string-interpolation'].inside.interpolation.inside, python);

/* eslint-enable no-useless-escape */

const languages = { sas, r, python };

/**
 * @param {List} list
 * @param {Node} node
 * @param {string | Token} value
 * @returns {Node}
 */
const addAfter = (list, node, value) => {
    const added = { value, prev: node, next: node.next };
    node.next.prev = added;
    node.next = added;
    list.length++;
    return added;
};

/**
 * @param {List} list
 * @param {Node} node
 * @param {number} count Number of nodes to remove after the node
 */
const removeRange = (list, node, count) => {
    let next = node.next;
    let removed = 0;
    for (; removed < count && next !== list.tail; removed++) {
        next = next.next;
    }
    node.next = next;
    next.prev = node;
    list.length -= removed;
};

/**
 * @param {RegExp} pattern
 * @param {number} position
 * @param {string} text
 * @param {boolean} lookbehind The first group is context, not part of the match
 */
const matchPattern = (pattern, position, text, lookbehind) => {
    pattern.lastIndex = position;
    const match = pattern.exec(text);
    if (match === null) {
        return null;
    }
    const skipped = lookbehind && match[1] ? match[1].length : 0;
    return { index: match.index + skipped, match: match[0].slice(skipped) };
};

/**
 * @param {string} text
 * @param {List} list
 * @param {Record<string, any>} grammar
 * @param {Node} startNode
 * @param {number} startPosition
 * @param {{ cause: string, reach: number }} [rematch]
 */
const matchGrammar = (text, list, grammar, startNode, startPosition, rematch) => {
    for (const type in grammar) {
        const patterns = [].concat(grammar[type]);
        for (let j = 0; j < patterns.length; ++j) {
            const cause = `${type},${j}`;
            if (rematch && rematch.cause === cause) {
                return;
            }
            /** @type {Pattern} */
            const definition = patterns[j].pattern ? patterns[j] : { pattern: patterns[j] };
            const { inside, alias } = definition;
            const lookbehind = !!definition.lookbehind;
            const greedy = !!definition.greedy;
            let { pattern } = definition;
            if (greedy && !pattern.global) {
                // lastIndex is only used with the global flag
                pattern = definition.pattern = RegExp(pattern.source, pattern.flags + 'g');
            }

            for (let node = startNode.next, position = startPosition; node !== list.tail; position += node.value.length, node = node.next) {
                if (rematch && position >= rematch.reach) {
                    break;
                }
                let value = node.value;
                if (list.length > text.length) {
                    return;
                }
                if (typeof value !== 'string') {
                    continue;
                }

                let removeCount = 1;
                let found;
                if (greedy) {
                    found = matchPattern(pattern, position, text, lookbehind);
                    if (!found || found.index >= text.length) {
                        break;
                    }
                    const from = found.index;
                    const to = from + found.match.length;
                    // Go to the node in which the match starts
                    let end = position + node.value.length;
                    while (from >= end) {
                        node = node.next;
                        end += node.value.length;
                    }
                    end -= node.value.length;
                    position = end;
                    // A match cannot start inside of a token
                    if (typeof node.value !== 'string') {
                        continue;
                    }
                    for (let last = node; last !== list.tail && (end < to || typeof last.value === 'string'); last = last.next) {
                        removeCount++;
                        end += last.value.length;
                    }
                    removeCount--;
                    value = text.slice(position, end);
                    found.index -= position;
                } else {
                    found = matchPattern(pattern, 0, value, lookbehind);
                    if (!found) {
                        continue;
                    }
                }

                const { index, match } = found;
                const before = value.slice(0, index);
                const after = value.slice(index + match.length);
                const reach = position + value.length;
                if (rematch && reach > rematch.reach) {
                    rematch.reach = reach;
                }

                let previous = node.prev;
                if (before) {
                    previous = addAfter(list, previous, before);
                    position += before.length;
                }
                removeRange(list, previous, removeCount);
                const content = inside ? tokenize(match, inside) : match;
                node = addAfter(list, previous, { type, content, alias, length: match.length });
                if (after) {
                    addAfter(list, node, after);
                }

                if (removeCount > 1) {
                    // Tokens were removed by a greedy match: the earlier patterns have to look at the rest again
                    const nested = { cause, reach };
                    matchGrammar(text, list, grammar, node.prev, position, nested);
                    if (rematch && nested.reach > rematch.reach) {
                        rematch.reach = nested.reach;
                    }
                }
            }
        }
    }
};

/**
 * @param {string} text
 * @param {Record<string, any>} grammar
 * @returns {Stream}
 */
const tokenize = (text, grammar) => {
    /** @type {Node} */
    const head = { value: null, prev: null, next: null };
    const tail = { value: null, prev: head, next: null };
    head.next = tail;
    const list = { head, tail, length: 0 };
    addAfter(list, head, text);
    matchGrammar(text, list, grammar, head, 0);
    const result = [];
    for (let node = head.next; node !== tail; node = node.next) {
        result.push(node.value);
    }
    return result;
};

/**
 * @param {string} code
 * @param {string} [language] "sas", "r" or "python"; the code of any other language is one plain string
 * @returns {Stream} Strings and tokens. Their texts together are the code
 */
const highlight = (code, language) => {
    if (!language || !Object.prototype.hasOwnProperty.call(languages, language)) {
        return [code];
    }
    return tokenize(code, languages[language]);
};

export default highlight;
