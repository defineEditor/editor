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
import GeneralTable from 'components/utils/generalTable.js';
import Grid from '@mui/material/Grid';
import Button from '@mui/material/Button';
import SearchInTable from 'components/utils/searchInTable.js';
import getCodedValuesAsArray from 'utils/getCodedValuesAsArray.js';
import { getGeneralTableDataFromCodeList } from 'utils/codeListUtils.js';

const styles = theme => ({
    root: {
        display: 'flex',
        width: '100%',
        overflowX: 'auto'
    },
    codeListTable: {
        marginTop: theme.spacing(5)
    },
    tableBody: {
        width: '100%',
        height: '95%',
        display: 'flex',
    },
    table: {
        minWidth: 100
    },
    icon: {
        transform: 'translate(0, -5%)',
        marginLeft: theme.spacing(1)
    },
    iconButton: {
        marginLeft: '0px',
        marginRight: '0px',
        marginBottom: '8px'
    },
    toolbar: {
        width: '100%',
    },
    selector: {
        width: '100%',
    },
});

class CodedValueSelectorTable extends React.Component {
    constructor (props) {
        super(props);

        let codeListTitle = '';
        let codeListType = '';
        let data = [];
        let header = [];

        if (this.props.sourceCodeList !== undefined) {
            ({ codeListTitle, codeListType, data, header } = getGeneralTableDataFromCodeList(this.props.sourceCodeList, this.props.defineVersion));
        }
        let currentData = data;

        // Mark all items from the source codelist which are already present in the destination codelist
        if (this.props.codeList !== undefined && this.props.sourceCodeList !== undefined) {
            let existingCodes = getCodedValuesAsArray(this.props.codeList);
            let disabledOids = this.props.sourceCodeList.itemOrder.filter(oid => {
                let sourceItems;
                if (this.props.sourceCodeList.codeListType === 'decoded') {
                    sourceItems = this.props.sourceCodeList.codeListItems;
                } else if (this.props.sourceCodeList.codeListType === 'enumerated') {
                    sourceItems = this.props.sourceCodeList.enumeratedItems;
                }
                if (existingCodes.includes(sourceItems[oid].codedValue)) {
                    return true;
                } else {
                    return false;
                }
            });

            data.forEach(row => {
                if (disabledOids.includes(row.oid)) {
                    row.__disableSelection = true;
                }
            });
        }

        this.state = {
            codeListTitle,
            codeListType,
            data,
            currentData,
            header,
            selected: [],
        };
    }

    CodeListToolbar = () => {
        const classes = this.props.forcedClasses || this.props.classes;

        return (
            <Grid
                container
                wrap='nowrap'
                className={classes.toolbar}
                sx={{
                    justifyContent: 'space-between',
                    alignItems: 'center'
                }}>
                <Grid className={classes.selector}>
                    { this.props.codeListSelector !== undefined && (this.props.codeListSelector()) }
                </Grid>
                <Grid>
                    <SearchInTable
                        data={this.state.data}
                        header={this.state.header}
                        onDataUpdate={this.handleSetCurrentData}
                        classes={classes}
                        margin='dense'
                        variant={this.props.searchVariant}
                    />
                </Grid>
            </Grid>
        );
    };

    handleSetCurrentData = (updatedData) => {
        this.setState({ currentData: updatedData });
    }

    handleAddCodedValues = () => {
        this.props.onAdd(this.state.selected);
    };

    handleSetSelected = (selected) => {
        this.setState({ selected });
    };

    render () {
        const classes = this.props.forcedClasses || this.props.classes;
        const { header, currentData } = this.state;
        return (
            <Grid container spacing={0} className={classes.codeListTable} sx={{ flexDirection: 'column' }} wrap='nowrap'>
                <Grid className={classes.tableBody}>
                    <GeneralTable
                        data={currentData}
                        header={header}
                        pagination
                        selection = {{ selected: this.state.selected, setSelected: this.handleSetSelected }}
                        disableToolbar
                        customToolbar={this.CodeListToolbar}
                        initialRowsPerPage={50}
                        rowsPerPageOptions={[25, 50, 100, 250]}
                    />
                </Grid>
                <Grid>
                    <Grid container spacing={0} sx={{
                        justifyContent: 'flex-end'
                    }}>
                        <Grid>
                            <Button onClick={this.handleAddCodedValues} color="primary" disabled={this.state.selected.length === 0}>
                                { this.props.addLabel || `Add ${this.state.selected.length} items`}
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

CodedValueSelectorTable.propTypes = {
    classes: PropTypes.object.isRequired,
    sourceCodeList: PropTypes.object.isRequired,
    defineVersion: PropTypes.string.isRequired,
    onAdd: PropTypes.func.isRequired,
    addLabel: PropTypes.string,
    onClose: PropTypes.func,
    codeList: PropTypes.object,
    codeListSelector: PropTypes.func,
    forcedClasses: PropTypes.object,
    searchVariant: PropTypes.string,
};

export default withStyles(CodedValueSelectorTable, styles);
