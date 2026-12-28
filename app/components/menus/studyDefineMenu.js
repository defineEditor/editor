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
import { ipcRenderer } from 'platform';
import { useDispatch } from 'react-redux';
import IconButton from '@mui/material/IconButton';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import OpenInBrowserIcon from '@mui/icons-material/OpenInBrowser';
import ReplaceIcon from '@mui/icons-material/Cached';
import DeleteIcon from '@mui/icons-material/Delete';
import MenuIcon from '@mui/icons-material/MoreVert';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import {
    openModal,
    toggleAddDefineForm
} from 'actions/index.js';

const StudyDefineMenu = (props) => {
    const dispatch = useDispatch();
    const [anchorEl, setAnchorEl] = React.useState(null);

    const handleClose = () => {
        setAnchorEl(null);
    };

    const handleOpen = event => {
        setAnchorEl(event.currentTarget);
    };

    const handleDelete = () => {
        dispatch(openModal({
            type: 'DELETE_DEFINE',
            props: {
                studyId: props.studyId,
                defineId: props.defineId,
            }
        }));
        handleClose();
        props.onClose();
    };

    const handleReplace = () => {
        dispatch(toggleAddDefineForm({ studyId: props.studyId, defineId: props.defineId }));
        handleClose();
        props.onClose();
    };

    const handleReview = () => {
        ipcRenderer.send('openDefineInNewWindow', {
            defineId: props.defineId,
            studyId: props.studyId,
            origin: 'studies',
        });
        handleClose();
        props.onClose();
    };

    return (
        <React.Fragment>
            <IconButton color="default" onClick={handleOpen}>
                <MenuIcon />
            </IconButton>
            <Menu
                id="menu"
                anchorEl={anchorEl}
                open={Boolean(anchorEl)}
                onClose={handleClose}
                slotProps={{
                    paper: { style: { width: 145, }, }
                }}
            >
                <MenuItem key='Open' onClick={props.onOpenDefine}>
                    <ListItemIcon>
                        <ArrowForwardIcon />
                    </ListItemIcon>
                    <ListItemText primary="Open" />
                </MenuItem>
                <MenuItem key='Review' onClick={handleReview}>
                    <ListItemIcon>
                        <OpenInBrowserIcon />
                    </ListItemIcon>
                    <ListItemText primary="Review" />
                </MenuItem>
                <MenuItem key='Replace' onClick={handleReplace}>
                    <ListItemIcon>
                        <ReplaceIcon />
                    </ListItemIcon>
                    <ListItemText primary="Replace" />
                </MenuItem>
                <MenuItem key='Delete' onClick={handleDelete}>
                    <ListItemIcon>
                        <DeleteIcon />
                    </ListItemIcon>
                    <ListItemText primary="Delete" />
                </MenuItem>
            </Menu>
        </React.Fragment>
    );
};

StudyDefineMenu.propTypes = {
    studyId: PropTypes.string.isRequired,
    defineId: PropTypes.string.isRequired,
    onOpenDefine: PropTypes.func.isRequired,
    onClose: PropTypes.func.isRequired,
};

export default StudyDefineMenu;
