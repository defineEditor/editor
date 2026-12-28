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

// The look of the application. It reproduces that of Material-UI 4, on which it was designed:
// values which differ from the current MUI defaults are set here rather than in the components.
import React, { useState } from 'react';
import PropTypes from 'prop-types';
import createCache from '@emotion/cache';
import { CacheProvider } from '@emotion/react';
import { TssCacheProvider } from 'tss-react';
import { createTheme, ThemeProvider } from '@mui/material/styles';
import { grey } from '@mui/material/colors';

const text = 'rgba(0, 0, 0, 0.87)';
const secondaryText = 'rgba(0, 0, 0, 0.54)';
const hover = 'rgba(0, 0, 0, 0.04)';
const selected = 'rgba(0, 0, 0, 0.08)';
const selectedHover = 'rgba(0, 0, 0, 0.12)';

const palette = {
    primary: {
        light: '#757ce8',
        main: '#3f50b5',
        dark: '#002884',
        contrastText: '#fff',
    },
    secondary: {
        light: '#ff7961',
        main: '#f44336',
        dark: '#ba000d',
        contrastText: '#000',
    },
    error: { light: '#e57373', main: '#f44336', dark: '#d32f2f', contrastText: '#fff' },
    warning: { light: '#ffb74d', main: '#ff9800', dark: '#f57c00', contrastText: text },
    info: { light: '#64b5f6', main: '#2196f3', dark: '#1976d2', contrastText: '#fff' },
    success: { light: '#81c784', main: '#4caf50', dark: '#388e3c', contrastText: text },
    text: { secondary: secondaryText },
    background: { default: '#fafafa' },
    action: { disabled: 'rgba(0, 0, 0, 0.26)' },
};

// Selected entries of lists and menus are grey, not tinted with the primary colour
const selectedEntry = {
    '&.Mui-selected, &.Mui-selected.Mui-focusVisible': { backgroundColor: selected },
    '&.Mui-selected:hover': { backgroundColor: selectedHover },
};

const components = {
    MuiInput: {
        defaultProps: { inputProps: { spellCheck: 'false' } },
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
        // "default" is the grey button
        defaultProps: { color: 'default' },
        styleOverrides: {
            root: {
                variants: [{
                    props: { color: 'default' },
                    style: {
                        '--variant-textColor': text,
                        '--variant-outlinedColor': text,
                        '--variant-outlinedBorder': 'rgba(0, 0, 0, 0.23)',
                        '--variant-containedColor': text,
                        '--variant-containedBg': grey[300],
                        '@media (hover: hover)': {
                            '&:hover': {
                                '--variant-containedBg': grey.A100,
                                '--variant-textBg': hover,
                                '--variant-outlinedBg': hover,
                            },
                        },
                    },
                }],
            },
        },
    },
    MuiButtonGroup: {
        defaultProps: { color: 'default' },
        styleOverrides: {
            root: {
                variants: [{
                    props: { color: 'default', variant: 'contained' },
                    style: {
                        '& .MuiButtonGroup-firstButton, & .MuiButtonGroup-middleButton': {
                            borderRight: `1px solid ${grey[400]}`,
                        },
                    },
                }],
            },
        },
    },
    MuiIconButton: {
        styleOverrides: {
            root: {
                variants: [
                    { props: { size: 'medium' }, style: { padding: 12 } },
                    { props: { size: 'small' }, style: { padding: 3 } },
                ],
            },
        },
    },
    MuiCheckbox: {
        defaultProps: { color: 'secondary' },
    },
    MuiRadio: {
        defaultProps: { color: 'secondary' },
    },
    MuiSwitch: {
        defaultProps: { color: 'secondary' },
        styleOverrides: {
            switchBase: {
                // Disabled switches are grey, whether checked or not
                '&.Mui-disabled, &.Mui-disabled.Mui-checked': { color: grey[400] },
                '&.Mui-disabled + .MuiSwitch-track': { backgroundColor: '#000', opacity: 0.12 },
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
    MuiChip: {
        styleOverrides: {
            root: {
                variants: [{
                    props: { color: 'default', variant: 'filled' },
                    style: { backgroundColor: grey[300] },
                }],
            },
        },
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
    MuiTabs: {
        defaultProps: { indicatorColor: 'secondary', textColor: 'inherit' },
    },
    MuiTab: {
        styleOverrides: {
            root: ({ theme }) => ({
                minWidth: 72,
                padding: '6px 12px',
                lineHeight: 1.75,
                [theme.breakpoints.up('sm')]: {
                    minWidth: 160,
                    padding: '6px 24px',
                },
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
                backgroundColor: 'rgba(97, 97, 97, 0.9)',
                fontSize: '0.625rem',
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
            root: { minWidth: 56 },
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
                '& .MuiListItemIcon-root': { minWidth: 56 },
                '& .MuiListItemText-root': { marginTop: 4, marginBottom: 4 },
                '& + .MuiDivider-root': { marginTop: 0, marginBottom: 0 },
            },
        },
    },
    MuiTableRow: {
        styleOverrides: {
            root: { '&.Mui-selected, &.Mui-selected:hover': { backgroundColor: '#eaebfb' } },
        },
    },
    MuiTableCell: {
        styleOverrides: {
            root: {
                variants: [{
                    props: { size: 'small', padding: 'normal' },
                    style: {
                        padding: '6px 24px 6px 16px',
                        '&:last-child': { paddingRight: 16 },
                    },
                }],
            },
        },
    },
    MuiTablePagination: {
        defaultProps: {
            // Numbers without thousands separators
            labelDisplayedRows: ({ from, to, count }) => `${from}-${to} of ${count !== -1 ? count : `more than ${to}`}`,
        },
        styleOverrides: {
            toolbar: { minHeight: 52, paddingRight: 2 },
            selectLabel: ({ theme }) => ({ ...theme.typography.caption, margin: 0 }),
            displayedRows: ({ theme }) => ({ ...theme.typography.caption, margin: 0 }),
            input: { marginRight: 32, marginLeft: 8 },
            actions: { marginLeft: 20 },
        },
    },
};

const baseThemeObj = {
    palette,
    breakpoints: {
        values: { xs: 0, sm: 600, md: 960, lg: 1280, xl: 1920 },
    },
    components,
};

const disabledAnimationThemeObj = {
    ...baseThemeObj,
    transitions: {
        // So we have `transition: none;` everywhere
        create: () => 'none',
    },
    components: {
        ...components,
        MuiButtonBase: {
            // The properties to apply
            defaultProps: { disableRipple: true }, // No more ripple, on the whole application 💣!
        },
    },
};

const baseTheme = createTheme(baseThemeObj);
const disabledAnimationTheme = createTheme(disabledAnimationThemeObj);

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

const AppTheme = ({ disableAnimations, children }) => {
    const [{ mui, tss }] = useState(getCaches);
    return (
        <CacheProvider value={mui}>
            <TssCacheProvider value={tss}>
                <ThemeProvider theme={disableAnimations ? disabledAnimationTheme : baseTheme}>
                    {children}
                </ThemeProvider>
            </TssCacheProvider>
        </CacheProvider>
    );
};

AppTheme.propTypes = {
    disableAnimations: PropTypes.bool,
    children: PropTypes.node,
};

export default AppTheme;
