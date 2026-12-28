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
import CommentIcon from '@mui/icons-material/Comment';
import ArchiveIcon from '@mui/icons-material/Archive';
import CodedValueOrderEditor from 'components/orderEditors/codedValueOrderEditor.js';
import ToggleRowSelect from 'utils/toggleRowSelect.js';
import { TableToolbar, ButtonRow, AddButton, DeleteButton, ActionFab, ColumnsButton, SearchField } from 'tabs/shared/toolbar.js';

const CodedValueToolbar = (props) => {
    const { classes, codeListOid, reviewMode, linkedEnumeration } = props;
    const openComments = () => {
        props.openModal({
            type: 'REVIEW_COMMENT',
            props: { sources: { 'codeLists': [codeListOid] } }
        });
    };
    const openImportMetadata = () => {
        props.openModal({
            type: 'IMPORT_METADATA',
            props: { tab: 'codedValues' }
        });
    };
    const buttons = (
        <ButtonRow className={classes.buttonGroup}>
            <ToggleRowSelect oid='overall' disabled={reviewMode} cleanSelection={props.cleanSelection}/>
            <AddButton disabled={linkedEnumeration || reviewMode} onClick={props.onAdd}/>
            <DeleteButton disabled={!props.showRowSelect || linkedEnumeration || reviewMode} onClick={props.onDelete}/>
            <Button
                onClick={props.onAddStdCodes}
                disabled={!props.hasStandard || linkedEnumeration || reviewMode}
                variant='contained'>
                Add Std. Codes
            </Button>
            <CodedValueOrderEditor codeListOid={codeListOid}/>
            <ActionFab
                title='Review Comment'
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
            <ColumnsButton onClick={props.onColumns}/>
        </TableToolbar>
    );
};

export default CodedValueToolbar;
