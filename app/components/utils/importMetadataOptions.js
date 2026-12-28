/***********************************************************************************
* This file is part of Visual Define-XML Editor. A program which allows to review  *
* and edit XML files created using the CDISC Define-XML standard.                  *
* Copyright (C) 2020 Dmitry Kolosov                                                *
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
import { useSelector, useDispatch } from 'react-redux';
import { makeStyles } from 'tss-react/mui';
import FormControl from '@mui/material/FormControl';
import FormGroup from '@mui/material/FormGroup';
import FormControlLabel from '@mui/material/FormControlLabel';
import TuneIcon from '@mui/icons-material/Tune';
import Switch from '@mui/material/Switch';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import Dialog from '@mui/material/Dialog';
import DialogContent from '@mui/material/DialogContent';
import HeaderDialogTitle from 'components/utils/headerDialogTitle.js';
import DialogActions from '@mui/material/DialogActions';
import Button from '@mui/material/Button';
import Grid from '@mui/material/Grid';
import {
    updateMainUi,
} from 'actions/index.js';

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
        width: '500px',
    },
    clipboardIcon: {
        color: '#E0E0E0',
        marginLeft: theme.spacing(1),
    },
}));

const ImportMetadataOptions = (props) => {
    const dispatch = useDispatch();
    const { classes } = getStyles();
    const [open, setOpen] = React.useState(false);
    const options = useSelector(state => state.present.ui.main.metadataImportOptions);
    const { ignoreBlanks, removeMissingCodedValues, removeMissingAnalysisResults, trimValues } = options;

    const toggleOption = (option) => (event) => {
        dispatch(updateMainUi({
            metadataImportOptions: {
                ...options,
                [option]: !options[option]
            }
        }));
    };

    const handleOpen = event => {
        setOpen(true);
    };

    const handleClose = event => {
        setOpen(false);
    };

    return (
        <React.Fragment>
            <Tooltip
                title='Import options'
                placement='bottom'
                enterDelay={700}
            >
                <IconButton onClick={handleOpen} className={classes.clipboardIcon}>
                    <TuneIcon/>
                </IconButton>
            </Tooltip>
            <Dialog
                open={open}
                onClose={handleClose}
                slotProps={{
                    paper: { className: classes.dialog }
                }}
            >
                <HeaderDialogTitle>
                    Metadata Import Options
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
                                                checked={ignoreBlanks}
                                                onChange={toggleOption('ignoreBlanks')}
                                                value={ignoreBlanks}
                                                color='primary'
                                            />
                                        }
                                        label='Ignore Blank Values'
                                    />
                                    <FormControlLabel
                                        key='trimValues'
                                        control={
                                            <Switch
                                                checked={trimValues}
                                                onChange={toggleOption('trimValues')}
                                                value={trimValues}
                                                color='primary'
                                            />
                                        }
                                        label='Remove leading and trailing spaces from values'
                                    />
                                    <FormControlLabel
                                        key='codeList'
                                        control={
                                            <Switch
                                                checked={removeMissingCodedValues}
                                                onChange={toggleOption('removeMissingCodedValues')}
                                                value={removeMissingCodedValues}
                                                color='primary'
                                            />
                                        }
                                        label='Remove coded values not listed in the import'
                                    />
                                    <FormControlLabel
                                        key='codeList'
                                        control={
                                            <Switch
                                                checked={removeMissingAnalysisResults}
                                                onChange={toggleOption('removeMissingAnalysisResults')}
                                                value={removeMissingAnalysisResults}
                                                color='primary'
                                            />
                                        }
                                        label='Remove analysis results not listed in the import'
                                    />
                                </FormGroup>
                            </FormControl>
                        </Grid>
                    </Grid>
                </DialogContent>
                <DialogActions>
                    <Button onClick={handleClose} color="primary">
                        OK
                    </Button>
                </DialogActions>
            </Dialog>
        </React.Fragment>
    );
};

export default ImportMetadataOptions;
