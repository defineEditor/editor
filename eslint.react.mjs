// @ts-check
// The rules for JSX and class components which ESLint and eslint-plugin-react-hooks do not have

const isFunction = node => node && (node.type === 'ArrowFunctionExpression' || node.type === 'FunctionExpression');
const hasAttribute = (element, name) => element.openingElement.attributes.some(
    attribute => attribute.type === 'JSXSpreadAttribute' || attribute.name.name === name,
);
const isThisState = node => node.type === 'MemberExpression' && node.object.type === 'ThisExpression' && node.property.name === 'state';

// The elements which an expression can result in
const results = node => {
    switch (node?.type) {
        case 'JSXElement':
        case 'JSXFragment':
            return [node];
        case 'ConditionalExpression':
            return [...results(node.consequent), ...results(node.alternate)];
        case 'LogicalExpression':
            return [...results(node.left), ...results(node.right)];
        default:
            return [];
    }
};

const returned = node => {
    switch (node?.type) {
        case 'BlockStatement':
            return node.body.flatMap(returned);
        case 'IfStatement':
            return [...returned(node.consequent), ...returned(node.alternate)];
        case 'ReturnStatement':
            return results(node.argument);
        default:
            return [];
    }
};

/** @type {import('eslint').Rule.RuleModule} */
const jsxKey = {
    meta: { type: 'problem', schema: [], messages: { missing: 'An element of a list needs a key.' } },
    create (context) {
        const check = elements => elements.forEach(element => {
            if (element.type === 'JSXFragment' || !hasAttribute(element, 'key')) {
                context.report({ node: element, messageId: 'missing' });
            }
        });
        return /** @type {any} */ ({
            ArrayExpression: node => check(node.elements.flatMap(results)),
            CallExpression (node) {
                const callback = node.arguments[0];
                if (['map', 'flatMap'].includes(node.callee.property?.name) && isFunction(callback)) {
                    check(callback.body.type === 'BlockStatement' ? returned(callback.body) : results(callback.body));
                }
            },
        });
    },
};

/** @type {import('eslint').Rule.RuleModule} */
const noDuplicateProps = {
    meta: { type: 'problem', schema: [], messages: { duplicate: 'The property {{name}} is set twice.' } },
    create: context => /** @type {any} */ ({
        JSXOpeningElement (node) {
            const names = new Set();
            for (const { type, name } of node.attributes) {
                if (type !== 'JSXAttribute') {
                    // What follows may overwrite the spread properties on purpose
                    names.clear();
                } else if (names.has(name.name)) {
                    context.report({ node: name, messageId: 'duplicate', data: { name: name.name } });
                } else {
                    names.add(name.name);
                }
            }
        },
    }),
};

/** @type {import('eslint').Rule.RuleModule} */
const noStateMutation = {
    meta: { type: 'problem', schema: [], messages: { mutation: 'Use setState outside of the constructor.' } },
    create (context) {
        const check = (node, target) => {
            let member = target;
            while (member.type === 'MemberExpression' && !isThisState(member)) member = member.object;
            if (member.type !== 'MemberExpression') return;
            const inConstructor = context.sourceCode.getAncestors(node).some(
                parent => parent.type === 'MethodDefinition' && parent.kind === 'constructor',
            );
            if (!inConstructor) context.report({ node, messageId: 'mutation' });
        };
        return {
            AssignmentExpression: node => check(node, node.left),
            UpdateExpression: node => check(node, node.argument),
        };
    },
};

export default { rules: { 'jsx-key': jsxKey, 'no-duplicate-props': noDuplicateProps, 'no-state-mutation': noStateMutation } };
