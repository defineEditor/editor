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
import { connect } from 'react-redux';
import { withStyles } from 'tss-react/mui';
import Box from '@mui/material/Box';
import Snackbar from '@mui/material/Snackbar';
import SnackbarContent from '@mui/material/SnackbarContent';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ErrorIcon from '@mui/icons-material/Error';
import InfoIcon from '@mui/icons-material/Info';
import WarningIcon from '@mui/icons-material/Warning';
import CheekyText from 'components/utils/cheekyText.js';
import { savedTexts } from 'constants/cheekyTexts.js';
import {
    closeSnackbar,
} from 'actions/index.js';

const styles = theme => ({
    message: {
        display: 'flex',
        alignItems: 'center',
    },
    snackbar: {
        marginBottom: theme.spacing(2),
    },
    success: {
        backgroundColor: theme.vars.palette.success.main,
        color: theme.vars.palette.success.contrastText,
    },
    error: {
        backgroundColor: theme.vars.palette.error.main,
        color: theme.vars.palette.error.contrastText,
    },
    info: {
        backgroundColor: theme.vars.palette.primary.main,
        color: theme.vars.palette.primary.contrastText,
    },
    warning: {
        backgroundColor: theme.vars.palette.warning.main,
        color: theme.vars.palette.warning.contrastText,
    },
    icon: {
        fontSize: 20,
        marginRight: theme.spacing(1),
    },
});

const mapDispatchToProps = dispatch => {
    return {
        closeSnackbar: () => dispatch(closeSnackbar()),
    };
};

const mapStateToProps = state => {
    return {
        snackbar: state.present.ui.snackbar,
    };
};

const variantIcon = {
    success: CheckCircleIcon,
    warning: WarningIcon,
    error: ErrorIcon,
    info: InfoIcon,
};

class ConnectedSnackbarRoot extends React.Component {
    render () {
        if (!this.props.snackbar.type) {
            return null;
        } else {
            const { snackbar, classes } = this.props;
            const duration = snackbar.props.duration || 3000;
            const Icon = variantIcon[snackbar.type];
            return (
                <Snackbar
                    anchorOrigin={{
                        vertical: 'bottom',
                        horizontal: 'center',
                    }}
                    open
                    autoHideDuration={duration}
                    onClose={this.props.closeSnackbar}
                    className={classes.snackbar}
                >
                    <SnackbarContent
                        message={
                            <span id="client-snackbar" className={classes.message}>
                                <Icon className={classes.icon} />
                                {snackbar.message}
                                {snackbar.type === 'success' && (
                                    <Box component='span' sx={{ ml: 1.5, fontStyle: 'italic', '&:empty': { display: 'none' } }}>
                                        <CheekyText key={snackbar.message} texts={savedTexts}/>
                                    </Box>
                                )}
                            </span>
                        }
                        className={classes[snackbar.type]}
                    />
                </Snackbar>
            );
        }
    }
}

const SnackbarRoot = connect(mapStateToProps, mapDispatchToProps)(ConnectedSnackbarRoot);
export default withStyles(SnackbarRoot, styles);
