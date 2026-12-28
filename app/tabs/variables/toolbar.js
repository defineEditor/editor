/***********************************************************************************
* This file is part of Visual Define-XML Editor. A program which allows to review  *
* and edit XML files created using the CDISC Define-XML standard.                  *
* Copyright (C) 2018, 2019 Dmitry Kolosov                                          *
* Copyright (C) 2026 Visual Define-XML Editor contributors                         *
*                                                                                  *
* Visual Define-XML Editor is free software: you can redistribute it and/or modify *
* it under the terms of version 3 of the GNU Affero General Public License         *
*                                                                                  *
* Visual Define-XML Editor is distributed in the hope that it will be useful,      *
* but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY   *
* or FITNESS FOR A PARTICULAR PURPOSE. See the GNU Affero General Public License   *
* version 3 (http://www.gnu.org/licenses/agpl-3.0.txt) for more details.           *
***********************************************************************************/

import Button from '@mui/material/Button';
import FilterListIcon from '@mui/icons-material/FilterList';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import CommentIcon from '@mui/icons-material/Comment';
import ArchiveIcon from '@mui/icons-material/Archive';
import VariableOrderEditor from 'components/orderEditors/variableOrderEditor.js';
import ToggleRowSelect from 'utils/toggleRowSelect.js';
import { TableToolbar, ButtonRow, AddButton, DeleteButton, ActionFab, ColumnsButton, SearchField } from 'tabs/shared/toolbar.js';

/** vlmGlobal: 'expand' or 'collaps', undefined when the dataset has no value levels */
const VariableToolbar = (props) => {
    const { classes, itemGroupOid, reviewMode, vlmGlobal } = props;
    const openComments = () => {
        props.openModal({
            type: 'REVIEW_COMMENT',
            props: { sources: { 'itemGroups': [itemGroupOid] } }
        });
    };
    const openImportMetadata = () => {
        props.openModal({
            type: 'IMPORT_METADATA',
        });
    };
    const openFilter = () => {
        props.openModal({
            type: 'FILTER',
            props: {
                source: 'editor',
                filterType: 'variable',
                itemGroupOid,
            }
        });
    };
    const buttons = (
        <ButtonRow className={classes.buttonGroup} spacing={1} sx={{ alignItems: 'center' }}>
            <ToggleRowSelect oid='overall' disabled={reviewMode} cleanSelection={props.cleanSelection}/>
            <AddButton disabled={reviewMode} onClick={props.onAdd}/>
            <Button variant='contained' disabled={reviewMode} onClick={props.onUpdate}>
                Update
            </Button>
            <DeleteButton disabled={!props.showRowSelect || reviewMode} onClick={props.onDelete}/>
            <VariableOrderEditor itemGroupOid={itemGroupOid}/>
            <ActionFab
                title='Show Comments'
                color={ props.commentPresent ? 'primary' : 'default' }
                onClick={openComments}
                className={classes.fabIcon}
            >
                <CommentIcon/>
            </ActionFab>
            <ActionFab title='Import Metadata' onClick={openImportMetadata} className={classes.fabIcon}>
                <ArchiveIcon/>
            </ActionFab>
        </ButtonRow>
    );

    return (
        <TableToolbar buttons={buttons}>
            <SearchField inputRef={props.searchFieldRef} classes={classes} value={props.searchString} onSearch={props.onSearch}/>
            { vlmGlobal !== undefined && (
                <Button variant="contained" onClick={() => { props.onToggleAll(vlmGlobal === 'collaps' ? 'expand' : 'collaps'); }}>
                    {vlmGlobal === 'collaps' ? 'Expand' : 'Collaps'} VLM
                    {vlmGlobal === 'collaps' ? <ExpandMoreIcon style={{ marginLeft: '7px' }}/> : <ExpandLessIcon style={{ marginLeft: '7px' }}/>}
                </Button>
            )}
            <Button
                variant={props.filterEnabled ? 'outlined' : 'contained'}
                color={props.filterEnabled ? 'primary' : 'default'}
                onClick={openFilter}
            >
                Filter
                <FilterListIcon style={{ marginLeft: '7px' }}/>
            </Button>
            <ColumnsButton onClick={props.onColumns}/>
        </TableToolbar>
    );
};

export default VariableToolbar;
