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
import { addCodeList, selectGroup } from 'actions/index.js';
import getSelectionList from 'utils/getSelectionList.js';
import getOid from 'utils/getOid.js';

const styles = theme => ({
    name: {
        width: '200px',
    },
    addButton: {
        marginLeft: theme.spacing(2),
        marginTop: theme.spacing(2),
    },
    root: {
        marginTop: theme.spacing(6),
        // A block layout with padded items, offset as a grid with negative margins
        display: 'block',
        marginLeft: theme.spacing(-0.5),
        width: `calc(100% + ${theme.spacing(1)})`,
        '& > .MuiGrid-root': {
            padding: theme.spacing(0.5),
        },
    },
});

// Redux functions
const mapDispatchToProps = dispatch => {
    return {
        addCodeList: (updateObj) => dispatch(addCodeList(updateObj)),
        selectGroup: (updateObj) => dispatch(selectGroup(updateObj)),
    };
};

const mapStateToProps = state => {
    return {
        defineVersion: state.present.odm.study.metaDataVersion.defineVersion,
        codeLists: state.present.odm.study.metaDataVersion.codeLists,
        codeListTypes: state.present.stdConstants.codeListTypes,
        dataTypes: state.present.stdConstants.dataTypes,
        codedValuesTabIndex: state.present.ui.tabs.tabNames.indexOf('Coded Values'),
        openCodeListAfterAdd: state.present.settings.editor.openCodeListAfterAdd,
    };
};

class AddCodeListSimpleConnected extends React.Component {
    constructor (props) {
        super(props);
        this.state = {
            name: '',
            codeListType: 'decoded',
            dataType: 'text',
        };
    }

    resetState = () => {
        this.setState({
            name: '',
            codeListType: 'decoded',
            dataType: 'text',
        });
    }

    handleChange = (name) => (event) => {
        this.setState({ [name]: event.target.value });
    }

    handleSaveAndClose = (updateObj) => {
        let codeListOids = Object.keys(this.props.codeLists);
        let codeListOid = getOid('CodeList', codeListOids);
        // Get all possible IDs
        this.props.addCodeList({
            oid: codeListOid,
            ...this.state,
        });
        if (this.props.openCodeListAfterAdd) {
            let groupData = {
                tabIndex: this.props.codedValuesTabIndex,
                groupOid: codeListOid,
                scrollPosition: {},
            };
            this.props.selectGroup(groupData);
        }
        this.resetState();
        this.props.onClose();
    }

    onKeyDown = (event) => {
        if (event.ctrlKey && (event.keyCode === 83)) {
            this.handleSaveAndClose();
        }
    }

    render () {
        const { classes } = this.props;

        return (
            <Grid container spacing={1} onKeyDown={this.onKeyDown} tabIndex='0' className={classes.root} sx={{
                alignItems: 'flex-end'
            }}>
                <Grid size={12}>
                    <TextField
                        label='Name'
                        autoFocus
                        value={this.state.name}
                        onChange={this.handleChange('name')}
                        className={classes.name}
                    />
                </Grid>
                <Grid size={12}>
                    <TextField
                        label='Codelist Type'
                        select
                        value={this.state.codeListType}
                        onChange={this.handleChange('codeListType')}
                        className={classes.name}
                    >
                        {getSelectionList(this.props.codeListTypes)}
                    </TextField>
                </Grid>
                <Grid size={12}>
                    <TextField
                        label='Data Type'
                        select
                        value={this.state.dataType}
                        onChange={this.handleChange('dataType')}
                        className={classes.name}
                    >
                        {getSelectionList(this.props.dataTypes)}
                    </TextField>
                </Grid>
                <Grid>
                    <Grid container spacing={0} sx={{
                        justifyContent: 'flex-start'
                    }}>
                        <Grid>
                            <Button onClick={this.handleSaveAndClose} color="primary">
                                Add codelist
                            </Button>
                        </Grid>
                        <Grid>
                            <Button onClick={this.props.onClose} color="default">
                                Close
                            </Button>
                        </Grid>
                    </Grid>
                </Grid>
            </Grid>
        );
    }
}

AddCodeListSimpleConnected.propTypes = {
    classes: PropTypes.object.isRequired,
    codeLists: PropTypes.object.isRequired,
    codeListTypes: PropTypes.array.isRequired,
    dataTypes: PropTypes.array.isRequired,
    defineVersion: PropTypes.string.isRequired,
    codedValuesTabIndex: PropTypes.number.isRequired,
    addCodeList: PropTypes.func.isRequired,
    selectGroup: PropTypes.func.isRequired,
    openCodeListAfterAdd: PropTypes.bool.isRequired,
    disabled: PropTypes.bool,
};

const AddCodeListSimple = connect(mapStateToProps, mapDispatchToProps)(AddCodeListSimpleConnected);
export default withStyles(AddCodeListSimple, styles);
