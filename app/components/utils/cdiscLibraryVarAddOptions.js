/***********************************************************************************
* This file is part of Visual Define-XML Editor. A program which allows to review  *
* and edit XML files created using the CDISC Define-XML standard.                  *
* Copyright (C) 2019 Dmitry Kolosov                                                *
*                                                                                  *
* Visual Define-XML Editor is free software: you can redistribute it and/or modify *
* it under the terms of version 3 of the GNU Affero General Public License         *
*                                                                                  *
* Visual Define-XML Editor is distributed in the hope that it will be useful,      *
* but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY   *
* or FITNESS FOR A PARTICULAR PURPOSE. See the GNU Affero General Public License   *
* version 3 (http://www.gnu.org/licenses/agpl-3.0.txt) for more details.           *
***********************************************************************************/

import React from 'react';
import PropTypes from 'prop-types';
import { makeStyles } from 'tss-react/mui';
import FormControl from '@mui/material/FormControl';
import FormGroup from '@mui/material/FormGroup';
import FormControlLabel from '@mui/material/FormControlLabel';
import Switch from '@mui/material/Switch';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogContent from '@mui/material/DialogContent';
import HeaderDialogTitle from 'components/utils/headerDialogTitle.js';
import Grid from '@mui/material/Grid';

const getStyles = makeStyles()(theme => ({
    dialog: {
        paddingBottom: theme.spacing(1),
        position: 'absolute',
        borderRadius: '10px',
        border: '2px solid',
        borderColor: 'primary',
        top: '10%',
        transform: 'translate(0%, calc(-10%+0.5px))',
        overflowX: 'auto',
        maxHeight: '85%',
        overflowY: 'auto',
        width: '400px',
    },
}));

const CdiscLibraryVarAddOptions = (props) => {
    const { classes } = getStyles();
    const [open, setOpen] = React.useState(false);
    const { copyCodelist, addOrigin, saveNote, addExisting, addRole } = props.options;

    const handleClick = (option) => (event) => {
        props.toggleOption(option);
    };

    const handleOpen = event => {
        setOpen(true);
    };

    const handleClose = event => {
        setOpen(false);
    };

    return (
        <React.Fragment>
            <Button size='medium' variant='contained' key='optButton' onClick={handleOpen}>
                Options
            </Button>
            <Dialog
                open={open}
                onClose={handleClose}
                slotProps={{
                    paper: { className: classes.dialog }
                }}
            >
                <HeaderDialogTitle>
                    Options
                </HeaderDialogTitle>
                <DialogContent>
                    <Grid container spacing={0}>
                        <Grid size={12}>
                            <FormControl component="fieldset">
                                <FormGroup>
                                    <FormControlLabel
                                        key='existing'
                                        control={
                                            <Switch
                                                checked={addExisting}
                                                onChange={handleClick('addExisting')}
                                                value={addExisting}
                                                color='primary'
                                            />
                                        }
                                        label='Allow to add existing variables'
                                    />
                                    <FormControlLabel
                                        key='codeList'
                                        control={
                                            <Switch
                                                checked={copyCodelist}
                                                onChange={handleClick('copyCodelist')}
                                                value={copyCodelist}
                                                color='primary'
                                            />
                                        }
                                        label='Add codelists'
                                    />
                                    <FormControlLabel
                                        key='origin'
                                        control={
                                            <Switch
                                                checked={addOrigin}
                                                onChange={handleClick('addOrigin')}
                                                value={addOrigin}
                                                color='primary'
                                            />
                                        }
                                        label='Add predeccessor origin where possible'
                                    />
                                    <FormControlLabel
                                        key='comment'
                                        control={
                                            <Switch
                                                checked={saveNote}
                                                onChange={handleClick('saveNote')}
                                                value={saveNote}
                                                color='primary'
                                            />
                                        }
                                        label='Save CDISC description as programming note'
                                    />
                                    <FormControlLabel
                                        key='role'
                                        control={
                                            <Switch
                                                checked={addRole}
                                                onChange={handleClick('addRole')}
                                                value={addRole}
                                                color='primary'
                                            />
                                        }
                                        label='Add role attribute'
                                    />
                                </FormGroup>
                            </FormControl>
                        </Grid>
                    </Grid>
                </DialogContent>
            </Dialog>
        </React.Fragment>
    );
};

CdiscLibraryVarAddOptions.propTypes = {
    options: PropTypes.object.isRequired,
    toggleOption: PropTypes.func.isRequired,
};

export default CdiscLibraryVarAddOptions;
