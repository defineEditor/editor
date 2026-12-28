/***********************************************************************************
* This file is part of Visual Define-XML Editor. A program which allows to review  *
* and edit XML files created using the CDISC Define-XML standard.                  *
* Copyright (C) 2018 Dmitry Kolosov                                                *
*                                                                                  *
* Visual Define-XML Editor is free software: you can redistribute it and/or modify *
* it under the terms of version 3 of the GNU Affero General Public License         *
*                                                                                  *
* Visual Define-XML Editor is distributed in the hope that it will be useful,      *
* but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY   *
* or FITNESS FOR A PARTICULAR PURPOSE. See the GNU Affero General Public License   *
* version 3 (http://www.gnu.org/licenses/agpl-3.0.txt) for more details.           *
***********************************************************************************/

// The look of the application: a calm, dense tool for reviewing metadata. Colours are CSS variables
// (--mui-palette-*) with a light and a dark scheme; styles must take them from theme.vars.
import React, { useEffect, useState } from 'react';
import createCache from '@emotion/cache';
import { CacheProvider } from '@emotion/react';
import { TssCacheProvider } from 'tss-react';
import { createTheme, ThemeProvider, useColorScheme } from '@mui/material/styles';
import { currentWindow } from 'platform';
import CssBaseline from '@mui/material/CssBaseline';
import GlobalStyles from '@mui/material/GlobalStyles';
import useMediaQuery from '@mui/material/useMediaQuery';
import { cheekyAppearance } from 'utils/useCheeky.js';

const v = name => `var(--mui-palette-${name})`;
const tint = (name, opacity) => `rgba(${v(`${name}-mainChannel`)} / ${opacity})`;

const light = {
    primary: { light: '#6472d6', main: '#3b4cca', dark: '#2d3aa0', contrastText: '#ffffff' },
    // Secondary is used for destructive actions
    secondary: { light: '#d0453d', main: '#b3261e', dark: '#8c1d18', contrastText: '#ffffff' },
    error: { light: '#d0453d', main: '#b3261e', dark: '#8c1d18', contrastText: '#ffffff' },
    warning: { light: '#b06f0a', main: '#8a5300', dark: '#6b4000', contrastText: '#ffffff' },
    info: { light: '#2f7fc7', main: '#1c64a8', dark: '#154d82', contrastText: '#ffffff' },
    success: { light: '#2e8a48', main: '#1e6b34', dark: '#165027', contrastText: '#ffffff' },
    text: { primary: '#1b1f27', secondary: '#5b6472', disabled: '#9aa1ad' },
    background: { default: '#f7f8fa', paper: '#ffffff' },
    divider: '#e2e5ea',
    app: {
        headerBg: '#f1f3f6',
        hoverBg: '#f3f5f9',
        selectedBg: '#e9ebfa',
        vlmBg: '#f5f6fd',
        vlmHoverBg: '#eceefb',
        controlBorder: '#7d8591',
        tooltipBg: '#2b303a',
        findBg: '#ffe066',
        findCurrentBg: '#ff8c1a',
        codeComment: '#5b6472',
        codeProperty: '#990055',
        codeString: '#3d6b00',
        codeOperator: '#7a5526',
        codeKeyword: '#00608f',
        codeFunction: '#b0304c',
        codeVariable: '#8a5300',
    },
};

const dark = {
    primary: { light: '#b0b9ff', main: '#8e9bff', dark: '#6b78e0', contrastText: '#12151b' },
    secondary: { light: '#ffb8b2', main: '#ff9a92', dark: '#e0746c', contrastText: '#12151b' },
    error: { light: '#ffb8b2', main: '#ff9a92', dark: '#e0746c', contrastText: '#12151b' },
    warning: { light: '#f7ca85', main: '#f0b35a', dark: '#cf9440', contrastText: '#12151b' },
    info: { light: '#a3cef5', main: '#7cb8f0', dark: '#5a98d2', contrastText: '#12151b' },
    success: { light: '#a3dab2', main: '#7fcb93', dark: '#5fac74', contrastText: '#12151b' },
    text: { primary: '#e6e9ef', secondary: '#9aa4b2', disabled: '#636c7a' },
    background: { default: '#12151b', paper: '#1a1e26' },
    divider: '#2c323d',
    app: {
        headerBg: '#222731',
        hoverBg: '#232936',
        selectedBg: '#2a2f4d',
        vlmBg: '#1d2130',
        vlmHoverBg: '#262b3f',
        controlBorder: '#737d90',
        tooltipBg: '#39404d',
        findBg: '#ffe066',
        findCurrentBg: '#ff8c1a',
        codeComment: '#9aa4b2',
        codeProperty: '#f28bb2',
        codeString: '#a5d67a',
        codeOperator: '#d8b483',
        codeKeyword: '#7cc4f5',
        codeFunction: '#ff8fa3',
        codeVariable: '#ffbb5c',
    },
};

// "Trial & Error": pink carbon copies, stamp ink and a highlighter
const ink = '#1d1748';
const carbonCopy = {
    ...light,
    primary: { light: '#5a57ea', main: '#2f2bc9', dark: '#201d96', contrastText: '#ffffff' },
    secondary: { light: '#d8304f', main: '#b80f33', dark: '#8a0a25', contrastText: '#ffffff' },
    error: { light: '#d8304f', main: '#b80f33', dark: '#8a0a25', contrastText: '#ffffff' },
    text: { primary: ink, secondary: '#5a4f7d', disabled: '#9c93b3' },
    background: { default: '#ffcfe1', paper: '#fffafc' },
    divider: '#dccbe0',
    app: {
        ...light.app,
        headerBg: '#ffec5c',
        hoverBg: '#fff7bd',
        selectedBg: '#cfe6ff',
        vlmBg: '#ecfaf3',
        vlmHoverBg: '#d5f3e4',
        controlBorder: ink,
        tooltipBg: ink,
        codeComment: '#5a4f7d',
    },
};

const fontFamily = "'Inter Variable', system-ui, sans-serif";
const easeOut = 'cubic-bezier(0, 0, 0.2, 1)';

const hairline = `1px solid ${v('divider')}`;
const floating = {
    border: hairline,
    boxShadow: '0 8px 28px rgba(0, 0, 0, 0.18), 0 2px 6px rgba(0, 0, 0, 0.12)',
};
const focusRing = { outline: `2px solid ${v('primary-main')}`, outlineOffset: -2 };

const selectedEntry = {
    '&.Mui-selected, &.Mui-selected.Mui-focusVisible': { backgroundColor: v('app-selectedBg') },
    '&.Mui-selected:hover': { backgroundColor: v('app-selectedBg') },
};

// Buttons without a colour are quiet: outlined, on the surface
const quietButton = {
    color: v('text-primary'),
    backgroundColor: v('background-paper'),
    border: `1px solid ${v('app-controlBorder')}`,
    '&:hover': { backgroundColor: v('app-hoverBg'), borderColor: v('app-controlBorder') },
    '&.Mui-disabled': { color: v('text-disabled'), backgroundColor: 'transparent', borderColor: v('divider') },
};

// Destructive actions are red, but not filled
const destructiveButton = {
    color: v('error-main'),
    backgroundColor: 'transparent',
    border: `1px solid ${tint('error', 0.75)}`,
    '&:hover': { backgroundColor: tint('error', 0.08), borderColor: v('error-main') },
    '&.Mui-disabled': { color: v('text-disabled'), backgroundColor: 'transparent', borderColor: v('divider') },
};

const components = {
    MuiButtonBase: {
        defaultProps: { disableRipple: true },
        styleOverrides: {
            // The focus ring replaces the ripple as the sign of keyboard focus
            root: { '&.Mui-focusVisible': focusRing },
        },
    },
    MuiInput: {
        defaultProps: { inputProps: { spellCheck: 'false' } },
        styleOverrides: {
            root: { '&::before': { borderBottomColor: v('app-controlBorder') } },
        },
    },
    MuiTextField: {
        defaultProps: { variant: 'standard', slotProps: { htmlInput: { spellCheck: 'false' } } },
    },
    MuiFormControl: {
        defaultProps: { variant: 'standard' },
    },
    MuiInputLabel: {
        styleOverrides: {
            // Labels of narrow fields are not cut off
            root: { maxWidth: 'none' },
        },
    },
    MuiOutlinedInput: {
        styleOverrides: {
            notchedOutline: { borderColor: v('app-controlBorder') },
        },
    },
    MuiSelect: {
        defaultProps: {
            variant: 'standard',
            // The list opens over the field
            MenuProps: {
                anchorOrigin: { vertical: 'top', horizontal: 'left' },
                transformOrigin: { vertical: 'top', horizontal: 'left' },
            },
        },
    },
    MuiButton: {
        defaultProps: { color: 'default', disableElevation: true },
        styleOverrides: {
            root: {
                minHeight: 34,
                fontWeight: 500,
                textTransform: 'none',
                whiteSpace: 'nowrap',
                variants: [
                    { props: { color: 'default', variant: 'text' }, style: { color: v('text-primary'), '&:hover': { backgroundColor: v('app-hoverBg') } } },
                    { props: { color: 'default', variant: 'outlined' }, style: quietButton },
                    { props: { color: 'default', variant: 'contained' }, style: quietButton },
                    // As high as the outlined buttons beside it
                    { props: { color: 'primary', variant: 'contained' }, style: { border: '1px solid transparent' } },
                    { props: { color: 'primary', variant: 'outlined' }, style: { borderColor: tint('primary', 0.75) } },
                    { props: { color: 'secondary', variant: 'outlined' }, style: destructiveButton },
                    { props: { color: 'secondary', variant: 'contained' }, style: destructiveButton },
                ],
            },
        },
    },
    MuiButtonGroup: {
        defaultProps: { color: 'default', disableElevation: true },
    },
    MuiFab: {
        styleOverrides: {
            root: {
                boxShadow: 'none',
                '&:active': { boxShadow: 'none' },
                '&.MuiFab-sizeSmall': { width: 34, height: 34, minHeight: 34, borderRadius: 8 },
                variants: [
                    { props: { color: 'default' }, style: quietButton },
                    {
                        props: { color: 'primary' },
                        style: {
                            color: v('primary-main'),
                            backgroundColor: v('app-selectedBg'),
                            border: `1px solid ${tint('primary', 0.75)}`,
                            '&:hover': { backgroundColor: v('app-selectedBg') },
                        },
                    },
                ],
            },
        },
    },
    MuiIconButton: {
        styleOverrides: {
            root: {
                variants: [
                    { props: { size: 'medium' }, style: { padding: 10 } },
                    { props: { size: 'small' }, style: { padding: 3 } },
                ],
            },
        },
    },
    MuiCheckbox: {
        defaultProps: { color: 'primary' },
    },
    MuiRadio: {
        defaultProps: { color: 'primary' },
    },
    MuiSwitch: {
        defaultProps: { color: 'primary' },
        styleOverrides: {
            // The track is the outline of the switch, so it is opaque enough to be seen
            switchBase: {
                '& + .MuiSwitch-track': { backgroundColor: v('app-controlBorder'), opacity: 1 },
                '&.Mui-checked + .MuiSwitch-track': { opacity: 0.7 },
                '&.Mui-disabled + .MuiSwitch-track': { opacity: 0.3 },
            },
        },
    },
    MuiSlider: {
        // The thin slider
        defaultProps: { size: 'small' },
    },
    MuiLink: {
        defaultProps: { underline: 'hover' },
    },
    MuiGrid: {
        styleOverrides: {
            root: {
                // Containers fill their parent, unless a size is given; items do not shrink below their content
                // (:where() lets the classes of the components override it)
                '&:where(.MuiGrid-container:not([class*="MuiGrid-grid-"]))': { width: '100%' },
                '&:where(:not(.MuiGrid-container))': { minWidth: 'auto' },
            },
        },
    },
    MuiPaper: {
        styleOverrides: {
            root: {
                backgroundImage: 'none',
                variants: [{ props: { variant: 'elevation' }, style: { boxShadow: 'none', border: hairline } }],
            },
        },
    },
    MuiAccordion: {
        styleOverrides: {
            // Empty panels are quiet, not grey blocks
            root: { '&.Mui-disabled': { backgroundColor: v('background-paper') } },
        },
    },
    MuiAccordionSummary: {
        styleOverrides: {
            root: { '&.Mui-disabled': { opacity: 0.75 } },
        },
    },
    MuiAppBar: {
        styleOverrides: {
            root: {
                backgroundColor: v('background-paper'),
                backgroundImage: 'none',
                color: v('text-primary'),
                boxShadow: 'none',
                border: 'none',
                borderBottom: hairline,
            },
        },
    },
    MuiDialog: {
        styleOverrides: {
            paper: { ...floating, borderRadius: 12, '&.MuiDialog-paperFullScreen': { borderRadius: 0 } },
        },
    },
    MuiPopover: {
        styleOverrides: { paper: floating },
    },
    MuiAutocomplete: {
        styleOverrides: { paper: floating },
    },
    MuiDrawer: {
        styleOverrides: {
            paper: { border: 'none', borderRight: hairline },
            modal: { '& .MuiDrawer-paper': { boxShadow: floating.boxShadow } },
        },
    },
    MuiDialogTitle: {
        styleOverrides: {
            root: { fontSize: '1.0625rem', fontWeight: 600 },
        },
    },
    MuiTabs: {
        defaultProps: { indicatorColor: 'primary', textColor: 'inherit' },
    },
    MuiTab: {
        styleOverrides: {
            root: ({ theme }) => ({
                minWidth: 72,
                padding: '6px 12px',
                fontSize: '0.875rem',
                fontWeight: 500,
                textTransform: 'none',
                [theme.breakpoints.up('sm')]: {
                    minWidth: 96,
                    padding: '6px 20px',
                },
                '&.Mui-selected': { fontWeight: 600 },
            }),
        },
    },
    MuiDialogContent: {
        styleOverrides: {
            root: {
                padding: '8px 24px',
                '&:first-child': { paddingTop: 20 },
                '.MuiDialogTitle-root + &': { paddingTop: 8 },
            },
        },
    },
    MuiDialogContentText: {
        styleOverrides: {
            root: { marginBottom: 12 },
        },
    },
    MuiTooltip: {
        styleOverrides: {
            tooltip: {
                backgroundColor: v('app-tooltipBg'),
                color: '#ffffff',
                fontSize: '0.75rem',
            },
        },
    },
    MuiListItemButton: {
        styleOverrides: {
            root: selectedEntry,
        },
    },
    MuiListItemIcon: {
        styleOverrides: {
            root: { minWidth: 44 },
        },
    },
    MuiListSubheader: {
        styleOverrides: {
            root: { backgroundColor: 'inherit' },
        },
    },
    MuiStepper: {
        styleOverrides: {
            root: { padding: 24 },
        },
    },
    // Menus open over the button which opened them
    MuiMenu: {
        defaultProps: {
            anchorOrigin: { vertical: 'top', horizontal: 'left' },
            transformOrigin: { vertical: 'top', horizontal: 'left' },
        },
    },
    MuiMenuItem: {
        styleOverrides: {
            root: {
                ...selectedEntry,
                '& .MuiListItemIcon-root': { minWidth: 44 },
                '& .MuiListItemText-root': { marginTop: 2, marginBottom: 2 },
                '& + .MuiDivider-root': { marginTop: 0, marginBottom: 0 },
            },
        },
    },
    MuiTableRow: {
        styleOverrides: {
            root: {
                '&.MuiTableRow-hover:hover': { backgroundColor: v('app-hoverBg') },
                '&.Mui-selected, &.Mui-selected:hover': { backgroundColor: v('app-selectedBg') },
            },
        },
    },
    MuiTableCell: {
        styleOverrides: {
            root: {
                borderBottomColor: v('divider'),
                fontVariantNumeric: 'tabular-nums',
                variants: [{
                    props: { size: 'small', padding: 'normal' },
                    style: {
                        padding: '6px 24px 6px 16px',
                        '&:last-child': { paddingRight: 16 },
                    },
                }],
            },
            head: { fontWeight: 500, color: v('text-primary') },
            stickyHeader: { backgroundColor: v('app-headerBg') },
        },
    },
    MuiTablePagination: {
        defaultProps: {
            // Numbers without thousands separators
            labelDisplayedRows: ({ from, to, count }) => `${from}-${to} of ${count !== -1 ? count : `more than ${to}`}`,
        },
        styleOverrides: {
            toolbar: { minHeight: 52, paddingRight: 2, fontVariantNumeric: 'tabular-nums' },
            selectLabel: ({ theme }) => ({ ...theme.typography.caption, margin: 0 }),
            displayedRows: ({ theme }) => ({ ...theme.typography.caption, margin: 0 }),
            input: { marginRight: 32, marginLeft: 8 },
            actions: { marginLeft: 20 },
        },
    },
};

const baseThemeObj = {
    cssVariables: { colorSchemeSelector: 'data' },
    colorSchemes: {
        light: { palette: light },
        dark: { palette: dark },
    },
    breakpoints: {
        values: { xs: 0, sm: 600, md: 960, lg: 1280, xl: 1920 },
    },
    shape: { borderRadius: 8 },
    typography: {
        fontFamily,
        fontSize: 14,
        fontWeightLight: 400,
        fontWeightRegular: 400,
        fontWeightMedium: 500,
        fontWeightBold: 600,
        h3: { fontSize: '2rem', fontWeight: 600 },
        h4: { fontSize: '1.375rem', fontWeight: 600 },
        h5: { fontSize: '1.125rem', fontWeight: 600 },
        h6: { fontSize: '1rem', fontWeight: 600 },
        body1: { fontSize: '0.875rem', lineHeight: 1.5, letterSpacing: 0 },
        body2: { fontSize: '0.8125rem', lineHeight: 1.45, letterSpacing: 0 },
        caption: { letterSpacing: 0 },
        subtitle1: { letterSpacing: 0 },
        button: { textTransform: 'none', fontWeight: 500 },
    },
    transitions: {
        duration: {
            shortest: 120,
            shorter: 130,
            short: 140,
            standard: 150,
            complex: 180,
            enteringScreen: 180,
            leavingScreen: 120,
        },
        easing: { easeInOut: easeOut, easeOut, easeIn: easeOut, sharp: easeOut },
    },
    components,
};

const withoutAnimations = themeObj => ({
    ...themeObj,
    transitions: {
        // So we have `transition: none;` everywhere
        create: () => 'none',
    },
    components: {
        ...themeObj.components,
        MuiSkeleton: {
            defaultProps: { animation: false },
        },
    },
});

// Adds rules to the root style of a component
const extend = (name, rules, slot = 'root') => ({
    ...components[name],
    styleOverrides: {
        ...components[name]?.styleOverrides,
        [slot]: { ...components[name]?.styleOverrides?.[slot], ...rules },
    },
});

const thickLine = `2px solid ${ink}`;
const hardShadow = size => `${size}px ${size}px 0 ${ink}`;
// Buttons stand on their shadow and are pressed into it
const pressable = {
    borderRadius: 4,
    boxShadow: hardShadow(2),
    '&:hover': { boxShadow: hardShadow(3) },
    '&:active': { boxShadow: 'none', transform: 'translate(2px, 2px)' },
    '&.Mui-disabled': { boxShadow: 'none' },
};
const typewriter = { fontFamily: "'JetBrains Mono Variable', monospace", fontWeight: 800, letterSpacing: '-0.02em' };

const cheekyThemeObj = {
    ...baseThemeObj,
    colorSchemes: { light: { palette: carbonCopy } },
    shape: { borderRadius: 4 },
    typography: {
        ...baseThemeObj.typography,
        ...Object.fromEntries(['h3', 'h4', 'h5', 'h6'].map(name => [name, { ...baseThemeObj.typography[name], ...typewriter }])),
    },
    components: {
        ...components,
        MuiButton: extend('MuiButton', { '&.MuiButton-contained, &.MuiButton-outlined': pressable }),
        MuiFab: extend('MuiFab', { '&, &.MuiFab-sizeSmall': pressable }),
        MuiCard: extend('MuiCard', { border: thickLine, boxShadow: hardShadow(4) }),
        MuiDialog: extend('MuiDialog', {
            border: thickLine,
            borderRadius: 4,
            boxShadow: hardShadow(8),
            '&.MuiDialog-paperFullScreen': { border: 'none', borderRadius: 0, boxShadow: 'none' },
        }, 'paper'),
        MuiPopover: extend('MuiPopover', { border: thickLine, boxShadow: hardShadow(4) }, 'paper'),
        MuiDialogTitle: extend('MuiDialogTitle', typewriter),
        MuiAppBar: extend('MuiAppBar', { borderBottom: thickLine }),
        MuiTabs: extend('MuiTabs', { height: 4 }, 'indicator'),
    },
};

const createThemes = themeObj => ({ animated: createTheme(themeObj), still: createTheme(withoutAnimations(themeObj)) });
const themes = createThemes(baseThemeObj);
const cheekyThemes = createThemes(cheekyThemeObj);

// Printing uses the light colours on a white background, whatever the appearance is
const lightVariables = themes.animated.generateStyleSheets()
    .find(sheet => Object.keys(sheet).some(selector => selector.includes('[data-light]')));
const printStyles = {
    '@media print': {
        'html, html[data-light], html[data-dark]': {
            ...Object.values(lightVariables)[0],
            '--mui-palette-background-default': light.background.paper,
        },
        body: { backgroundColor: light.background.paper },
    },
};

// Applies the Appearance setting; "system" follows the preference of the operating system
const ColorMode = ({ mode }) => {
    const { setMode } = useColorScheme();
    useEffect(() => {
        setMode(mode);
        currentWindow.setTheme(mode === 'system' ? null : mode).catch(error => {
            console.warn('The title bar could not be changed', error);
        });
    }, [mode, setMode]);
    return null;
};

// The styles are inserted after the style sheets, MUI's own ones before those of the components,
// so that the latter take precedence
let caches;

const createStyleCache = key => {
    const insertionPoint = document.createElement('meta');
    insertionPoint.name = `${key}-insertion-point`;
    document.head.appendChild(insertionPoint);
    const cache = createCache({ key, insertionPoint });
    // There is no server side rendering, so no warnings about selectors which are unsafe for it
    cache.compat = true;
    return cache;
};

const getCaches = () => {
    if (caches === undefined) {
        const mui = createStyleCache('mui');
        const tss = createStyleCache('tss');
        caches = { mui, tss };
    }
    return caches;
};

const AppTheme = ({ appearance = 'system', disableAnimations, children }) => {
    const cheeky = appearance === cheekyAppearance;
    const mode = cheeky ? 'light' : appearance;
    const { animated, still } = cheeky ? cheekyThemes : themes;
    const [{ mui, tss }] = useState(getCaches);
    const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)', { noSsr: true });
    return (
        <CacheProvider value={mui}>
            <TssCacheProvider value={tss}>
                <ThemeProvider
                    theme={disableAnimations || reducedMotion ? still : animated}
                    defaultMode={mode}
                    // The setting is stored with the other settings, not by MUI
                    storageManager={null}
                    disableTransitionOnChange
                    noSsr
                >
                    <ColorMode mode={mode}/>
                    <CssBaseline enableColorScheme/>
                    <GlobalStyles styles={printStyles}/>
                    {children}
                </ThemeProvider>
            </TssCacheProvider>
        </CacheProvider>
    );
};

export default AppTheme;
