/***********************************************************************************
* This file is part of Visual Define-XML Editor. A program which allows to review  *
* and edit XML files created using the CDISC Define-XML standard.                  *
* Copyright (C) 2018, 2019 Dmitry Kolosov                                          *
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
import { withStyles } from 'tss-react/mui';
import { connect } from 'react-redux';
import { shell, appInfo } from 'platform';
import Dialog from '@mui/material/Dialog';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogActions from '@mui/material/DialogActions';
import HeaderDialogTitle from 'components/utils/headerDialogTitle.js';
import FormControlLabel from '@mui/material/FormControlLabel';
import Checkbox from '@mui/material/Checkbox';
import Button from '@mui/material/Button';
import saveState from 'utils/saveState.js';
import {
    closeModal,
    updateSettings,
} from 'actions/index.js';

const styles = theme => ({
    dialog: {
        paddingBottom: theme.spacing(1),
        position: 'absolute',
        borderRadius: '10px',
        top: '40%',
        transform: 'translate(0%, calc(-50%+0.5px))',
        overflowX: 'auto',
        maxHeight: '85%',
        overflowY: 'auto',
    },
});

const mapDispatchToProps = dispatch => {
    return {
        closeModal: (updateObj) => dispatch(closeModal(updateObj)),
        updateSettings: (updateObj) => dispatch(updateSettings(updateObj)),
    };
};

class ConnectedModalInitialMessage extends React.Component {
    constructor (props) {
        super(props);
        this.state = {
            doNotShowAgain: false,
        };
    }

    onClose = () => {
        this.props.closeModal({ type: this.props.type });
        if (this.state.doNotShowAgain) {
            // if so, update the corresponding setting
            this.props.updateSettings({
                popUp: {
                    onStartUp: false,
                },
            });
            saveState();
        }
    }

    openLink = (event) => {
        event.preventDefault();
        shell.openExternal('http://defineeditor.com/downloads');
    }

    render () {
        const { classes } = this.props;
        const version = appInfo.version;
        const releaseNotesLink = 'http://defineeditor.com/releases/#version-' + version.replace('.', '-');

        return (
            <Dialog
                aria-labelledby="alert-dialog-title"
                aria-describedby="alert-dialog-description"
                open
                slotProps={{
                    paper: { className: classes.dialog }
                }}>
                <HeaderDialogTitle id="alert-dialog-title">
                    Visual Define-XML Editor
                </HeaderDialogTitle>
                <DialogContent>
                    <DialogContentText id="alert-dialog-description">
                        {`You are using Visual Define-XML Editor version ${version}.`}
                        <br/>
                        See&nbsp;
                        <a onClick={this.openLink} href={releaseNotesLink}>
                            release notes
                        </a> for the list of changes.
                        <br/>
                        Check&nbsp;
                        <a onClick={this.openLink} href='http://defineeditor.com/downloads'>
                            defineeditor.com/downloads
                        </a>
                        &nbsp;for the latest available version.
                    </DialogContentText>
                    <FormControlLabel
                        control={
                            <Checkbox
                                checked={this.state.doNotShowAgain}
                                onChange={() => { this.setState({ doNotShowAgain: !this.state.doNotShowAgain }); }}
                                color='primary'
                                value='doNotShowAgain'
                            />
                        }
                        label="Do not show again"
                    />
                </DialogContent>
                <DialogActions>
                    <Button onClick={this.onClose} color="primary" autoFocus>
                        Close
                    </Button>
                </DialogActions>
            </Dialog>
        );
    }
}

ConnectedModalInitialMessage.propTypes = {
    classes: PropTypes.object.isRequired,
    closeModal: PropTypes.func.isRequired,
    type: PropTypes.string.isRequired,
};

const ModalInitialMessage = connect(undefined, mapDispatchToProps)(ConnectedModalInitialMessage);
export default withStyles(ModalInitialMessage, styles);
