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

import React, { useState, useEffect } from 'react';
import { ipcRenderer } from 'platform';
import { makeStyles } from 'tss-react/mui';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import Grid from '@mui/material/Grid';
import Divider from '@mui/material/Divider';
import InputBase from '@mui/material/InputBase';
import PreviousIcon from '@mui/icons-material/KeyboardArrowDown';
import NextIcon from '@mui/icons-material/KeyboardArrowUp';
import MatchCaseIcon from '@mui/icons-material/TextFormat';
import ClearIcon from '@mui/icons-material/Clear';
import AppTheme from 'core/theme.js';

const getStyles = makeStyles()(theme => ({
    button: {
        marginLeft: theme.spacing(2),
    },
    grid: {
        height: '50px',
        position: 'fixed',
        width: '480px',
        borderRadius: '15px',
    },
    normal: {
        backgroundColor: 'var(--mui-palette-background-paper)',
        border: '1px solid var(--mui-palette-divider)',
    },
    noMatch: {
        backgroundColor: '#ff6347',
        border: '2px solid #ff6347',
    },
    input: {
        marginLeft: theme.spacing(1),
        width: 200,
    },
    count: {
        width: 50,
        textAlign: 'center',
        color: 'var(--mui-palette-text-secondary)',
        fontFamily: "'JetBrains Mono Variable', monospace",
        fontSize: 'large',
        marginLeft: theme.spacing(1),
        marginRight: theme.spacing(1),
    },
}));

const FindInPage = (props) => {
    const { classes, cx } = getStyles();
    const [result, setResult] = useState({});
    const [text, setText] = useState('');
    const [options, setOptions] = useState({
        matchCase: false,
    });

    const onKeyDown = (event, searchText) => {
        if (event.keyCode === 27) {
            ipcRenderer.send('closeFindInPage');
        } else if (event.keyCode === 13) {
            // Coming from onKeyDown event
            if (text === '') {
                if (result.matches > 0) {
                    ipcRenderer.send('findInPageClear');
                }
                setResult({});
            } else {
                if (result === undefined || result.matches === undefined) {
                    ipcRenderer.send('findInPageNext', { text, options: { ...options } });
                } else {
                    ipcRenderer.send('findInPageNext', { text, options: { ...options, findNext: true } });
                }
            }
        } else if (typeof searchText === 'string') {
            // Coming from onHandleChange event
            if (searchText.length < 2) {
                if (result.matches > 0) {
                    ipcRenderer.send('findInPageClear');
                    setResult({});
                }
            } else {
                ipcRenderer.send('findInPageNext', { text: searchText, options: { ...options } });
            }
        }
    };

    const goTo = (forward) => () => {
        if (text !== '') {
            ipcRenderer.send('findInPageNext', { text, options: { ...options, forward } });
        }
    };

    const handleOption = (option) => (event) => {
        const newOptions = { ...options, [option]: !options[option] };
        setOptions(newOptions);
        // Search again, if something is being searched for
        if (text !== '' && result.matches !== undefined) {
            ipcRenderer.send('findInPageNext', { text, options: newOptions });
        }
    };

    useEffect(() => {
        const onFoundInPage = (event, result) => {
            setResult(result);
        };

        ipcRenderer.on('foundInPage', onFoundInPage);

        return function cleanup () {
            ipcRenderer.removeListener('foundInPage', onFoundInPage);
        };
    });

    const close = () => {
        ipcRenderer.send('closeFindInPage');
    };

    const handleChange = (event) => {
        setText(event.target.value);
        onKeyDown(event, event.target.value);
    };

    return (
        <Grid
            container
            className={cx(classes.grid, result.matches === 0 && text.length > 0 ? classes.noMatch : classes.normal)}
            sx={{
                alignItems: 'center'
            }}
        >
            <InputBase
                placeholder='Search'
                autoFocus
                onKeyDown={onKeyDown}
                onChange={handleChange}
                className={classes.input}
                inputProps={{ spellCheck: 'false' }}
            />
            <Divider orientation='vertical' flexItem />
            <Grid className={classes.count}>
                { result.matches > 0 &&
                    result.activeMatchOrdinal + '/' + result.matches
                }
            </Grid>
            <Divider orientation='vertical' flexItem />
            <Tooltip title='Match Case' placement='right' enterDelay={500}>
                <IconButton
                    color={options.matchCase ? 'primary' : 'default'}
                    onClick={handleOption('matchCase')}>
                    <MatchCaseIcon />
                </IconButton>
            </Tooltip>
            <Divider orientation='vertical' flexItem />
            <IconButton color="default" onClick={goTo(true)}>
                <PreviousIcon />
            </IconButton>
            <IconButton color="default" onClick={goTo(false)}>
                <NextIcon />
            </IconButton>
            <IconButton color="default" onClick={close}>
                <ClearIcon />
            </IconButton>
        </Grid>
    );
};

// The find bar has a root of its own, outside of the application's theme
const ThemedFindInPage = () => (
    <AppTheme>
        <FindInPage />
    </AppTheme>
);

export default ThemedFindInPage;
