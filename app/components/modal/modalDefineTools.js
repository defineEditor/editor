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
import { makeStyles } from 'tss-react/mui';
import { useSelector, useDispatch } from 'react-redux';
import { ipcRenderer } from 'platform';
import Dialog from '@mui/material/Dialog';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import HeaderDialogTitle from 'components/utils/headerDialogTitle.js';
import Button from '@mui/material/Button';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemText from '@mui/material/ListItemText';
import ListItemIcon from '@mui/material/ListItemIcon';
import OpenInBrowser from '@mui/icons-material/OpenInBrowser';
import LeakRemove from '@mui/icons-material/LeakRemove';
import { getUpdatedDefineBeforeSave } from 'utils/getUpdatedDefineBeforeSave.js';
import {
    closeModal,
    openModal,
} from 'actions/index.js';

const getStyles = makeStyles()(theme => ({
    dialog: {
        position: 'absolute',
        top: '15%',
        maxWidth: 700,
        height: '60%',
        width: '35%',
        overflowX: 'auto',
        overflowY: 'auto',
        margin: '0 auto',
        borderRadius: '10px',
        border: '2px solid',
        borderColor: 'primary',
        display: 'flex',
    },
    content: {
        padding: 0,
        '.MuiDialogTitle-root + &': { paddingTop: 0 },
        display: 'flex',
    },
    list: {
        width: '100%',
    },
}));

const ModalDefineTools = (props) => {
    const dispatch = useDispatch();
    let { classes } = getStyles();
    let odm = useSelector(state => state.present.odm);
    const pathToDefine = useSelector(state => {
        const define = state.present.defines.byId[state.present.odm.defineId];
        return define && define.pathToFile;
    });

    const onClose = () => {
        dispatch(closeModal({ type: props.type }));
    };

    const openWithStylesheet = (event) => {
        const updatedOdm = getUpdatedDefineBeforeSave(odm);
        ipcRenderer.send('openWithStylesheet', updatedOdm.odm, pathToDefine);
        onClose();
    };

    const openRemoveDuplicate = (event, type) => {
        dispatch(openModal({ type: 'REMOVE_DUPLICATES', props: { itemType: type } }));
        onClose();
    };

    const onKeyDown = (event) => {
        if (event.key === 'Escape' || event.keyCode === 27) {
            onClose();
        }
    };

    return (
        <Dialog
            open
            onKeyDown={onKeyDown}
            tabIndex='0'
            slotProps={{
                paper: { className: classes.dialog }
            }}>
            <HeaderDialogTitle spacing='dense'>
                Tools
            </HeaderDialogTitle>
            <DialogContent className={classes.content}>
                <List className={classes.list}>
                    <ListItemButton key='stylesheetview' onClick={openWithStylesheet}>
                        <ListItemIcon>
                            <OpenInBrowser/>
                        </ListItemIcon>
                        <ListItemText primary='View with stylesheet' secondary='Render current Define-XML in a browser using a default stylesheet.'/>
                    </ListItemButton>
                    <ListItemButton key='removeDuplicateComments' onClick={(event) => { openRemoveDuplicate(event, 'Comment'); }}>
                        <ListItemIcon>
                            <LeakRemove/>
                        </ListItemIcon>
                        <ListItemText primary='Remove Duplicate Comments' secondary='In Define-XML multiple items can reference the same comment. This functionality will find all repeating comments and unite them into one.'/>
                    </ListItemButton>
                    <ListItemButton key='removeDuplicateMethods' onClick={(event) => { openRemoveDuplicate(event, 'Method'); }}>
                        <ListItemIcon>
                            <LeakRemove/>
                        </ListItemIcon>
                        <ListItemText primary='Remove Duplicate Methods' secondary='In Define-XML multiple variables can reference the same method. This functionality will find all repeating methods and unite them into one.'/>
                    </ListItemButton>
                </List>
            </DialogContent>
            <DialogActions>
                <Button onClick={onClose} color="primary">
                    Close
                </Button>
            </DialogActions>
        </Dialog>
    );
};

ModalDefineTools.propTypes = {
    type: PropTypes.string.isRequired,
};

export default ModalDefineTools;
