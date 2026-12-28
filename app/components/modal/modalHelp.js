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

import React, { useState, useEffect } from 'react';
import { useDispatch } from 'react-redux';
import { shell } from 'platform';
import PropTypes from 'prop-types';
import { makeStyles } from 'tss-react/mui';
import Dialog from '@mui/material/Dialog';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import HeaderDialogTitle from 'components/utils/headerDialogTitle.js';
import Button from '@mui/material/Button';
import ReactMarkdown from 'react-markdown';
import rehypeRaw from 'rehype-raw';
import remarkGfm from 'remark-gfm';
import { closeModal } from 'actions/index.js';

const useModalStyles = makeStyles()(theme => ({
    dialog: {
        paddingBottom: theme.spacing(1),
        position: 'absolute',
        borderRadius: '10px',
        top: '10%',
        width: '55%',
        overflowX: 'auto',
        maxHeight: '85%',
        overflowY: 'auto',
    },
}));

const ModalHelp = (props) => {
    const dispatch = useDispatch();
    const [open, setOpen] = useState(false);
    const [data, setData] = useState({ content: '' });

    const { classes } = useModalStyles();

    const onClose = () => {
        dispatch(closeModal({ type: props.type }));
    };

    const onClick = (event) => {
        if (event.target.tagName === 'A' || event.target.href) {
            event.preventDefault();
            shell.openExternal(event.target.href);
        }
    };

    const onKeyDown = (event) => {
        if (event.key === 'Escape' || event.keyCode === 27) {
            event.stopPropagation();
            onClose();
        }
    };

    useEffect(() => {
        const getHelp = async () => {
            let allHelp = await import('constants/help.js');
            setData(allHelp[props.id]);
            setOpen(true);
        };

        getHelp();
    }, [props.id]);

    return (
        <Dialog
            aria-labelledby="modal-dialog-title"
            aria-describedby="modal-dialog-description"
            open={open}
            fullWidth
            maxWidth={false}
            onKeyDown={onKeyDown}
            onClick={onClick}
            tabIndex='0'
            slotProps={{
                paper: { className: classes.dialog }
            }}>
            <HeaderDialogTitle id="alert-dialog-title">
                {data.title}
            </HeaderDialogTitle>
            <DialogContent>
                {/* Raw HTML is rendered: the help texts are part of the application */}
                <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeRaw]}>{data.content}</ReactMarkdown>
            </DialogContent>
            <DialogActions>
                <Button onClick={onClose} color="primary">
                    Close
                </Button>
            </DialogActions>
        </Dialog>
    );
};

ModalHelp.propTypes = {
    id: PropTypes.string.isRequired,
};

export default ModalHelp;
