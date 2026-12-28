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
import { withStyles } from 'tss-react/mui';
import { connect } from 'react-redux';
import DataTable from 'components/table/dataTable.js';
import compareRows from 'components/table/variableRows.js';
import { pageRows } from 'components/table/paging.js';
import memoLast from 'utils/memoLast.js';
import deepEqual from 'utils/equal.js';
import Fab from '@mui/material/Fab';
import OpenDrawer from '@mui/icons-material/VerticalSplit';
import getItemRefsRelatedOids from 'utils/getItemRefsRelatedOids.js';
import getColumnHiddenStatus from 'utils/getColumnHiddenStatus.js';
import ItemMenu from 'components/menus/itemMenu.js';
import VariableTabUpdate from 'components/utils/variableTabUpdate.js';
import SelectColumns from 'components/utils/selectColumns.js';
import AddVariable from 'components/tableActions/addItem.js';
import { getDescription } from 'utils/defineStructureUtils.js';
import {
    updateItemDef, updateItemRef, updateItemRefKeyOrder, updateItemCodeListDisplayFormat,
    updateItemDescription, deleteVariables, updateNameLabelWhereClause, setVlmState,
    changeTablePageDetails, updateMainUi, openModal,
} from 'actions/index.js';
import { rowMenu } from 'tabs/shared/rowMenu.js';
import { handleTableKeys } from 'tabs/shared/keys.js';
import { shownPage } from 'tabs/shared/paging.js';
import { restoreGroupScroll } from 'tabs/shared/scroll.js';
import { searchStyles } from 'tabs/shared/toolbar.js';
import TablePager from 'tabs/shared/pager.js';
import { buildVariableColumns, variableRowClassName } from 'tabs/variables/columns.js';
import { buildVariableRows } from 'tabs/variables/rows.js';
import { variableCellUpdate } from 'tabs/variables/saveCell.js';
import { allVlmState, hasValueLevels, toggledVlmState } from 'tabs/variables/vlm.js';
import {
    allVariablesSelected, hasSelection, isVariableSelected, selectedItems, withVariableSelected,
} from 'tabs/variables/selection.js';
import VariableToolbar from 'tabs/variables/toolbar.js';

const styles = theme => ({
    button: {
        margin: theme.spacing(1),
    },
    buttonGroup: {
        marginLeft: theme.spacing(2),
    },
    drawerButton: {
        marginLeft: theme.spacing(1),
    },
    fabIcon: {},
    tableTitle: {
        marginTop: theme.spacing(2),
        marginBottom: theme.spacing(2),
        color: theme.vars.palette.text.secondary
    },
    ...searchStyles,
});

// Redux functions
const mapDispatchToProps = dispatch => {
    return {
        updateItemDef: (oid, updateObj) => dispatch(updateItemDef(oid, updateObj)),
        updateItemRef: (source, updateObj) => dispatch(updateItemRef(source, updateObj)),
        updateNameLabelWhereClause: (source, updateObj) => dispatch(updateNameLabelWhereClause(source, updateObj)),
        updateItemRefKeyOrder: (source, updateObj, prevObj) => dispatch(updateItemRefKeyOrder(source, updateObj, prevObj)),
        updateItemCodeListDisplayFormat: (oid, updateObj, prevObj) => dispatch(updateItemCodeListDisplayFormat(oid, updateObj, prevObj)),
        updateItemDescription: (source, updateObj, prevObj) => dispatch(updateItemDescription(source, updateObj, prevObj)),
        deleteVariables: (source, deleteObj) => dispatch(deleteVariables(source, deleteObj)),
        setVlmState: (source, updateObj) => dispatch(setVlmState(source, updateObj)),
        changeTablePageDetails: (updateObj) => dispatch(changeTablePageDetails(updateObj)),
        updateMainUi: (updateObj) => dispatch(updateMainUi(updateObj)),
        openModal: (updateObj) => dispatch(openModal(updateObj)),
    };
};

const mapStateToProps = state => {
    let reviewMode = state.present.ui.main.reviewMode || state.present.settings.editor.onlyArmEdit;
    return {
        mdv: state.present.odm.study.metaDataVersion,
        dataTypes: state.present.stdConstants.dataTypes,
        stdColumns: state.present.stdConstants.columns.variables,
        defineVersion: state.present.odm.study.metaDataVersion.defineVersion,
        tabSettings: state.present.ui.tabs.settings[state.present.ui.tabs.currentTab],
        showRowSelect: state.present.ui.tabs.settings[state.present.ui.tabs.currentTab].rowSelect['overall'],
        filter: state.present.ui.tabs.settings[state.present.ui.tabs.currentTab].filter,
        reviewMode,
        enableTablePagination: state.present.settings.editor.enableTablePagination,
        allowSigDigitsForNonFloat: state.present.settings.editor.allowSigDigitsForNonFloat,
        showVlmWithParent: state.present.settings.editor.showVlmWithParent,
        rowsPerPage: state.present.ui.main.rowsPerPage.variableTab,
        reviewComments: state.present.odm.reviewComments,
    };
};

class ConnectedVariableTable extends React.Component {
    constructor (props) {
        super(props);
        this.searchFieldRef = React.createRef();
        this.memoRows = memoLast();
        this.menu = rowMenu(this);

        // ItemGroupOid is kept only for the getDerivedStateFromProps method
        this.state = {
            columns: buildVariableColumns({
                stdColumns: this.props.stdColumns,
                showRowSelect: this.props.showRowSelect,
                dataTypes: this.props.dataTypes,
                openMenu: this.menu.open,
                toggleVlmRow: this.toggleVlmRow,
            }),
            menuParams: {},
            anchorEl: null,
            showSelectColumn: false,
            showAddVariable: false,
            insertPosition: null,
            selectedRows: [],
            selectedVlmRows: {},
            itemGroupOid: this.props.itemGroupOid,
            setScrollY: false,
            searchString: '',
        };
    }

    static getDerivedStateFromProps (nextProps, prevState) {
        let stateUpdate = {};
        // Store previous itemGroupOid in state so it can be compared with when props change
        if (nextProps.itemGroupOid !== prevState.itemGroupOid) {
            stateUpdate.itemGroupOid = nextProps.itemGroupOid;
            stateUpdate.setScrollY = true;
            stateUpdate.selectedRows = [];
            stateUpdate.selectedVlmRows = {};
        }

        let columns = getColumnHiddenStatus(prevState.columns, nextProps.tabSettings.columns, nextProps.showRowSelect);
        if (!deepEqual(columns, prevState.columns)) {
            stateUpdate.columns = columns;
        }

        if (Object.keys(stateUpdate).length > 0) {
            return ({ ...stateUpdate });
        } else {
            return null;
        }
    }

    setScroll () {
        // Restore previous tab scroll position for a specific dataset
        restoreGroupScroll(this.props.tabSettings.scrollPosition, this.props.itemGroupOid);
    }

    componentDidUpdate () {
        if (this.state.setScrollY) {
            // TODO as table is rerendered when changed, this code and state.setScrollY might be irrelevant.
            this.setScroll();
            this.setState({ setScrollY: false });
        }
    }

    componentDidMount () {
        this.setScroll();
        window.addEventListener('keydown', this.onKeyDown);
    }

    componentWillUnmount () {
        window.removeEventListener('keydown', this.onKeyDown);
    }

    onKeyDown = (event) => {
        handleTableKeys(event, {
            paging: this.props.enableTablePagination
                ? {
                    pagination: this.props.tabSettings.pagination,
                    groupOid: this.props.itemGroupOid,
                    rowCount: this.countVariables,
                    rowsPerPage: this.props.rowsPerPage,
                    onChange: this.handleChangePage,
                }
                : undefined,
            onAdd: this.props.reviewMode ? undefined : this.showAddVariable,
            searchField: this.searchFieldRef,
        });
    }

    // Value levels are on the page of their variable
    countVariables = () => this.getData().filter(item => (item.vlmLevel === 0)).length

    showAddVariable = () => {
        this.setState({ showAddVariable: true, insertPosition: null });
    }

    // The rows are built again only when what they are made of changes
    getData = () => this.memoRows([
        this.props.mdv, this.props.itemGroupOid, this.props.defineVersion, this.props.reviewComments, this.props.filter,
        this.props.showVlmWithParent, this.props.tabSettings.vlmState[this.props.itemGroupOid], this.state.searchString,
        this.state.columns,
    ], this.buildData)

    buildData = () => buildVariableRows({
        mdv: this.props.mdv,
        itemGroupOid: this.props.itemGroupOid,
        defineVersion: this.props.defineVersion,
        reviewComments: this.props.reviewComments,
        filter: this.props.filter,
        showVlmWithParent: this.props.showVlmWithParent,
        vlmState: this.props.tabSettings.vlmState[this.props.itemGroupOid],
        searchString: this.state.searchString,
        columns: this.state.columns,
    })

    onBeforeSaveCell = (row, cellName, cellValue) => {
        const update = variableCellUpdate(row, cellName, cellValue, { allowSigDigitsForNonFloat: this.props.allowSigDigitsForNonFloat });
        if (update !== undefined) {
            this.props[update.action](...update.args);
        }
        return true;
    }

    // Value levels are not expanded or collapsed while an editor is open
    hasOpenEditors = () => {
        if (document.getElementsByClassName('generalEditorClass').length > 0) {
            this.props.openModal({
                type: 'GENERAL',
                props: {
                    title: 'Closed Opened Editors',
                    message: 'Close open editors before expanding/collapsing.',
                }
            });
            return true;
        }
        return false;
    }

    toggleVlmRow = (itemOid) => () => {
        if (this.hasOpenEditors()) {
            return;
        }
        const vlmState = toggledVlmState(this.props.tabSettings.vlmState[this.props.itemGroupOid], itemOid);
        this.props.setVlmState({ itemGroupOid: this.props.itemGroupOid }, { vlmState });
    }

    toggleVlmRows = (type) => {
        if (this.hasOpenEditors()) {
            return;
        }
        const { mdv, itemGroupOid, tabSettings } = this.props;
        const vlmState = allVlmState(mdv.itemGroups[itemGroupOid], mdv.itemDefs, tabSettings.vlmState[itemGroupOid], type);
        if (vlmState !== undefined) {
            this.props.setVlmState({ itemGroupOid }, { vlmState });
        }
    }

    cleanSelection = () => {
        if (hasSelection(this.state)) {
            this.setState({ selectedVlmRows: {}, selectedRows: [] });
        }
    }

    renderToolBar = () => {
        const { mdv, itemGroupOid, tabSettings } = this.props;
        const itemGroup = mdv.itemGroups[itemGroupOid];
        const vlmState = tabSettings.vlmState.hasOwnProperty(itemGroupOid) ? tabSettings.vlmState[itemGroupOid] : { global: 'collaps' };

        return (
            <VariableToolbar
                classes={this.props.classes}
                itemGroupOid={itemGroupOid}
                reviewMode={this.props.reviewMode}
                showRowSelect={this.props.showRowSelect}
                commentPresent={itemGroup.reviewCommentOids !== undefined && itemGroup.reviewCommentOids.length > 0}
                vlmGlobal={hasValueLevels(itemGroup, mdv.itemDefs) ? vlmState.global : undefined}
                filterEnabled={this.props.filter.isEnabled}
                cleanSelection={this.cleanSelection}
                onAdd={this.showAddVariable}
                onUpdate={() => { this.setState({ showUpdate: true }); }}
                onDelete={this.deleteRows}
                openModal={this.props.openModal}
                searchFieldRef={this.searchFieldRef}
                searchString={this.state.searchString}
                onSearch={searchString => { this.setState({ searchString }); }}
                onToggleAll={this.toggleVlmRows}
                onColumns={() => { this.setState({ showSelectColumn: true }); }}
            />
        );
    }

    deleteRows = () => {
        if (hasSelection(this.state)) {
            let deleteObj = getItemRefsRelatedOids(this.props.mdv, this.props.itemGroupOid, this.state.selectedRows, this.state.selectedVlmRows);
            this.props.deleteVariables({ itemGroupOid: this.props.itemGroupOid }, deleteObj);
            this.setState({ selectedRows: [], selectedVlmRows: {} });
        }
    }

    // Row Selection functions
    selection = () => ({
        isSelected: row => isVariableSelected(this.state, row),
        onSelect: this.onRowSelected,
        onSelectAll: this.onAllRowSelected,
    })

    onRowSelected = (row, isSelected) => {
        this.setState(state => withVariableSelected(state, row, isSelected));
        return true;
    }

    onAllRowSelected = (isSelected, rows) => {
        this.setState(allVariablesSelected(rows, isSelected));
        return true;
    }

    handleChangePage = (page) => {
        this.props.changeTablePageDetails({ groupOid: this.props.itemGroupOid, details: { page } });
    };

    handleChangeRowsPerPage = (rowsPerPage) => {
        this.props.updateMainUi({ rowsPerPage: { variableTab: rowsPerPage } });
    };

    render () {
        // Extract data required for the variable table
        const mdv = this.props.mdv;
        const variables = this.getData();
        // Get the number of variable level items (excluding VLM)
        const varNum = this.countVariables();
        // If pagination is enabled, show only some variables, do not apply pagination rules to VLM
        const rowsPerPage = this.props.rowsPerPage;
        const page = shownPage(this.props.enableTablePagination, rowsPerPage, this.props.tabSettings.pagination, this.props.itemGroupOid, varNum);
        // Value levels are on the page of their variable
        const dataToShow = this.props.enableTablePagination ? pageRows(variables, page, rowsPerPage, row => row.vlmLevel > 0) : variables;

        // Selected records for the Update Form
        const updateItems = this.state.showUpdate || this.state.showSelectColumn
            ? selectedItems(mdv, this.props.itemGroupOid, this.state)
            : undefined;

        return (
            <div>
                <h3 className={this.props.classes.tableTitle}>
                    {mdv.itemGroups[this.props.itemGroupOid].name + ' (' + getDescription(mdv.itemGroups[this.props.itemGroupOid]) + ')'}
                    <Fab
                        size='small'
                        color='default'
                        onClick={this.props.openDrawer}
                        className={this.props.classes.drawerButton}
                    >
                        <OpenDrawer/>
                    </Fab>
                </h3>
                { this.renderToolBar() }
                <DataTable
                    columns={this.state.columns}
                    data={dataToShow}
                    editable={!this.props.reviewMode && !this.props.showRowSelect}
                    onBeforeSaveCell={this.onBeforeSaveCell}
                    keyboardNav={!this.props.showRowSelect}
                    selection={this.props.showRowSelect ? this.selection() : undefined}
                    rowClassName={variableRowClassName}
                    compare={compareRows}
                    resetKey={this.props.itemGroupOid}
                />
                { this.props.enableTablePagination &&
                        <TablePager
                            count={varNum}
                            page={page}
                            rowsPerPage={rowsPerPage}
                            shownRows={dataToShow.length}
                            onPageChange={this.handleChangePage}
                            onRowsPerPageChange={this.handleChangeRowsPerPage}
                        />
                }
                { this.state.anchorEl !== null &&
                        <ItemMenu
                            onClose={this.menu.close}
                            onAddVariable={ (orderNumber) => { this.setState({ showAddVariable: true, insertPosition: orderNumber }); } }
                            itemMenuParams={this.state.menuParams}
                            anchorEl={this.state.anchorEl}
                        />
                }
                { this.state.showUpdate &&
                        <VariableTabUpdate
                            selectedItems={updateItems}
                            currentData={dataToShow}
                            itemGroupOid={this.props.itemGroupOid}
                            onClose={ () => { this.setState({ showUpdate: false }); } }
                        />
                }
                { this.state.showSelectColumn && (
                    <SelectColumns
                        onClose={ () => { this.setState({ showSelectColumn: false }); } }
                    />
                )
                }
                { this.state.showAddVariable && (
                    <AddVariable
                        itemGroupOid={this.props.itemGroupOid}
                        position={this.state.insertPosition}
                        onClose={ () => { this.setState({ showAddVariable: false }); } }
                    />
                )
                }
            </div>
        );
    }
}

ConnectedVariableTable.displayName = 'VariableTable';

const VariableTable = connect(mapStateToProps, mapDispatchToProps)(ConnectedVariableTable);
export default withStyles(VariableTable, styles);
