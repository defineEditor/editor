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
import DataTable from 'components/table/dataTable.js';
import deepEqual from 'utils/equal.js';
import ArchiveIcon from '@mui/icons-material/Archive';
import ResultDisplayOrderEditor from 'components/orderEditors/resultDisplayOrderEditor.js';
import ArmDescriptionEditor from 'editors/armDescriptionEditor.js';
import ArmDescriptionFormatter from 'formatters/armDescriptionFormatter.js';
import SelectColumns from 'components/utils/selectColumns.js';
import setScrollPosition from 'utils/setScrollPosition.js';
import ResultDisplayMenu from 'components/menus/resultDisplayMenu.js';
import menuButton from 'components/menus/menuButton.js';
import AddResultDisplay from 'components/tableActions/addResultDisplay.js';
import ToggleRowSelect from 'utils/toggleRowSelect.js';
import getArmResultDisplayOids from 'utils/getArmResultDisplayOids.js';
import { getReviewCommentStats } from 'utils/reviewCommentUtils.js';
import {
    updateResultDisplay,
    deleteResultDisplays,
    openModal,
} from 'actions/index.js';
import { simpleInputEditor } from 'tabs/shared/editors.js';
import { buildColumns, columnsFromProps } from 'tabs/shared/columns.js';
import { oidSelection } from 'tabs/shared/selection.js';
import { rowMenu } from 'tabs/shared/rowMenu.js';
import { handleTableKeys } from 'tabs/shared/keys.js';
import { TableToolbar, ButtonRow, AddButton, DeleteButton, ActionFab, ColumnsButton } from 'tabs/shared/toolbar.js';

const styles = theme => ({
    buttonGroup: {
        marginLeft: theme.spacing(2),
    },
    fabIcon: {
        transform: 'translate(0, -5%)',
    },
});

// Redux functions
const mapDispatchToProps = dispatch => {
    return {
        updateResultDisplay: (updateObj) => dispatch(updateResultDisplay(updateObj)),
        deleteResultDisplays: (deleteObj) => dispatch(deleteResultDisplays(deleteObj)),
        openModal: (updateObj) => dispatch(openModal(updateObj)),
    };
};

const mapStateToProps = state => {
    return {
        analysisResultDisplays: state.present.odm.study.metaDataVersion.analysisResultDisplays,
        leafs: state.present.odm.study.metaDataVersion.leafs,
        stdConstants: state.present.stdConstants,
        defineVersion: state.present.odm.study.metaDataVersion.defineVersion,
        tabs: state.present.ui.tabs,
        tabSettings: state.present.ui.tabs.settings[state.present.ui.tabs.currentTab],
        showRowSelect: state.present.ui.tabs.settings[state.present.ui.tabs.currentTab].rowSelect['overall'],
        reviewMode: state.present.ui.main.reviewMode,
        reviewComments: state.present.odm.reviewComments,
    };
};

// Editor functions
function descriptionEditor (onUpdate, props) {
    return (<ArmDescriptionEditor onUpdate={onUpdate} description={props.defaultValue} {...props}/>);
}

// Formatter functions
function descriptionFormatter (cell, row) {
    return (<ArmDescriptionFormatter description={cell} leafs={row.leafs}/>);
}

class ConnectedResultDisplayTable extends React.Component {
    constructor (props) {
        super(props);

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
            description: {
                dataFormat: descriptionFormatter,
                customEditor: { getElement: descriptionEditor },
            },
        };

        this.state = {
            columns: buildColumns(props.stdConstants.columns.resultDisplays, props.showRowSelect, editorFormatters),
            anchorEl: null,
            selectedRows: [],
            menuParams: {},
            showSelectColumn: false,
            showAddResultDisplay: false,
            insertPosition: null,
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
            onAdd: this.props.reviewMode ? undefined : this.showAddResultDisplay,
        });
    }

    showAddResultDisplay = () => {
        this.setState({ showAddResultDisplay: true, insertPosition: null });
    }

    menuFormatter = (cell, row) => {
        return menuButton({
            reviewCommentStats: row.reviewCommentStats,
            params: { resultDisplayOid: row.oid },
            handleMenuOpen: this.menu.open
        });
    }

    onBeforeSaveCell = (row, cellName, cellValue) => {
        if (cellName === 'description') {
            // Action is handled within the editor
            return true;
        } else {
            // Update on if the value changed
            if (!deepEqual(row[cellName], cellValue)) {
                let updateObj = { oid: row.oid, updates: { [cellName]: cellValue } };
                this.props.updateResultDisplay(updateObj);
            }
            return true;
        }
    }

    renderToolBar = () => {
        const { classes, reviewMode, showRowSelect } = this.props;
        const openImportMetadata = () => {
            this.props.openModal({
                type: 'IMPORT_METADATA',
                props: { tab: 'resultDisplays' }
            });
        };
        const buttons = (
            <ButtonRow className={classes.buttonGroup}>
                <ToggleRowSelect oid='overall' disabled={reviewMode} cleanSelection={this.selector.clean}/>
                <AddButton disabled={reviewMode} onClick={this.showAddResultDisplay}/>
                <DeleteButton disabled={!showRowSelect || reviewMode} onClick={this.deleteRows}/>
                <ResultDisplayOrderEditor/>
                <ActionFab title='Import Metadata' onClick={openImportMetadata} className={classes.fabIcon}>
                    <ArchiveIcon/>
                </ActionFab>
            </ButtonRow>
        );

        return (
            <TableToolbar buttons={buttons}>
                <ColumnsButton onClick={() => { this.setState({ showSelectColumn: true }); }}/>
            </TableToolbar>
        );
    }

    deleteRows = () => {
        let analysisResults = this.props.analysisResultDisplays.analysisResults;
        let resultDisplays = this.props.analysisResultDisplays.resultDisplays;
        let resultDisplayOids = this.state.selectedRows;
        const { commentOids, whereClauseOids, analysisResultOids, reviewCommentOids } = getArmResultDisplayOids(resultDisplays, analysisResults, resultDisplayOids);
        let deleteObj = {
            resultDisplayOids,
            analysisResultOids,
            commentOids,
            whereClauseOids,
            reviewCommentOids,
        };
        this.props.deleteResultDisplays(deleteObj);
        this.setState({ selectedRows: [] });
    }

    render () {
        let tableData = [];
        // Extract data required for the table
        const resultDisplays = this.props.analysisResultDisplays.resultDisplays;
        const resultDisplayOrder = this.props.analysisResultDisplays.resultDisplayOrder;
        resultDisplayOrder.forEach((resultDisplayOid, index) => {
            const resultDisplay = resultDisplays[resultDisplayOid];
            let row = {
                oid: resultDisplay.oid,
                name: resultDisplay.name,
                description: { descriptions: resultDisplay.descriptions, documents: resultDisplay.documents },
                leafs: this.props.leafs,
            };
            // Review comments
            if (resultDisplay.reviewCommentOids.length > 0) {
                row.reviewCommentStats = getReviewCommentStats(resultDisplay.reviewCommentOids, this.props.reviewComments);
            }
            tableData[index] = row;
        });

        return (
            <React.Fragment>
                { this.renderToolBar() }
                <DataTable
                    columns={this.state.columns}
                    data={tableData}
                    editable={!this.props.reviewMode && !this.props.showRowSelect}
                    onBeforeSaveCell={this.onBeforeSaveCell}
                    keyboardNav={!this.props.showRowSelect}
                    selection={this.props.showRowSelect ? this.selector.selection() : undefined}
                />
                { this.state.anchorEl !== null &&
                        <ResultDisplayMenu
                            onClose={this.menu.close}
                            resultDisplaysMenuParams={this.state.menuParams}
                            anchorEl={this.state.anchorEl}
                            onAddVariable={ (orderNumber) => { this.setState({ showAddResultDisplay: true, insertPosition: orderNumber }); } }
                        />
                }
                { this.state.showSelectColumn && (
                    <SelectColumns
                        onClose={ () => { this.setState({ showSelectColumn: false }); } }
                    />
                )
                }
                { this.state.showAddResultDisplay && (
                    <AddResultDisplay
                        position={this.state.insertPosition}
                        onClose={ () => { this.setState({ showAddResultDisplay: false }); } }
                    />
                )
                }
            </React.Fragment>
        );
    }
}

ConnectedResultDisplayTable.displayName = 'ResultDisplayTable';

const ResultDisplayTable = connect(mapStateToProps, mapDispatchToProps)(ConnectedResultDisplayTable);
export default withStyles(ResultDisplayTable, styles);
