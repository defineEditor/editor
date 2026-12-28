/***********************************************************************************
* This file is part of Visual Define-XML Editor. A program which allows to review  *
* and edit XML files created using the CDISC Define-XML standard.                  *
* Copyright (C) 2018 Dmitry Kolosov                                                *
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
import Typography from '@mui/material/Typography';
import Paper from '@mui/material/Paper';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import TextField from '@mui/material/TextField';
import EditingControlIcons from 'editors/editingControlIcons.js';
import { getDescription } from 'utils/defineStructureUtils.js';

const styles = theme => ({
    metaDataVersion: {
        padding: 16,
        marginTop: theme.spacing(3),
        width: '100%',
        outline: 'none',
    },
    inputField: {
    },
});

class MetaDataVersionEditor extends React.Component {
    constructor (props) {
        super(props);

        const { mdvAttrs } = this.props;
        this.state = mdvAttrs;
    }

    handleChange = (name) => (event) => {
        if (name === 'description' && event.target.value === '') {
            this.setState({ [name]: undefined });
        } else {
            this.setState({ [name]: event.target.value });
        }
    }

    save = () => {
        this.props.onSave(this.state);
    }

    cancel = () => {
        this.props.onCancel();
    }

    onKeyDown = (event) => {
        if (event.key === 'Escape' || event.keyCode === 27) {
            this.cancel();
        } else if (event.ctrlKey && (event.keyCode === 83)) {
            this.save();
        }
    }

    render () {
        const { classes, defineVersion } = this.props;
        return (
            <Paper className={classes.metaDataVersion} elevation={4} onKeyDown={this.onKeyDown} tabIndex='0'>
                <Typography variant="h5">
                    Metadata Version &amp; Language
                    <EditingControlIcons
                        onSave={this.save}
                        onCancel={this.cancel}
                        helpId='STD_MDV_LANG_ATTRIBUTES'
                    />
                </Typography>
                <List>
                    <ListItem dense>
                        <TextField
                            label='Name'
                            value={this.state.name}
                            autoFocus
                            fullWidth
                            onChange={this.handleChange('name')}
                            className={classes.inputField}
                        />
                    </ListItem>
                    <ListItem dense>
                        <TextField
                            label='Description'
                            value={this.state.description || ''}
                            fullWidth
                            multiline
                            onChange={this.handleChange('description')}
                            className={classes.inputField}
                            slotProps={{
                                htmlInput: { spellCheck: 'true' }
                            }}
                        />
                    </ListItem>
                    <ListItem dense>
                        <TextField
                            label='Language'
                            value={this.state.lang}
                            autoFocus
                            fullWidth
                            onChange={this.handleChange('lang')}
                            className={classes.inputField}
                        />
                    </ListItem>
                    { defineVersion === '2.1.0' &&
                    <ListItem>
                        <ListItemText primary='Comment' secondary={getDescription(this.state.comment)}/>
                    </ListItem>
                    }
                </List>
            </Paper>
        );
    }
}

MetaDataVersionEditor.propTypes = {
    mdvAttrs: PropTypes.object.isRequired,
    defineVersion: PropTypes.string.isRequired,
    classes: PropTypes.object.isRequired,
    onSave: PropTypes.func.isRequired,
    onCancel: PropTypes.func.isRequired,
    onHelp: PropTypes.func,
    onComment: PropTypes.func,
};

export default withStyles(MetaDataVersionEditor, styles);
