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
import { connect } from 'react-redux';
import { withStyles } from 'tss-react/mui';
import { shell } from 'platform';
import DataTable from 'components/table/dataTable.js';
import { pageRows } from 'components/table/paging.js';
import memoLast from 'utils/memoLast.js';
import deepEqual from 'utils/equal.js';
import Link from '@mui/material/Link';
import Public from '@mui/icons-material/Public';
import ArchiveIcon from '@mui/icons-material/Archive';
import CallMerge from '@mui/icons-material/CallMerge';
import AddCodeList from 'components/tableActions/addCodeList.js';
import openCodeList from 'utils/openCodeList.js';
import getCodeListsDataAsText from 'utils/getCodeListsDataAsText.js';
import CodeListOrderEditor from 'components/orderEditors/codeListOrderEditor.js';
import CodeListTypeSelectEditor from 'editors/codeListTypeSelectEditor.js';
import LinkedCodeListEditor from 'editors/linkedCodeListEditor.js';
import CodeListFormatNameEditor from 'editors/codeListFormatNameEditor.js';
import CodeListStandardEditor from 'editors/codeListStandardEditor.js';
import ExternalCodeListEditor from 'editors/externalCodeListEditor.js';
import SelectColumns from 'components/utils/selectColumns.js';
import setScrollPosition from 'utils/setScrollPosition.js';
import CodeListMenu from 'components/menus/codeListMenu.js';
import menuButton from 'components/menus/menuButton.js';
import ToggleRowSelect from 'utils/toggleRowSelect.js';
import getSourceLabels from 'utils/getSourceLabels.js';
import { getReviewCommentStats } from 'utils/reviewCommentUtils.js';
import {
    updateCodeList,
    updateCodeListStandard,
    openModal,
    updateExternalCodeList,
    deleteCodeLists,
    updateMainUi,
    changeTablePageDetails,
} from 'actions/index.js';
import { simpleInputEditor, simpleSelectEditor } from 'tabs/shared/editors.js';
import { buildColumns, columnsFromProps } from 'tabs/shared/columns.js';
import { oidSelection } from 'tabs/shared/selection.js';
import { rowMenu } from 'tabs/shared/rowMenu.js';
import { handleTableKeys } from 'tabs/shared/keys.js';
import { codeListsPage, shownPage } from 'tabs/shared/paging.js';
import { matchingRows } from 'tabs/shared/search.js';
import { TableToolbar, ButtonRow, AddButton, DeleteButton, ActionFab, ColumnsButton, SearchField, searchStyles } from 'tabs/shared/toolbar.js';
import TablePager from 'tabs/shared/pager.js';

const styles = theme => ({
    buttonGroup: {
        marginLeft: theme.spacing(2),
    },
    fab: {
        transform: 'translate(0%, -6%)',
    },
    ...searchStyles,
});

// Redux functions
const mapDispatchToProps = dispatch => {
    return {
        updateCodeList: (oid, updateObj) => dispatch(updateCodeList(oid, updateObj)),
        updateCodeListStandard: (oid, updateObj) => dispatch(updateCodeListStandard(oid, updateObj)),
        openModal: (updateObj) => dispatch(openModal(updateObj)),
        updateExternalCodeList: (oid, updateObj) => dispatch(updateExternalCodeList(oid, updateObj)),
        deleteCodeLists: (deleteObj) => dispatch(deleteCodeLists(deleteObj)),
        updateMainUi: (updateObj) => dispatch(updateMainUi(updateObj)),
        changeTablePageDetails: (updateObj) => dispatch(changeTablePageDetails(updateObj)),
    };
};

const mapStateToProps = state => {
    let reviewMode = state.present.ui.main.reviewMode || state.present.settings.editor.onlyArmEdit;
    return {
        mdv: state.present.odm.study.metaDataVersion,
        codeLists: state.present.odm.study.metaDataVersion.codeLists,
        codeListOrder: state.present.odm.study.metaDataVersion.order.codeListOrder,
        standards: state.present.odm.study.metaDataVersion.standards,
        stdCodeLists: state.present.stdCodeLists,
        stdConstants: state.present.stdConstants,
        defineVersion: state.present.odm.study.metaDataVersion.defineVersion,
        tabs: state.present.ui.tabs,
        tabSettings: state.present.ui.tabs.settings[state.present.ui.tabs.currentTab],
        showRowSelect: state.present.ui.tabs.settings[state.present.ui.tabs.currentTab].rowSelect['overall'],
        reviewMode,
        showDeleteCodeListWarning: state.present.settings.popUp.onCodeListDelete,
        enableTablePagination: state.present.settings.editor.enableTablePagination,
        rowsPerPage: state.present.ui.main.rowsPerPage.codeListTab,
        reviewComments: state.present.odm.reviewComments,
    };
};

// Editor functions
function codeListStandardEditor (onUpdate, props) {
    if (props.row.codeListType !== 'external') {
        return (<CodeListStandardEditor onUpdate={onUpdate} {...props}/>);
    } else {
        return (<ExternalCodeListEditor onUpdate={onUpdate} {...props}/>);
    }
}

function codeListFormatNameEditor (onUpdate, props) {
    return (<CodeListFormatNameEditor onUpdate={onUpdate} {...props}/>);
}

function codeListTypeSelectEditor (onUpdate, props) {
    return (<CodeListTypeSelectEditor onUpdate={onUpdate} {...props} autoFocus={true}/>);
}

function linkedCodeListEditor (onUpdate, props) {
    return (<LinkedCodeListEditor onUpdate={onUpdate} {...props}/>);
}

function openLink (event) {
    event.preventDefault();
    shell.openExternal(event.target.href);
}

// Formatter functions
function codeListStandardFormatter (cell, row) {
    if (row.codeListType === 'external') {
        let result = '';
        if (cell.href === undefined) {
            result = <div>{(cell.dictionary || '') + ' Version:' + (cell.version || '')}</div>;
        } else if (cell.href !== undefined) {
            result = <a onClick={openLink} href={cell.href}>{(cell.dictionary || '') + ' Version:' + (cell.version || '')}</a>;
        }
        if (cell.ref !== undefined) {
            result = <div>{result}<span> Ref: {cell.ref}</span></div>;
        }
        return result;
    } else if (row.standardDescription !== undefined) {
        return (
            <React.Fragment>
                <div>{row.standardDescription}
                    <br/> {cell.cdiscSubmissionValue}
                </div>
                <Link
                    variant='body2'
                    onClick={(event) => {
                        event.preventDefault();
                        openCodeList(row.stdCodeListOid, cell.standardOid);
                    }}
                    style = {{ color: 'var(--mui-palette-primary-main)' }}
                    href='blank'
                >
                    {cell.cdiscSubmissionValue}
                </Link>
            </React.Fragment>
        );
    }
}

function codeListTypeFormatter (cell, row) {
    if (cell !== undefined) {
        let typeDecode;
        row.stdConstants.codeListTypes.some(type => {
            if (type.hasOwnProperty(cell)) {
                typeDecode = type[cell];
                return true;
            }
            return false;
        });
        return (typeDecode);
    }
}

class ConnectedCodeListTable extends React.Component {
    constructor (props) {
        super(props);

        this.searchFieldRef = React.createRef();
        this.memoRows = memoLast();
        this.selector = oidSelection(this);
        this.menu = rowMenu(this);

        const editorFormatters = {
            oid: {
                dataFormat: this.menuFormatter,
            },
            name: {
                customEditor: { getElement: simpleInputEditor,
                    customEditorParameters: { options:
                    {
                        checkForSpecialChars: { type: 'Note' },
                    }
                    } },
            },
            codeListType: {
                dataFormat: codeListTypeFormatter,
                customEditor: { getElement: codeListTypeSelectEditor, customEditorParameters: { options: props.stdConstants.codeListTypes } },
            },
            dataType: {
                customEditor: { getElement: simpleSelectEditor, customEditorParameters: { options: props.stdConstants.dataTypes } },
            },
            formatName: {
                customEditor: { getElement: codeListFormatNameEditor },
            },
            linkedCodeList: {
                customEditor: { getElement: linkedCodeListEditor },
            },
            standardData: {
                dataFormat: codeListStandardFormatter,
                customEditor: { getElement: codeListStandardEditor },
            },
        };

        this.state = {
            columns: buildColumns(props.stdConstants.columns.codeLists, props.showRowSelect, editorFormatters),
            anchorEl: null,
            selectedRows: [],
            menuParams: {},
            showAddCodeList: false,
            insertPosition: null,
            showSelectColumn: false,
            searchString: '',
        };
    }

    static getDerivedStateFromProps (nextProps, prevState) {
        return columnsFromProps(nextProps, prevState);
    }

    componentDidMount () {
        setScrollPosition(this.props.tabs);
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
                    groupOid: codeListsPage,
                    rowCount: () => this.getData().length,
                    rowsPerPage: this.props.rowsPerPage,
                    onChange: this.handleChangePage,
                }
                : undefined,
            onAdd: this.props.reviewMode ? undefined : this.showAddCodeList,
            searchField: this.searchFieldRef,
        });
    }

    showAddCodeList = () => {
        this.setState({ showAddCodeList: true, insertPosition: null });
    }

    menuFormatter = (cell, row) => {
        let codeListMenuParams = {
            codeListOid: row.oid,
            codeListType: row.codeListType,
        };
        return menuButton({
            reviewCommentStats: row.reviewCommentStats,
            params: codeListMenuParams,
            handleMenuOpen: this.menu.open
        });
    }

    onBeforeSaveCell = (row, cellName, cellValue) => {
        if (['linkedCodeList'].includes(cellName)) {
            // For this cells reducers are called within the editor
            return true;
        }
        // Update on if the value changed
        if (!deepEqual(row[cellName], cellValue)) {
            let updateObj = {};
            if (cellName === 'standardData' && row.codeListType !== 'external') {
                if (!deepEqual(cellValue, row[cellName])) {
                    updateObj = { ...cellValue };
                    if (cellValue.standardOid !== undefined && cellValue.alias !== undefined && this.props.stdCodeLists.hasOwnProperty(cellValue.standardOid)) {
                        let standardCodeListOid = this.props.stdCodeLists[cellValue.standardOid].nciCodeOids[cellValue.alias.name];
                        updateObj.standardCodeList = this.props.stdCodeLists[cellValue.standardOid].codeLists[standardCodeListOid];
                    }
                    this.props.updateCodeListStandard(row.oid, updateObj);
                }
            } else if (cellName === 'standardData' && row.codeListType === 'external') {
                updateObj = cellValue;
                this.props.updateExternalCodeList(row.oid, updateObj);
            } else {
                updateObj[cellName] = cellValue;
                this.props.updateCodeList(row.oid, updateObj);
            }
        }
        return true;
    }

    renderToolBar = () => {
        const { classes, reviewMode, showRowSelect } = this.props;
        const openImportMetadata = () => {
            this.props.openModal({
                type: 'IMPORT_METADATA',
                props: { tab: 'codeLists' }
            });
        };
        const buttons = (
            <ButtonRow className={classes.buttonGroup} spacing={1} sx={{ alignItems: 'center' }}>
                <ToggleRowSelect oid='overall' disabled={reviewMode} cleanSelection={this.selector.clean}/>
                <AddButton disabled={reviewMode} onClick={this.showAddCodeList}/>
                <DeleteButton disabled={!showRowSelect || reviewMode} onClick={this.deleteRows}/>
                <ActionFab title='Populate Standard Codelists' onClick={this.attachStandardCodeList} className={classes.fab} disabled={reviewMode}>
                    <Public/>
                </ActionFab>
                <ActionFab title='Link Decoded and Enumerated Codelists' onClick={this.linkCodeLists} className={classes.fab} disabled={reviewMode}>
                    <CallMerge/>
                </ActionFab>
                <CodeListOrderEditor/>
                <ActionFab title='Import Metadata' onClick={openImportMetadata} className={classes.fab}>
                    <ArchiveIcon/>
                </ActionFab>
            </ButtonRow>
        );

        return (
            <TableToolbar buttons={buttons}>
                <SearchField
                    inputRef={this.searchFieldRef}
                    classes={classes}
                    value={this.state.searchString}
                    onSearch={searchString => { this.setState({ searchString }); }}
                />
                <ColumnsButton onClick={() => { this.setState({ showSelectColumn: true }); }}/>
            </TableToolbar>
        );
    }

    attachStandardCodeList = () => {
        this.props.openModal({
            type: 'POPULATE_STD_CODELISTS',
            props: {}
        });
    }

    linkCodeLists = () => {
        this.props.openModal({
            type: 'LINK_CODELISTS',
            props: {},
        });
    }

    deleteRows = () => {
        this.selector.deleteSelected(this.deleteCodeLists);
    }

    deleteCodeLists = (codeListOids) => {
        const codeLists = this.props.codeLists;
        let itemDefOids = [];
        let reviewCommentOids = { codeLists: {} };
        codeListOids.forEach(codeListOid => {
            // Get the list of ItemOIDs for which the codelists should be removed;
            codeLists[codeListOid].sources.itemDefs.forEach(itemDefOid => {
                itemDefOids.push(itemDefOid);
            });
            // Get review comments
            codeLists[codeListOid].reviewCommentOids.forEach(rcOid => {
                if (reviewCommentOids.codeLists[rcOid] === undefined) {
                    reviewCommentOids.codeLists[rcOid] = [];
                }
                if (!reviewCommentOids.codeLists[rcOid].includes(codeListOid)) {
                    reviewCommentOids.codeLists[rcOid].push(codeListOid);
                }
            });
        });
        let deleteObj = {
            codeListOids,
            itemDefOids,
            reviewCommentOids,
        };
        // check if the prompt option is enabled and codelist being deleted are used by variables
        if (this.props.showDeleteCodeListWarning && itemDefOids.length !== 0) {
            // if the check is enabled and codelists are used by some variables, open modal to confirm deletion
            this.props.openModal({
                type: 'DELETE_CODELISTS',
                props: { deleteObj }
            });
        } else {
            // otherwise, delete the codelists straightaway
            this.props.deleteCodeLists(deleteObj);
        }
    }

    getData = () => this.memoRows([
        this.props.codeListOrder, this.props.mdv, this.props.standards, this.props.stdCodeLists, this.props.stdConstants,
        this.props.defineVersion, this.props.reviewComments, this.state.searchString, this.state.columns,
    ], this.buildData)

    buildData = () => {
        const { codeListOrder, codeLists, mdv, standards } = this.props;
        let result = [];
        // Handle Search
        let filteredOids = new Set();
        const searchString = this.state.searchString;
        if (searchString) {
            const data = matchingRows(getCodeListsDataAsText({
                codeLists,
                mdv,
                standards,
                defineVersion: this.props.defineVersion,
                columns: this.state.columns,
            }), searchString);
            filteredOids = new Set(data.map(row => (row.oid)));
        }

        codeListOrder
            .filter(codeListOid => (!searchString || filteredOids.has(codeListOid)))
            .forEach((codeListOid, index) => {
                const originCL = codeLists[codeListOid];
                let currentCL = {
                    oid: originCL.oid,
                    name: originCL.name,
                    dataType: originCL.dataType,
                    codeListType: originCL.codeListType,
                    formatName: originCL.formatName,
                    orderNumber: originCL.orderNumber,
                    linkedCodeListOid: originCL.linkedCodeListOid,
                    linkedCodeList: originCL.linkedCodeListOid !== undefined ? codeLists[originCL.linkedCodeListOid].name : undefined,
                    defineVersion: this.props.defineVersion,
                    stdConstants: this.props.stdConstants,
                };
                let sources = getSourceLabels(originCL.sources, this.props.mdv);
                if (sources.hasOwnProperty('itemDefs')) {
                    currentCL.usedBy = sources.itemDefs.join('\n');
                } else {
                    currentCL.usedBy = '';
                }
                if (originCL.codeListType !== 'external') {
                    currentCL.standardData = {
                        alias: originCL.alias,
                        standardOid: originCL.standardOid,
                        cdiscSubmissionValue: originCL.cdiscSubmissionValue,
                    };
                } else {
                    currentCL.standardData = { ...originCL.externalCodeList };
                }
                if (originCL.standardOid !== undefined && this.props.standards.hasOwnProperty(originCL.standardOid)) {
                    let standard = this.props.standards[originCL.standardOid];
                    currentCL.standardDescription = standard.name + ' ' + standard.publishingSet + ' ver. ' + standard.version;
                    const stdCodeLists = this.props.stdCodeLists;
                    if (stdCodeLists[originCL.standardOid] && originCL.alias &&
                        originCL.alias.name && stdCodeLists[originCL.standardOid].nciCodeOids[originCL.alias.name] !== undefined
                    ) {
                        currentCL.stdCodeListOid = stdCodeLists[originCL.standardOid].nciCodeOids[originCL.alias.name];
                    }
                } else {
                    currentCL.standardDescription = undefined;
                }
                // Review comments
                if (originCL.reviewCommentOids.length > 0) {
                    currentCL.reviewCommentStats = getReviewCommentStats(originCL.reviewCommentOids, this.props.reviewComments);
                }
                // Number of codes
                if (originCL.codeListType !== 'external' && originCL.itemOrder) {
                    currentCL.numCodes = originCL.itemOrder.length;
                }
                result[index] = currentCL;
            });

        return result;
    }

    handleChangePage = (page) => {
        this.props.changeTablePageDetails({ groupOid: codeListsPage, details: { page } });
    };

    handleChangeRowsPerPage = (rowsPerPage) => {
        this.props.updateMainUi({ rowsPerPage: { codeListTab: rowsPerPage } });
    };

    render () {
        let codeLists = this.getData();

        const itemNum = codeLists.length;
        const rowsPerPage = this.props.rowsPerPage;
        const page = shownPage(this.props.enableTablePagination, rowsPerPage, this.props.tabSettings.pagination, codeListsPage, codeLists.length);
        const dataToShow = this.props.enableTablePagination ? pageRows(codeLists, page, rowsPerPage) : codeLists;

        return (
            <React.Fragment>
                { this.renderToolBar() }
                <DataTable
                    columns={this.state.columns}
                    data={dataToShow}
                    editable={!this.props.reviewMode && !this.props.showRowSelect}
                    onBeforeSaveCell={this.onBeforeSaveCell}
                    keyboardNav={!this.props.showRowSelect}
                    selection={this.props.showRowSelect ? this.selector.selection() : undefined}
                />
                { this.state.anchorEl !== null &&
                        <CodeListMenu onClose={this.menu.close} codeListMenuParams={this.state.menuParams} anchorEl={this.state.anchorEl}/>
                }
                { this.state.showSelectColumn && (
                    <SelectColumns
                        onClose={ () => { this.setState({ showSelectColumn: false }); } }
                    />
                )}
                { this.state.showAddCodeList && (
                    <AddCodeList
                        position={this.state.insertPosition}
                        onClose={ () => { this.setState({ showAddCodeList: false }); } }
                    />
                )}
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
            </React.Fragment>
        );
    }
}

ConnectedCodeListTable.displayName = 'codeListTable';

const CodeListTable = connect(mapStateToProps, mapDispatchToProps)(ConnectedCodeListTable);
export default withStyles(CodeListTable, styles);
