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
import DataTable from 'components/table/dataTable.js';
import { pageRows } from 'components/table/paging.js';
import memoLast from 'utils/memoLast.js';
import { connect } from 'react-redux';
import deepEqual from 'utils/equal.js';
import Fab from '@mui/material/Fab';
import { withStyles } from 'tss-react/mui';
import OpenDrawer from '@mui/icons-material/VerticalSplit';
import Typography from '@mui/material/Typography';
import SelectColumns from 'components/utils/selectColumns.js';
import CodedValueMenu from 'components/menus/codedValueMenu.js';
import getColumnHiddenStatus from 'utils/getColumnHiddenStatus.js';
import CodedValueSelector from 'utils/codedValueSelector.js';
import {
    updateCodedValue,
    addCodedValue,
    deleteCodedValues,
    selectGroup,
    updateMainUi,
    changeTablePageDetails,
    openModal,
    openSnackbar,
} from 'actions/index.js';
import { oidSelection } from 'tabs/shared/selection.js';
import { rowMenu } from 'tabs/shared/rowMenu.js';
import { handleTableKeys } from 'tabs/shared/keys.js';
import { shownPage } from 'tabs/shared/paging.js';
import { restoreGroupScroll } from 'tabs/shared/scroll.js';
import { searchStyles } from 'tabs/shared/toolbar.js';
import TablePager from 'tabs/shared/pager.js';
import { buildCodedValueColumns } from 'tabs/codedValues/columns.js';
import { applyCodedValueColumnRules } from 'tabs/codedValues/columnRules.js';
import { buildCodedValueRows } from 'tabs/codedValues/rows.js';
import { codedValueUpdate, newExtendedValue } from 'tabs/codedValues/saveCell.js';
import { canAddCodedValue, isLinkedEnumeration, standardCodeList } from 'tabs/codedValues/standard.js';
import CodedValueToolbar from 'tabs/codedValues/toolbar.js';
import CodeListVariables from 'tabs/codedValues/codeListVariables.js';

const styles = theme => ({
    buttonGroup: {
        marginLeft: theme.spacing(2),
    },
    button: {
        margin: theme.spacing(1),
        transform: 'translate(0%, -6%)',
    },
    variableName: {
        marginLeft: theme.spacing(2),
    },
    fabIcon: {
        transform: 'translate(0, -5%)',
    },
    drawerButton: {
        marginLeft: theme.spacing(1),
        transform: 'translate(0%, -6%)',
    },
    link: {
        fontSize: '16px',
        color: theme.vars.palette.primary.main,
        cursor: 'pointer',
    },
    ...searchStyles,
});

// Redux functions
const mapDispatchToProps = dispatch => {
    return {
        updateCodedValue: (source, updateObj) => dispatch(updateCodedValue(source, updateObj)),
        addBlankCodedValue: (codeListOid, extendedValue) => dispatch(addCodedValue(codeListOid, { codedValue: '', orderNumber: undefined, extendedValue })),
        deleteCodedValues: (codeListOid, deletedOids) => dispatch(deleteCodedValues(codeListOid, deletedOids)),
        selectGroup: (updateObj) => dispatch(selectGroup(updateObj)),
        updateMainUi: (updateObj) => dispatch(updateMainUi(updateObj)),
        changeTablePageDetails: (updateObj) => dispatch(changeTablePageDetails(updateObj)),
        openModal: (updateObj) => dispatch(openModal(updateObj)),
        openSnackbar: (updateObj) => dispatch(openSnackbar(updateObj)),
    };
};

const mapStateToProps = state => {
    let reviewMode = state.present.ui.main.reviewMode || state.present.settings.editor.onlyArmEdit;
    return {
        codeLists: state.present.odm.study.metaDataVersion.codeLists,
        itemDefs: state.present.odm.study.metaDataVersion.itemDefs,
        itemGroups: state.present.odm.study.metaDataVersion.itemGroups,
        stdCodeLists: state.present.stdCodeLists,
        stdColumns: state.present.stdConstants.columns.codedValues,
        defineVersion: state.present.odm.study.metaDataVersion.defineVersion,
        lang: state.present.odm.study.metaDataVersion.lang,
        tabSettings: state.present.ui.tabs.settings[state.present.ui.tabs.currentTab],
        showRowSelect: state.present.ui.tabs.settings[state.present.ui.tabs.currentTab].rowSelect['overall'],
        tabNames: state.present.ui.tabs.tabNames,
        codedValuesTabIndex: state.present.ui.tabs.tabNames.indexOf('Coded Values'),
        reviewMode,
        enableTablePagination: state.present.settings.editor.enableTablePagination,
        stripWhitespacesForCodeValues: state.present.settings.editor.stripWhitespacesForCodeValues,
        allowNonExtCodeListExtension: state.present.settings.editor.allowNonExtCodeListExtension,
        rowsPerPage: state.present.ui.main.rowsPerPage.codedValuesTab,
    };
};

// The codelists of a row are used by the editors only, and the edited row is always rendered
const same = () => true;
const compareRows = { codeList: same, stdCodeList: same };

class ConnectedCodedValueTable extends React.Component {
    constructor (props) {
        super(props);
        const codeList = this.props.codeLists[this.props.codeListOid];

        this.searchFieldRef = React.createRef();
        this.memoRows = memoLast();
        this.selector = oidSelection(this);
        this.menu = rowMenu(this);

        this.state = {
            columns: buildCodedValueColumns({
                stdColumns: this.props.stdColumns,
                showRowSelect: this.props.showRowSelect,
                codeList,
                openMenu: this.handleMenuOpen,
            }),
            selectedRows: [],
            showSelectColumn: false,
            showCodedValueSelector: false,
            menuParams: {},
            codeListOid: this.props.codeListOid,
            setScrollY: false,
            anchorEl: null,
            addStdCodesOrderNumber: undefined,
            searchString: '',
        };
    }

    static getDerivedStateFromProps (nextProps, prevState) {
        let stateUpdate = {};
        // Store previous groupOid in state so it can be compared with when props change
        if (nextProps.codeListOid !== prevState.codeListOid) {
            stateUpdate.codeListOid = nextProps.codeListOid;
            stateUpdate.setScrollY = true;
            stateUpdate.selectedRows = [];
        }

        let columns = getColumnHiddenStatus(prevState.columns, nextProps.tabSettings.columns, nextProps.showRowSelect);
        if (!deepEqual(columns, prevState.columns)) {
            stateUpdate.columns = columns;
            applyCodedValueColumnRules(stateUpdate.columns, nextProps.codeLists[nextProps.codeListOid]);
        }

        if (Object.keys(stateUpdate).length > 0) {
            return ({ ...stateUpdate });
        } else {
            return null;
        }
    }

    setScroll () {
        // Restore previous tab scroll position for a specific codelist
        restoreGroupScroll(this.props.tabSettings.scrollPosition, this.props.codeListOid);
    }

    componentDidUpdate () {
        if (this.state.setScrollY) {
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
                    groupOid: this.props.codeListOid,
                    rowCount: () => this.getData().codedValues.length,
                    rowsPerPage: this.props.rowsPerPage,
                    onChange: this.handleChangePage,
                }
                : undefined,
            onAdd: canAddCodedValue(this.props.codeLists[this.props.codeListOid], this.props.reviewMode) ? this.addNewCodedValue : undefined,
            searchField: this.searchFieldRef,
        });
    }

    handleMenuOpen = (oid) => (event) => {
        const codeList = this.props.codeLists[this.props.codeListOid];
        this.menu.open({
            oid,
            codeListOid: this.props.codeListOid,
            hasStandard: codeList.standardOid !== undefined,
            enumAndHasLinked: isLinkedEnumeration(codeList),
        })(event);
    }

    handleShowCodedValueSelector = (orderNumber) => () => {
        this.setState({ showCodedValueSelector: true, addStdCodesOrderNumber: orderNumber });
    }

    addNewCodedValue = () => {
        const extendedValue = newExtendedValue(this.props.codeLists[this.props.codeListOid], this.props.stdCodeLists);
        this.props.addBlankCodedValue(this.props.codeListOid, extendedValue);
    }

    onBeforeSaveCell = (row, cellName, cellValue) => {
        const result = codedValueUpdate(row, cellName, cellValue, {
            codeList: this.props.codeLists[this.props.codeListOid],
            stdCodeLists: this.props.stdCodeLists,
            lang: this.props.lang,
            stripWhitespaces: this.props.stripWhitespacesForCodeValues,
            allowNonExtExtension: this.props.allowNonExtCodeListExtension,
        });
        if (result?.error !== undefined) {
            this.props.openSnackbar(result.error);
            return false;
        }
        if (result !== undefined) {
            this.props.updateCodedValue({
                codeListOid: this.props.codeListOid,
                oid: row.oid,
            }, result.update);
        }
        return true;
    }

    renderToolBar = () => {
        const codeList = this.props.codeLists[this.props.codeListOid];

        return (
            <CodedValueToolbar
                classes={this.props.classes}
                codeListOid={this.props.codeListOid}
                reviewMode={this.props.reviewMode}
                showRowSelect={this.props.showRowSelect}
                linkedEnumeration={isLinkedEnumeration(codeList)}
                hasStandard={codeList.standardOid !== undefined}
                commentPresent={codeList.reviewCommentOids !== undefined && codeList.reviewCommentOids.length > 0}
                cleanSelection={this.selector.clean}
                onAdd={this.addNewCodedValue}
                onDelete={this.deleteRows}
                onAddStdCodes={this.handleShowCodedValueSelector()}
                openModal={this.props.openModal}
                searchFieldRef={this.searchFieldRef}
                searchString={this.state.searchString}
                onSearch={searchString => { this.setState({ searchString }); }}
                onColumns={() => { this.setState({ showSelectColumn: true }); }}
            />
        );
    }

    deleteRows = () => {
        if (this.state.selectedRows.length > 0) {
            this.props.deleteCodedValues(this.props.codeListOid, this.state.selectedRows);
            this.setState({ selectedRows: [] });
        }
    }

    openLinkedCodelist = (codeListOid) => {
        const codedValuesTabIndex = this.props.tabNames.indexOf('Coded Values');
        let updateObj = {
            tabIndex: codedValuesTabIndex,
            groupOid: codeListOid,
            scrollPosition: {},
        };
        this.props.selectGroup(updateObj);
    }

    openDataset = (itemGroupOid) => {
        const datasetTabIndex = this.props.tabNames.indexOf('Variables');
        let updateObj = {
            tabIndex: datasetTabIndex,
            groupOid: itemGroupOid,
            scrollPosition: {},
        };
        this.props.selectGroup(updateObj);
    }

    handleChangePage = (page) => {
        this.props.changeTablePageDetails({ groupOid: this.props.codeListOid, details: { page } });
    };

    handleChangeRowsPerPage = (rowsPerPage) => {
        this.props.updateMainUi({ rowsPerPage: { codedValuesTab: rowsPerPage } });
    };

    // The rows are built again only when what they are made of changes
    getData = () => {
        const codeList = this.props.codeLists[this.props.codeListOid];
        const stdCodeList = standardCodeList(codeList, this.props.stdCodeLists);
        const { searchString, columns } = this.state;
        return this.memoRows(
            [codeList, stdCodeList, this.props.defineVersion, searchString, columns],
            () => buildCodedValueRows({ codeList, stdCodeList, defineVersion: this.props.defineVersion, searchString, columns })
        );
    }

    render () {
        const { classes } = this.props;
        // Extract data required for the variable table
        const codeList = this.props.codeLists[this.props.codeListOid];

        // If codelist is enumerated and linked, do not allow editing
        const nonEditable = isLinkedEnumeration(codeList);
        const stdCodeList = standardCodeList(codeList, this.props.stdCodeLists);
        // Whether codeList can be extended with new values
        let codeListExtensible;
        if (stdCodeList !== undefined) {
            codeListExtensible = stdCodeList.codeListExtensible;
        }
        const { codeListTitle, codedValues } = this.getData();

        const itemNum = codedValues.length;
        const rowsPerPage = this.props.rowsPerPage;
        const page = shownPage(this.props.enableTablePagination, rowsPerPage, this.props.tabSettings.pagination, this.props.codeListOid, codedValues.length);
        const dataToShow = this.props.enableTablePagination ? pageRows(codedValues, page, rowsPerPage) : codedValues;

        return (
            <React.Fragment>
                <h3 style={{ marginTop: '20px', marginBottom: '10px', color: 'var(--mui-palette-text-secondary)' }}>
                    {codeListTitle}
                    <Fab
                        size='small'
                        color='default'
                        onClick={this.props.openDrawer}
                        className={classes.drawerButton}
                    >
                        <OpenDrawer/>
                    </Fab>
                    {/* Potential optimization - move variable names generation to a component and do not update that often */}
                    <CodeListVariables
                        codeList={codeList}
                        itemDefs={this.props.itemDefs}
                        itemGroups={this.props.itemGroups}
                        className={classes.variableName}
                        onOpen={this.openDataset}
                    />
                </h3>
                { nonEditable && (
                    <React.Fragment>
                        <Typography variant='subtitle1' color='primary'>
                            This codelist is linked to&nbsp;
                            <span onClick={() => { this.openLinkedCodelist(codeList.linkedCodeListOid); }} className={classes.link}>
                                {this.props.codeLists[codeList.linkedCodeListOid].name}
                            </span>.
                            Update the linked codelist to change values of this codelist.
                        </Typography>
                        <br/>
                    </React.Fragment>
                )}
                { codeListExtensible === 'No' && (
                    <React.Fragment>
                        <Typography variant='body1'>
                            This codelist is not extensible.
                        </Typography>
                        <br/>
                    </React.Fragment>
                )}
                { this.renderToolBar() }
                <DataTable
                    columns={this.state.columns}
                    data={dataToShow}
                    editable={!nonEditable && !this.props.reviewMode && !this.props.showRowSelect}
                    onBeforeSaveCell={this.onBeforeSaveCell}
                    keyboardNav={!this.props.showRowSelect}
                    selection={this.props.showRowSelect ? this.selector.selection() : undefined}
                    compare={compareRows}
                    resetKey={this.props.codeListOid}
                />
                <CodedValueMenu
                    onClose={this.menu.close}
                    codedValueMenuParams={this.state.menuParams}
                    anchorEl={this.state.anchorEl}
                    onShowCodedValueSelector={this.handleShowCodedValueSelector}
                />
                { this.props.enableTablePagination &&
                        <TablePager
                            count={itemNum}
                            page={page}
                            rowsPerPage={rowsPerPage}
                            shownRows={dataToShow.length}
                            onPageChange={this.handleChangePage}
                            onRowsPerPageChange={this.handleChangeRowsPerPage}
                        />
                }
                { this.state.showSelectColumn && (
                    <SelectColumns
                        onClose={ () => { this.setState({ showSelectColumn: false }); } }
                    />
                )}
                { this.state.showCodedValueSelector && (
                    <CodedValueSelector
                        sourceCodeList={stdCodeList}
                        codeList={codeList}
                        orderNumber={this.state.addStdCodesOrderNumber}
                        onClose={ () => { this.setState({ showCodedValueSelector: false }); } }
                    />
                )}
            </React.Fragment>
        );
    }
}

ConnectedCodedValueTable.displayName = 'CodedValueTable';

const CodedValueTable = connect(mapStateToProps, mapDispatchToProps)(ConnectedCodedValueTable);
export default withStyles(CodedValueTable, styles);
