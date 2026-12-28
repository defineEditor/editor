// @ts-check
import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import importPlugin from 'eslint-plugin-import-x';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import react from './eslint.react.mjs';

const tauriMessage = 'Tauri APIs are only used in app/platform: import what you need from "platform".';

export default defineConfig([
    globalIgnores(['dist-web/', 'src-tauri/', 'app/static/', '.claude/', 'coverage/']),
    js.configs.recommended,
    {
        files: ['**/*.{js,mjs}'],
        plugins: {
            react,
            'react-hooks': reactHooks,
            'import-x': importPlugin,
        },
        languageOptions: {
            ecmaVersion: 'latest',
            sourceType: 'module',
            parserOptions: { ecmaFeatures: { jsx: true } },
        },
        linterOptions: { reportUnusedDisableDirectives: 'warn' },
        rules: {
            'react/jsx-key': 'error',
            'react/no-duplicate-props': 'error',
            'react/no-state-mutation': 'error',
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
        },
    },
    {
        files: ['app/**/*.js'],
        languageOptions: { globals: globals.browser },
    },
    {
        files: ['app/main/ctWorker.js'],
        languageOptions: { globals: globals.worker },
    },
    {
        files: ['test/**/*.js', 'scripts/**/*.mjs', '*.{js,mjs}'],
        languageOptions: { globals: globals.node },
    },
    {
        // With functions which run in the page
        files: ['test/ui/**/*.js'],
        languageOptions: { globals: globals.browser },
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
