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

import PropTypes from 'prop-types';
import React from 'react';
import { withStyles } from 'tss-react/mui';
import Grid from '@mui/material/Grid';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import RemoveIcon from '@mui/icons-material/RemoveCircleOutlineOutlined';
import AddIcon from '@mui/icons-material/AddCircle';
import Tooltip from '@mui/material/Tooltip';
import RichTextEditor from 'components/utils/richTextEditor.js';

const styles = theme => ({
    iconButton: {
        marginLeft: '0px',
        marginRight: '0px',
    },
});

class ProgrammingNoteRaw extends React.Component {
    // A note which was just added gets the focus
    added = false;

    handleChange = (name) => (updateObj) => {
        this.added = name === 'addNote';
        if (name === 'deleteNote') {
            this.props.onUpdate(undefined);
        } else {
            this.props.onUpdate('<p><br></p>');
        }
    }

    render () {
        const { noteState, classes } = this.props;
        return (
            <Grid container>
                <Grid size={12}>
                    <Typography variant="subtitle1">
                        Programming note
                        <Tooltip title={noteState === undefined ? 'Add Programming Note' : 'Remove Programming Note'} placement='bottom' enterDelay={700}>
                            <span>
                                <IconButton
                                    onClick={noteState === undefined ? this.handleChange('addNote') : this.handleChange('deleteNote')}
                                    className={classes.iconButton}
                                    color={noteState === undefined ? 'primary' : 'secondary'}>
                                    {noteState === undefined ? <AddIcon/> : <RemoveIcon/>}
                                </IconButton>
                            </span>
                        </Tooltip>
                    </Typography>
                </Grid>
                { noteState !== undefined && (
                    <Grid size={12}>
                        <Typography variant="caption" gutterBottom color='primary'>
                            Programming note is not included in Define-XML
                        </Typography>
                        <RichTextEditor
                            value={noteState}
                            onChange={this.props.onUpdate}
                            autoFocus={this.added}
                        />
                    </Grid>
                )}
            </Grid>
        );
    }
}

ProgrammingNoteRaw.propTypes = {
    classes: PropTypes.object.isRequired,
    noteState: PropTypes.string,
    onUpdate: PropTypes.func,
};

const ProgrammingNote = withStyles(ProgrammingNoteRaw, styles);
export default ProgrammingNote;
