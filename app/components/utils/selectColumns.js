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
import { connect } from 'react-redux';
import PropTypes from 'prop-types';
import { withStyles } from 'tss-react/mui';
import FormLabel from '@mui/material/FormLabel';
import FormControl from '@mui/material/FormControl';
import FormGroup from '@mui/material/FormGroup';
import FormControlLabel from '@mui/material/FormControlLabel';
import Switch from '@mui/material/Switch';
import Dialog from '@mui/material/Dialog';
import DialogContent from '@mui/material/DialogContent';
import HeaderDialogTitle from 'components/utils/headerDialogTitle.js';
import Grid from '@mui/material/Grid';
import SaveCancel from 'editors/saveCancel.js';
import clone from 'clone';
import { selectColumns } from 'actions/index.js';

const styles = theme => ({
    dialog: {
        paddingBottom: theme.spacing(1),
        position: 'absolute',
        borderRadius: '10px',
        border: '2px solid',
        borderColor: 'primary',
        top: '10%',
        transform: 'translate(0%, calc(-10%+0.5px))',
        overflowX: 'auto',
        maxHeight: '85%',
        overflowY: 'auto',
        width: '400px',
    },
});

// Redux functions
const mapDispatchToProps = dispatch => {
    return {
        selectColumns: (updateObj) => dispatch(selectColumns(updateObj)),
    };
};
const mapStateToProps = state => {
    let tabs = state.present.ui.tabs;
    return {
        stdColumns: state.present.stdConstants.columns[tabs.tabObjectNames[tabs.currentTab]],
        columns: tabs.settings[tabs.currentTab].columns,
    };
};

class ConnectedSelectColumns extends React.Component {
    constructor (props) {
        super(props);

        const columns = clone(this.props.columns);

        this.state = {
            columns,
        };
    }

    getColumnSwitches = () => {
        let columns = this.state.columns;
        // Get order from the stdColumns
        let result = Object.keys(this.props.stdColumns)
            .filter(columnName => (columnName !== 'oid'))
            .map(columnName => {
                let column = columns[columnName];
                return (
                    <FormControlLabel
                        key={columnName}
                        control={
                            <Switch
                                checked={!column.hidden}
                                onChange={this.handleChange(columnName)}
                                value={columnName}
                                color='primary'
                            />
                        }
                        label={this.props.stdColumns[columnName].text}
                    />
                );
            });
        return result;
    };

    handleChange = (columnName) => (event) => {
        let newColumns = {
            ...this.state.columns,
            [columnName]: { ...this.state.columns[columnName], hidden: !event.target.checked },
        };
        this.setState({ columns: newColumns });
    }

    save = () => {
        // Keep only columns for which settings were changed
        let updateObj = {};
        Object.keys(this.props.columns).forEach(columnName => {
            if (this.props.columns[columnName].hidden !== this.state.columns[columnName].hidden) {
                updateObj[columnName] = this.state.columns[columnName];
            }
        });
        this.props.selectColumns(updateObj);
        this.props.onClose();
    }

    cancel = () => {
        this.props.onClose();
    }

    onKeyDown = (event) => {
        if (event.key === 'Escape' || event.keyCode === 27) {
            this.cancel();
        } else if (event.ctrlKey && (event.keyCode === 83)) {
            this.save();
        }
    }

    render () {
        const { classes } = this.props;
        return (
            <Dialog
                open
                onKeyDown={this.onKeyDown}
                tabIndex='0'
                slotProps={{
                    paper: { className: classes.dialog }
                }}>
                <HeaderDialogTitle>
                    Column Settings
                </HeaderDialogTitle>
                <DialogContent>
                    <Grid container spacing={0}>
                        <Grid size={12}>
                            <FormControl component="fieldset">
                                <FormLabel component="legend">Toggle column visibility</FormLabel>
                                <FormGroup>
                                    {this.getColumnSwitches()}
                                </FormGroup>
                            </FormControl>
                        </Grid>
                        <Grid size={12}>
                            <SaveCancel save={this.save} cancel={this.cancel}/>
                        </Grid>
                    </Grid>
                </DialogContent>
            </Dialog>
        );
    }
}

ConnectedSelectColumns.propTypes = {
    classes: PropTypes.object.isRequired,
    columns: PropTypes.object.isRequired,
    stdColumns: PropTypes.object.isRequired,
    onClose: PropTypes.func.isRequired,
};

const SelectColumns = connect(mapStateToProps, mapDispatchToProps)(ConnectedSelectColumns);
export default withStyles(SelectColumns, styles);
