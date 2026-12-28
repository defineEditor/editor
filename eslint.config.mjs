// @ts-check
import { fixupPluginRules } from '@eslint/compat';
import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import importPlugin from 'eslint-plugin-import-x';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';

const tauriMessage = 'Tauri APIs are only used in app/platform: import what you need from "platform".';

export default defineConfig([
    globalIgnores(['dist-web/', 'src-tauri/', 'app/static/', '.claude/', 'coverage/']),
    js.configs.recommended,
    {
        files: ['**/*.{js,mjs}'],
        plugins: {
            // eslint-plugin-react does not declare ESLint 10 support yet
            react: fixupPluginRules(react),
            'react-hooks': reactHooks,
            'import-x': importPlugin,
        },
        languageOptions: {
            ecmaVersion: 'latest',
            sourceType: 'module',
            parserOptions: { ecmaFeatures: { jsx: true } },
        },
        linterOptions: { reportUnusedDisableDirectives: 'warn' },
        settings: { react: { version: '16.14' } },
        rules: {
            ...react.configs.flat.recommended.rules,
            'react-hooks/rules-of-hooks': 'error',
            'react-hooks/exhaustive-deps': 'warn',
            'import-x/export': 'error',
            'import-x/first': 'error',
            'import-x/no-duplicates': 'error',
            'import-x/no-self-import': 'error',
            'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none', ignoreRestSiblings: true }],
            'no-prototype-builtins': 'off',
            // several files declare the globals they use
            'no-redeclare': ['error', { builtinGlobals: false }],
            // legacy code: warnings until it is rewritten
            'no-useless-assignment': 'warn',
            'preserve-caught-error': 'warn',
            'react/display-name': 'warn',
            'react/prop-types': 'off',
            'react/no-string-refs': 'off',
        },
    },
    {
        files: ['app/**/*.js'],
        // Buffer and process are provided by vite-plugin-node-polyfills
        languageOptions: { globals: { ...globals.browser, Buffer: 'readonly', process: 'readonly' } },
    },
    {
        files: ['app/main/ctWorker.js'],
        languageOptions: { globals: globals.worker },
    },
    {
        files: ['test/**/*.js', '*.{js,mjs}'],
        languageOptions: { globals: globals.node },
    },
    {
        files: ['**/*.{js,mjs}'],
        ignores: ['app/platform/**', 'test/**'],
        rules: {
            'no-restricted-imports': ['error', { patterns: [{ group: ['@tauri-apps/*'], message: tauriMessage }] }],
            'no-restricted-syntax': [
                'error',
                {
                    selector: 'ImportExpression > Literal[value=/^@tauri-apps\\//]',
                    message: tauriMessage,
                },
            ],
        },
    },
]);
