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
import {
    changeTab,
    closeModal,
    selectGroup,
} from 'actions/index.js';

const styles = theme => ({
    dialog: {
        position: 'absolute',
        top: '40%',
        maxHeight: '60%',
        width: '40%',
        overflowX: 'auto',
        overflowY: 'auto',
        paddingBottom: theme.spacing(1),
        margin: '0 auto',
        borderRadius: '10px',
        border: '2px solid',
        borderColor: 'primary',
    },
});

// Redux functions
const mapDispatchToProps = dispatch => {
    return {
        changeTab: updateObj => dispatch(changeTab(updateObj)),
        closeModal: (updateObj) => dispatch(closeModal(updateObj)),
        selectGroup: (updateObj) => dispatch(selectGroup(updateObj)),
    };
};

class ConnectedModalConfirmChange extends React.Component {
    onContinue = () => {
        // Change must be called after the current Define-XML is saved
        this.props.closeModal(this.props.type);
        if (this.props.changeType === 'CHANGETAB') {
            this.props.changeTab(JSON.parse(this.props.updateObj));
        } else if (this.props.changeType === 'SELECTGROUP') {
            this.props.selectGroup(JSON.parse(this.props.updateObj));
        }
    }

    onCancel = () => {
        this.props.closeModal(this.props.type);
    }

    onKeyDown = (event) => {
        if (event.key === 'Escape' || event.keyCode === 27) {
            this.onCancel();
        }
    }

    render () {
        const { classes } = this.props;
        let title;
        switch (this.props.changeType) {
            case 'CHANGETAB':
                title = 'Confirm Tab Change';
                break;
            case 'SELECTGROUP':
                title = 'Confirm Group Change';
                break;
        }

        return (
            <Dialog
                aria-labelledby="alert-dialog-title"
                aria-describedby="alert-dialog-description"
                open
                fullWidth
                maxWidth={false}
                onKeyDown={this.onKeyDown}
                tabIndex='0'
                slotProps={{
                    paper: { className: classes.dialog }
                }}>
                <HeaderDialogTitle id="alert-dialog-title">
                    {title}
                </HeaderDialogTitle>
                <DialogContent>
                    <DialogContentText id="alert-dialog-description">
                        You have an opened editor. By continuing all of the unsaved changes will be lost.
                    </DialogContentText>
                </DialogContent>
                <DialogActions>
                    <Button onClick={this.onContinue} color="primary">
                        Continue
                    </Button>
                    <Button onClick={this.onCancel} color="primary">
                        Cancel
                    </Button>
                </DialogActions>
            </Dialog>
        );
    }
}

ConnectedModalConfirmChange.propTypes = {
    classes: PropTypes.object.isRequired,
    changeTab: PropTypes.func.isRequired,
    closeModal: PropTypes.func.isRequired,
    selectGroup: PropTypes.func.isRequired,
    changeType: PropTypes.string.isRequired,
    type: PropTypes.string.isRequired,
};

const ModalConfirmChange = connect(undefined, mapDispatchToProps)(ConnectedModalConfirmChange);
export default withStyles(ModalConfirmChange, styles);
