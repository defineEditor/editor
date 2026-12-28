/***********************************************************************************
* This file is part of Visual Define-XML Editor. A program which allows to review  *
* and edit XML files created using the CDISC Define-XML standard.                  *
* Copyright (C) 2018, 2019 Dmitry Kolosov                                          *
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

// The parts of the toolbar above a table
import React from 'react';
import Grid from '@mui/material/Grid';
import Button from '@mui/material/Button';
import Fab from '@mui/material/Fab';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import RemoveRedEyeIcon from '@mui/icons-material/RemoveRedEye';
import { shortcutLabel } from 'platform';

export const searchStyles = {
    searchField: {
        marginTop: '0',
    },
    searchInput: {
        paddingTop: '9px',
        paddingBottom: '9px',
    },
};

const items = children => React.Children.toArray(children).map(child => <Grid key={child.key}>{child}</Grid>);

/** The buttons on the left and the children on the right */
export const TableToolbar = ({ buttons, children }) => (
    <div className='tableToolbar'>
        <Grid container spacing={2} sx={{
            justifyContent: 'space-between'
        }}>
            <Grid>
                {buttons}
            </Grid>
            <Grid style={{ paddingRight: '17px' }}>
                <Grid container spacing={2} sx={{
                    justifyContent: 'flex-end'
                }}>
                    {items(children)}
                </Grid>
            </Grid>
        </Grid>
    </div>
);

export const ButtonRow = ({ className, spacing = 2, sx, children }) => (
    <div role='group' className={`tableButtonGroup ${className}`}>
        <Grid container spacing={spacing} sx={sx}>
            {items(children)}
        </Grid>
    </div>
);

export const AddButton = ({ disabled, onClick }) => (
    <Button color='primary' variant='contained' disabled={disabled} onClick={onClick}>
        Add
    </Button>
);

export const DeleteButton = ({ disabled, onClick }) => (
    <Button color='secondary' onClick={onClick} disabled={disabled} variant='contained'>
        Delete
    </Button>
);

/** A round button with a tooltip */
export const ActionFab = ({ title, color = 'default', className, onClick, disabled, children }) => (
    <Tooltip title={title} placement='bottom' enterDelay={700}>
        <Fab size='small' color={color} onClick={onClick} className={className} disabled={disabled}>
            {children}
        </Fab>
    </Tooltip>
);

export const ColumnsButton = ({ onClick }) => (
    <Button variant="contained" onClick={onClick}>
        Columns
        <RemoveRedEyeIcon style={{ marginLeft: '7px' }}/>
    </Button>
);

/** Searches on Enter and on leaving the field. classes: with those of searchStyles */
export const SearchField = ({ inputRef, classes, value, onSearch }) => {
    const handleKeyDown = event => {
        if (event.keyCode === 13) {
            event.preventDefault();
            onSearch(event.target.value);
        }
    };
    return (
        <TextField
            variant='outlined'
            label='Search'
            placeholder={shortcutLabel('Ctrl+F')}
            inputRef={inputRef}
            className={classes.searchField}
            defaultValue={value}
            onKeyDown={handleKeyDown}
            onBlur={(event) => { onSearch(event.target.value); }}
            slotProps={{
                htmlInput: { className: classes.searchInput, spellCheck: 'false' },
                inputLabel: { shrink: true }
            }} />
    );
};
