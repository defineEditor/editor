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
import Dialog from '@mui/material/Dialog';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogActions from '@mui/material/DialogActions';
import HeaderDialogTitle from 'components/utils/headerDialogTitle.js';
import Button from '@mui/material/Button';
import { openDB, deleteDB } from 'idb';
import { updateSettings, closeModal } from 'actions/index.js';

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
        updateSettings: updateObj => dispatch(updateSettings(updateObj)),
    };
};

class ConnectedModalCleanCdiscLibraryCache extends React.Component {
    constructor (props) {
        super(props);

        this.state = {
            info: { endpointsCount: null },
        };
    }

    componentDidMount () {
        this.getInfo();
    }

    getInfo = async () => {
        let info = {};

        const db = await openDB('cdiscLibrary-store', 1, {
            upgrade (db) {
                // Create a store of objects
                db.createObjectStore('cdiscLibrary', {});
            },
        });

        info.endpointsCount = await db.count('cdiscLibrary');

        this.setState({ info });
    }

    onDelete = async () => {
        this.props.closeModal({ type: this.props.type });
        await deleteDB('cdiscLibrary-store');
    }

    onCancel = () => {
        this.props.closeModal({ type: this.props.type });
    }

    onKeyDown = (event) => {
        if (event.key === 'Escape' || event.keyCode === 27) {
            this.onCancel();
        } else if (event.ctrlKey && (event.keyCode === 83)) {
            this.onDelete();
        }
    }

    render () {
        const { classes } = this.props;

        return (
            <Dialog
                aria-labelledby="alert-dialog-title"
                aria-describedby="alert-dialog-description"
                open
                onKeyDown={this.onKeyDown}
                tabIndex='0'
                slotProps={{
                    paper: { className: classes.dialog }
                }}>
                <HeaderDialogTitle id="alert-dialog-title">
                    Clean CDISC Library cache
                </HeaderDialogTitle>
                <DialogContent>
                    <DialogContentText id="alert-dialog-description">
                        { this.state.info.endpointsCount > 0 && (
                            `You have ${this.state.info.endpointsCount} endpoints saved in your cache. Are you sure you want to delete them?`
                        )}
                        { this.state.info.endpointsCount <= 0 && (
                            'There are no saved endpoints.'
                        )}
                    </DialogContentText>
                </DialogContent>
                <DialogActions>
                    <Button
                        onClick={this.onDelete}
                        color="secondary"
                        disabled={this.state.info.endpointsCount <= 0}
                    >
                        Delete
                    </Button>
                    <Button onClick={this.onCancel} color="default">
                        Cancel
                    </Button>
                </DialogActions>
            </Dialog>
        );
    }
}

ConnectedModalCleanCdiscLibraryCache.propTypes = {
    classes: PropTypes.object.isRequired,
    updateSettings: PropTypes.func.isRequired,
    closeModal: PropTypes.func.isRequired,
    type: PropTypes.string.isRequired,
};

const ModalCleanCdiscLibraryCache = connect(undefined, mapDispatchToProps)(ConnectedModalCleanCdiscLibraryCache);
export default withStyles(ModalCleanCdiscLibraryCache, styles);
