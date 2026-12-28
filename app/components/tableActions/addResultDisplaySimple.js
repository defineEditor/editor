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
import { connect } from 'react-redux';
import Grid from '@mui/material/Grid';
import TextField from '@mui/material/TextField';
import Button from '@mui/material/Button';
import { addResultDisplay } from 'actions/index.js';

const styles = theme => ({
    inputField: {
        width: '200px',
    },
    addButton: {
        marginLeft: theme.spacing(2),
        marginTop: theme.spacing(2),
    },
});

// Redux functions
const mapDispatchToProps = dispatch => {
    return {
        addResultDisplay: (updateObj) => dispatch(addResultDisplay(updateObj)),
    };
};

const mapStateToProps = state => {
    return {
        defineVersion: state.present.odm.study.metaDataVersion.defineVersion,
        resultDisplays: state.present.odm.study.metaDataVersion.analysisResultDisplays.resultDisplays,
    };
};

class AddResultDisplaySimpleConnected extends React.Component {
    constructor (props) {
        super(props);
        const maxOrderNum = Object.keys(this.props.resultDisplays).length + 1;
        this.state = {
            name: '',
            orderNumber: this.props.position || maxOrderNum,
            maxOrderNum: maxOrderNum,
        };
    }

    static getDerivedStateFromProps (nextProps, prevState) {
        let maxOrderNum = Object.keys(nextProps.resultDisplays).length + 1;
        if (maxOrderNum !== prevState.maxOrderNum) {
            return ({
                orderNumber: nextProps.position || maxOrderNum,
                maxOrderNum: maxOrderNum,
            });
        } else {
            return null;
        }
    }

    resetState = () => {
        this.setState({
            name: '',
            orderNumber: this.props.position || this.state.maxOrderNum,
        });
    }

    handleChange = (name) => (event) => {
        if (name === 'name') {
            this.setState({ [name]: event.target.value });
        } else if (name === 'orderNumber') {
            if (event.target.value >= 1 && event.target.value <= this.state.maxOrderNum) {
                this.setState({ [name]: event.target.value });
            }
        }
    }

    onKeyDown = (event) => {
        if (event.key === 'Escape' || event.keyCode === 27) {
            this.props.onClose();
        } else if (event.ctrlKey && (event.keyCode === 83)) {
            this.handleSaveAndClose();
        }
    }

    handleSaveAndClose = (updateObj) => {
        this.props.addResultDisplay({ name: this.state.name, orderNumber: this.state.orderNumber });
        this.resetState();
        this.props.onClose();
    }

    render () {
        const { classes } = this.props;

        return (
            <Grid container spacing={1} onKeyDown={this.onKeyDown} tabIndex='0' sx={{
                alignItems: 'flex-end'
            }}>
                <Grid size={12}>
                    <TextField
                        label='Name'
                        autoFocus
                        value={this.state.name}
                        onChange={this.handleChange('name')}
                        className={classes.inputField}
                    />
                </Grid>
                <Grid size={12}>
                    <TextField
                        label='Position'
                        type='number'
                        value={this.state.orderNumber}
                        onChange={this.handleChange('orderNumber')}
                        className={classes.inputField}
                        slotProps={{
                            inputLabel: { shrink: true }
                        }}
                    />
                </Grid>
                <Grid>
                    <Button
                        onClick={this.handleSaveAndClose}
                        variant="contained"
                        className={classes.addButton}>
                        Add result display
                    </Button>
                </Grid>
            </Grid>
        );
    }
}

AddResultDisplaySimpleConnected.propTypes = {
    classes: PropTypes.object.isRequired,
    resultDisplays: PropTypes.object.isRequired,
    defineVersion: PropTypes.string.isRequired,
    position: PropTypes.number,
    onClose: PropTypes.func.isRequired,
};

const AddResultDisplaySimple = connect(mapStateToProps, mapDispatchToProps)(AddResultDisplaySimpleConnected);
export default withStyles(AddResultDisplaySimple, styles);
