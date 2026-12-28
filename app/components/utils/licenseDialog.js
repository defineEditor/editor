/***********************************************************************************
 * This file is part of Visual Define-XML Editor. A program which allows to review  *
 * and edit XML files created using the CDISC Define-XML standard.                  *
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

import { useEffect, useState } from 'react';
import { makeStyles } from 'tss-react/mui';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import HeaderDialogTitle from 'components/utils/headerDialogTitle.js';

const useStyles = makeStyles()({
    text: {
        margin: 0,
        fontSize: '0.8rem',
        whiteSpace: 'pre-wrap',
        overflowWrap: 'anywhere',
    },
});

const texts = {
    editor: { title: 'GNU Affero General Public License', load: () => import('../../../LICENSE.txt?raw') },
    others: { title: 'Software of others in this application', load: () => import('../../../THIRD-PARTY-NOTICES.txt?raw') },
};

/** @param {{ name: 'editor' | 'others', onClose: () => void }} props */
const LicenseDialog = ({ name, onClose }) => {
    const { classes } = useStyles();
    const [text, setText] = useState('');
    const { title, load } = texts[name];

    useEffect(() => {
        let closed = false;
        load().then(module => { if (!closed) setText(module.default); });
        return () => { closed = true; };
    }, [load]);

    return (
        <Dialog open fullWidth maxWidth='md' onClose={onClose} aria-labelledby='license-dialog-title'>
            <HeaderDialogTitle id='license-dialog-title'>{title}</HeaderDialogTitle>
            <DialogContent tabIndex={0}>
                <pre className={classes.text}>{text}</pre>
            </DialogContent>
            <DialogActions>
                <Button onClick={onClose}>Close</Button>
            </DialogActions>
        </Dialog>
    );
};

export default LicenseDialog;
