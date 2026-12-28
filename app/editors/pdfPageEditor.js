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
import ClearIcon from '@mui/icons-material/Clear';
import Grid from '@mui/material/Grid';
import IconButton from '@mui/material/IconButton';
import Switch from '@mui/material/Switch';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import ItemSelect from 'utils/itemSelect.js';
import { PdfPageRef } from 'core/defineStructure.js';

const pageRefTypes = [{ 'PhysicalRef': 'Physical Reference' }, { 'NamedDestination': 'Named Destination' }];

const styles = theme => ({
    container: {
        display: 'flex',
        flexWrap: 'wrap',
    },
    formControl: {
        margin: 'none',
    },
    select: {
        marginTop: theme.spacing(2),
    },
    textField: {
        minWidth: '100px',
        whiteSpace: 'nowrap',
    },
    textFieldFirst: {
        width: '80px',
        whiteSpace: 'nowrap',
    },
    namedDestination: {
        width: '130px',
        whiteSpace: 'nowrap',
    },
    textFieldLast: {
        width: '80px',
        marginLeft: theme.spacing(1)
    },
    rangeSwitch: {
        alignItems: 'flex-end',
        margin: 'none',
    },
});

class PdfPageEditor extends React.Component {
    constructor (props) {
        super(props);
        this.state = {
            pageRangeFlag: (!!((this.props.value.firstPage !== undefined || this.props.value.lastPage !== undefined)))
        };
    }

    handleChange = name => event => {
        // Create the new pdfPageRef
        let newPdfPageRef = new PdfPageRef({
            pageRefs: this.props.value.pageRefs,
            firstPage: this.props.value.firstPage,
            lastPage: this.props.value.lastPage,
            type: this.props.value.type,
            title: this.props.value.title,
        });
        // If pdfRefs are update -> remove first and last and vice versa
        if (name === 'pageRefs' && (newPdfPageRef.firstPage !== undefined || newPdfPageRef.lastPage !== undefined)) {
            newPdfPageRef.firstPage = undefined;
            newPdfPageRef.lastPage = undefined;
        }
        if ((name === 'firstPage' || name === 'lastPage') && (newPdfPageRef.pageRefs !== undefined)) {
            newPdfPageRef.pageRefs = undefined;
        }
        // If type is changed, remove all page refs
        if (name === 'type' && (this.props.value.type !== event.target.value)) {
            newPdfPageRef.pageRefs = undefined;
            newPdfPageRef.firstPage = undefined;
            newPdfPageRef.lastPage = undefined;
        }
        // Overwrite the updated property
        newPdfPageRef[name] = event.target.value;
        // Lift the state up
        this.props.handleChange('updatePdfPageRef', this.props.documentId, this.props.pdfPageRefId)(newPdfPageRef);
    }

    getPageInputs = (type, classes) => {
        let result = [];
        if (type === 'PhysicalRef') {
            result.push(
                <Grid key='switch'>
                    <Tooltip title={!this.state.pageRangeFlag ? 'Enable Range of Pages' : 'Disable Range of Pages'} placement='bottom' enterDelay={700}>
                        <Switch
                            checked={this.state.pageRangeFlag}
                            onChange={(event, checked) => this.setState({ pageRangeFlag: checked })}
                            color='primary'
                            className={classes.rangeSwitch}
                        />
                    </Tooltip>
                </Grid>
            );
            if (!this.state.pageRangeFlag) {
                result.push(
                    <Grid key='pages'>
                        <TextField
                            label='Pages (space separated)'
                            className={classes.textField}
                            fullWidth
                            multiline
                            defaultValue={this.props.value.pageRefs}
                            onBlur={this.handleChange('pageRefs')}
                        />
                    </Grid>
                );
            } else {
                result.push(
                    <Grid key='firstLast'>
                        <TextField
                            label='First Page'
                            className={classes.textFieldFirst}
                            defaultValue={this.props.value.firstPage}
                            onBlur={this.handleChange('firstPage')}
                        />
                        <TextField
                            label='Last Page'
                            className={classes.textFieldLast}
                            defaultValue={this.props.value.lastPage}
                            onBlur={this.handleChange('lastPage')}
                        />
                    </Grid>
                );
            }
        } else if (type === 'NamedDestination') {
            result.push(
                <Grid key='NamedDestination'>
                    <TextField
                        label='Destination Anchor'
                        className={classes.namedDestination}
                        defaultValue={this.props.value.pageRefs}
                        onBlur={this.handleChange('pageRefs')}
                    />
                </Grid>
            );
        }
        // Title is added in 2.1 only
        if (this.props.defineVersion === '2.1') {
            result.push(
                <Grid key='Title'>
                    <TextField
                        label='Title'
                        className={classes.textField}
                        defaultValue={this.props.value.title}
                        onBlur={this.handleChange('title')}
                    />
                </Grid>
            );
        }
        return result;
    }

    render () {
        const { classes } = this.props;

        return (
            <Grid
                container
                spacing={1}
                sx={{
                    alignItems: 'center',
                    justifyContent: 'flex-start'
                }}>
                <Grid>
                    <Tooltip title='Remove PDF Page Reference' placement='bottom-end' enterDelay={700}>
                        <IconButton
                            color='secondary'
                            onClick={this.props.handleChange('deletePdfPageRef', this.props.documentId, this.props.pdfPageRefId)}>
                            <ClearIcon />
                        </IconButton>
                    </Tooltip>
                </Grid>
                <Grid>
                    <ItemSelect
                        options={pageRefTypes}
                        value={this.props.value.type}
                        handleChange={this.handleChange('type')}
                        label='Reference Type'
                    />
                </Grid>
                {this.getPageInputs(this.props.value.type, classes)}
            </Grid>
        );
    }
}

PdfPageEditor.propTypes = {
    classes: PropTypes.object.isRequired,
    value: PropTypes.object.isRequired,
    handleChange: PropTypes.func.isRequired,
};

export default withStyles(PdfPageEditor, styles);
