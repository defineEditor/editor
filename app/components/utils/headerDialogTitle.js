/***********************************************************************************
* This file is part of Visual Define-XML Editor. A program which allows to review  *
* and edit XML files created using the CDISC Define-XML standard.                  *
* Copyright (C) 2026 Dmitry Kolosov                                                *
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
import DialogTitle from '@mui/material/DialogTitle';

// The coloured title bar of the dialogs
const useStyles = makeStyles()(theme => ({
    root: {
        backgroundColor: theme.palette.primary.main,
        color: theme.palette.primary.contrastText,
        fontWeight: theme.typography.fontWeightBold,
    },
    // Space below the bar
    spaced: {
        marginBottom: theme.spacing(2),
    },
    // Lower bar
    dense: {
        padding: theme.spacing(1, 3, 1, 2),
    },
}));

const HeaderDialogTitle = ({ spacing = 'spaced', className, ...props }) => {
    const { classes, cx } = useStyles();
    return <DialogTitle {...props} className={cx(classes.root, classes[spacing], className)}/>;
};

HeaderDialogTitle.propTypes = {
    spacing: PropTypes.oneOf(['spaced', 'dense', 'none']),
    className: PropTypes.string,
};

export default HeaderDialogTitle;
