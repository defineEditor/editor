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
import TextField from '@mui/material/TextField';
import Grid from '@mui/material/Grid';
import { withStyles } from 'tss-react/mui';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import SaveCancel from 'editors/saveCancel.js';

const styles = theme => ({
    textField: {
        margin: 'none',
        width: '40px',
    },
    container: {
        minWidth: '110px',
    },
});

class KeyOrderEditor extends React.Component {
    constructor (props) {
        super(props);
        const itemGroup = props.defaultValue.itemGroup;
        // Get the total number of variables in the dataset
        const maxOrderNum = itemGroup.itemRefOrder.length;
        // Get the number of keys and add 1 if the current variable is not a key
        const key = props.defaultValue.keySequence !== undefined;
        const maxKeySeq = itemGroup.keyOrder.length + (key ? 0 : 1);
        this.state = {
            key: key,
            keySequence: props.defaultValue.keySequence,
            orderNumber: props.defaultValue.orderNumber,
            maxKeySeq: maxKeySeq,
            maxOrderNum: maxOrderNum,
        };
    }

    handleChange = name => event => {
        // Update only if the values are within the allowed range;
        if (name === 'keySequence') {
            if (event.target.value >= 1 && event.target.value <= this.state.maxKeySeq) {
                this.setState({ [name]: event.target.value });
            }
        } else if (name === 'orderNumber') {
            if (event.target.value >= 1 && event.target.value <= this.state.maxOrderNum) {
                this.setState({ [name]: event.target.value });
            }
        } else if (name === 'key') {
            if (event.target.checked === true) {
                this.setState({
                    [name]: event.target.checked,
                    keySequence: this.state.maxKeySeq,
                });
            } else {
                this.setState({
                    [name]: event.target.checked,
                    keySequence: undefined,
                });
            }
        }
    };

    save = () => {
        let result = {
            keySequence: this.state.keySequence,
            orderNumber: this.state.orderNumber,
        };
        this.props.onUpdate(result);
    }

    cancel = () => {
        this.props.onUpdate(this.props.defaultValue);
    }

    onKeyDown = (event) => {
        if (this.props.stateless !== true) {
            if (event.key === 'Escape' || event.keyCode === 27) {
                this.cancel();
            } else if (event.ctrlKey && (event.keyCode === 83)) {
                this.save();
            }
        }
    }

    render () {
        const { classes } = this.props;

        return (
            <Grid
                container
                spacing={0}
                className={classes.container}
                onKeyDown={this.onKeyDown}
                tabIndex='0'
            >
                <Grid size={12}>
                    <TextField
                        label='Position'
                        type='number'
                        autoFocus
                        value={this.state.orderNumber}
                        onChange={this.handleChange('orderNumber')}
                        className={classes.textField}
                        slotProps={{
                            inputLabel: { shrink: true }
                        }}
                    />
                </Grid>
                <Grid size={12}>
                    <FormControlLabel
                        control={
                            <Checkbox
                                checked={this.state.key}
                                onChange={this.handleChange('key')}
                                value='Key'
                                color='primary'
                            />
                        }
                        label="Key"
                        className={classes.textField}
                    />
                </Grid>
                {this.state.key &&
                        <Grid size={12}>
                            <TextField
                                label='Key Sequence'
                                type='number'
                                value={this.state.keySequence}
                                onChange={this.handleChange('keySequence')}
                                className={classes.textField}
                                slotProps={{
                                    inputLabel: { shrink: true }
                                }}
                            />
                        </Grid>
                }
                <Grid size={12}>
                    <SaveCancel mini icon save={this.save} cancel={this.cancel}/>
                </Grid>
            </Grid>
        );
    }
}

KeyOrderEditor.propTypes = {
    classes: PropTypes.object.isRequired,
    defaultValue: PropTypes.object.isRequired,
    onUpdate: PropTypes.func.isRequired,
};

export default withStyles(KeyOrderEditor, styles);
