/***********************************************************************************
 * This file is part of Visual Define-XML Editor. A program which allows to review  *
 * and edit XML files created using the CDISC Define-XML standard.                  *
 * Copyright (C) 2021 Dmitry Kolosov                                                *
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
import { makeStyles } from 'tss-react/mui';
import Switch from '@mui/material/Switch';
import Grid from '@mui/material/Grid';
import Typography from '@mui/material/Typography';
import FormGroup from '@mui/material/FormGroup';
import TextField from '@mui/material/TextField';
import FormControlLabel from '@mui/material/FormControlLabel';
import Button from '@mui/material/Button';
import Visibility from '@mui/icons-material/Visibility';
import VisibilityOff from '@mui/icons-material/VisibilityOff';
import FolderOpen from '@mui/icons-material/FolderOpen';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import InternalHelp from 'components/utils/internalHelp.js';

const useStyles = makeStyles()((theme) => ({
    adorementIcon: {
        outline: 'none'
    },
    switch: {
    },
    location: {
        width: '90%',
        margin: theme.spacing(1)
    },
    textFieldShort: {
        width: 300,
        margin: theme.spacing(1)
    },
    textFieldNumber: {
        width: 200,
        margin: theme.spacing(1)
    },
    actionButton: {
        marginRight: theme.spacing(3)
    },
    indented: {
        padding: theme.spacing(1)
    },
}));

const Editor = (props) => {
    const { classes } = useStyles();

    return (
        <React.Fragment>
            <Typography variant="h4" gutterBottom align="left" color='textSecondary'>
                Other settings
                <InternalHelp helpId='SETTINGS_OTHER'/>
            </Typography>
            <Grid container>
                <Grid size={12}>
                    <Typography variant="h6" gutterBottom align="left" color='textSecondary'>
                        CDISC Library
                    </Typography>
                </Grid>
                <Grid size={12}>
                    <FormGroup>
                        <FormControlLabel
                            control={
                                <Switch
                                    checked={props.state.settings.cdiscLibrary.enableCdiscLibrary}
                                    onChange={props.handleChange('cdiscLibrary', 'enableCdiscLibrary')}
                                    color='primary'
                                    className={classes.switch}
                                />
                            }
                            label='Enable CDISC Library'
                        />
                        <FormControlLabel
                            control={
                                <Switch
                                    checked={props.state.settings.cdiscLibrary.checkForCLUpdates}
                                    onChange={props.handleChange('cdiscLibrary', 'checkForCLUpdates')}
                                    color='primary'
                                    disabled={props.state.settings.cdiscLibrary.enableCdiscLibrary === false}
                                    className={classes.switch}
                                />
                            }
                            label='Check for CDISC Library updates'
                        />
                        <FormControlLabel
                            control={
                                <Switch
                                    checked={props.state.settings.cdiscLibrary.useCdiscLibraryForCt}
                                    onChange={props.handleChange('cdiscLibrary', 'useCdiscLibraryForCt')}
                                    color='primary'
                                    disabled={props.state.settings.cdiscLibrary.enableCdiscLibrary === false}
                                    className={classes.switch}
                                />
                            }
                            label='Use CDISC Library to download CT instead of NCI ftp site'
                        />
                    </FormGroup>
                </Grid>
                <Grid size={12}>
                    <TextField
                        label='API Key'
                        disabled={!props.state.settings.cdiscLibrary.enableCdiscLibrary}
                        value={props.state.settings.cdiscLibrary.apiKey}
                        onChange={props.handleChange('cdiscLibrary', 'apiKey')}
                        type={props.state.showEncryptedValue ? 'text' : 'password'}
                        helperText='CDISC Library Primary API Key, stored in the system keychain'
                        className={classes.textFieldShort}
                        slotProps={{
                            input: {
                                startAdornment: (
                                    <InputAdornment position="start">
                                        <IconButton
                                            aria-label="Toggle apiKey visibility"
                                            onClick={props.handleClickShowEncyptedValue}
                                            className={classes.adorementIcon}>
                                            {props.state.showEncryptedValue ? <Visibility /> : <VisibilityOff />}
                                        </IconButton>
                                    </InputAdornment>
                                )
                            }
                        }}
                    />
                </Grid>
                <Grid size={12}>
                    <TextField
                        label='Base URL'
                        disabled={!props.state.settings.cdiscLibrary.enableCdiscLibrary}
                        value={props.state.settings.cdiscLibrary.baseUrl}
                        onChange={props.handleChange('cdiscLibrary', 'baseUrl')}
                        helperText='CDISC Library API base URL'
                        className={classes.textFieldShort}
                    />
                </Grid>
                <Grid size={12}>
                    <Button
                        variant='contained'
                        disabled={!props.state.settings.cdiscLibrary.enableCdiscLibrary}
                        onClick={props.checkCdiscLibraryConnection}
                        className={classes.actionButton}>
                        Check connection
                    </Button>
                    <Button
                        variant='contained'
                        disabled={!props.state.settings.cdiscLibrary.enableCdiscLibrary}
                        onClick={props.cleanCdiscLibraryCache}
                        className={classes.actionButton}>
                        Clean cache
                    </Button>
                </Grid>
            </Grid>
            <Grid className={classes.indented}>
                <Grid container>
                    <Grid size={12}>
                        <Typography variant="h5" gutterBottom align="left" color='textSecondary'>
                            Backups
                        </Typography>
                    </Grid>
                    <Grid size={12}>
                        <FormGroup>
                            <FormControlLabel
                                control={
                                    <Switch
                                        checked={props.state.settings.backup.backupControlledTerminology}
                                        onChange={props.handleChange('backup', 'backupControlledTerminology')}
                                        color='primary'
                                        className={classes.switch}
                                    />
                                }
                                label='Backup Controlled Terminology'
                            />
                        </FormGroup>
                    </Grid>
                    <Grid size={12}>
                        <FormGroup>
                            <FormControlLabel
                                control={
                                    <Switch
                                        checked={props.state.settings.backup.enableBackup}
                                        onChange={props.handleChange('backup', 'enableBackup')}
                                        color='primary'
                                        className={classes.switch}
                                    />
                                }
                                label='Enable Automatic Backups'
                            />
                        </FormGroup>
                    </Grid>
                    <Grid size={12}>
                        <TextField
                            label="Backup Folder"
                            value={props.state.settings.backup.backupFolder}
                            disabled={true}
                            className={classes.location}
                            slotProps={{
                                input: {
                                    startAdornment: (
                                        <InputAdornment position="start">
                                            <IconButton
                                                color="default"
                                                disabled={!props.state.settings.backup.enableBackup}
                                                onClick={() => { props.selectLocation('backup'); }}
                                                className={classes.adorementIcon}>
                                                <FolderOpen />
                                            </IconButton>
                                        </InputAdornment>
                                    )
                                }
                            }}
                        />
                    </Grid>
                    <Grid>
                        <TextField
                            label='Backup interval (days)'
                            type='number'
                            disabled={!props.state.settings.backup.enableBackup}
                            value={props.state.settings.backup.backupInterval}
                            onChange={props.handleChange('backup', 'backupInterval')}
                            helperText='Number of days between which backups are performed'
                            className={classes.textFieldNumber}
                        />
                    </Grid>
                    <Grid>
                        <TextField
                            label='Number of Backups'
                            type='number'
                            disabled={!props.state.settings.backup.enableBackup}
                            value={props.state.settings.backup.numBackups}
                            onChange={props.handleChange('backup', 'numBackups')}
                            helperText='Number of backup copies stored'
                            className={classes.textFieldNumber}
                        />
                    </Grid>
                    <Grid size={12}>
                        <Button
                            variant='contained'
                            onClick={props.makeBackup}
                            className={classes.actionButton}>
                            Make backup
                        </Button>
                        <Button
                            variant='contained'
                            onClick={props.loadBackup}
                            className={classes.actionButton}>
                            Load backup
                        </Button>
                    </Grid>
                </Grid>
            </Grid>
        </React.Fragment>
    );
};

export default Editor;
