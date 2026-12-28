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

// The editors and formatters of the columns of the Variables table
import Grid from '@mui/material/Grid';
import ItemDescriptionEditor from 'editors/itemDescriptionEditor.js';
import RoleEditor from 'editors/roleEditor.js';
import MandatoryEditor from 'editors/mandatoryEditor.js';
import VariableLengthEditor from 'editors/variableLengthEditor.js';
import VariableCodeListFormatEditor from 'editors/variableCodeListFormatEditor.js';
import VariableNameLabelWhereClauseEditor from 'editors/variableNameLabelWhereClauseEditor.js';
import KeyOrderEditor from 'components/orderEditors/keyOrderEditor.js';
import DescriptionFormatter from 'formatters/descriptionFormatter.js';
import RoleFormatter from 'formatters/roleFormatter.js';
import VariableLengthFormatter from 'formatters/variableLengthFormatter.js';
import VariableCodeListFormatFormatter from 'formatters/variableCodeListFormatFormatter.js';
import VariableNameLabelWhereClauseFormatter from 'formatters/variableNameLabelWhereClauseFormatter.js';
import menuButton from 'components/menus/menuButton.js';
import { simpleSelectEditor } from 'tabs/shared/editors.js';
import { buildColumns } from 'tabs/shared/columns.js';
import { codeListEditorProps } from './rows.js';

// Editors
function itemDescriptionEditor (onUpdate, props) {
    return (<ItemDescriptionEditor onUpdate={ onUpdate } {...props}/>);
}

function variableNameLabelWhereClauseEditor (onUpdate, props) {
    return (<VariableNameLabelWhereClauseEditor onUpdate={ onUpdate } {...props}/>);
}

function variableLengthEditor (onUpdate, props) {
    return (<VariableLengthEditor onUpdate={ onUpdate } {...props}/>);
}

function variableCodeListFormatEditor (onUpdate, props) {
    return (<VariableCodeListFormatEditor onUpdate={ onUpdate } {...codeListEditorProps(props)}/>);
}

function keyOrderEditor (onUpdate, props) {
    return (<KeyOrderEditor onUpdate={ onUpdate } {...props}/>);
}

const rowSource = row => ({
    itemGroupOid: row.itemGroupOid,
    itemRefOid: row.itemRefOid,
    vlm: (row.vlmLevel === 1),
});

function roleEditor (onUpdate, props) {
    return (<RoleEditor onFinished={ onUpdate } roleAttrs={props.defaultValue} source={rowSource(props.row)}/>);
}

function mandatoryEditor (onUpdate, props) {
    return (<MandatoryEditor onFinished={ onUpdate } mandatory={props.defaultValue} source={rowSource(props.row)}/>);
}

// Formatters
function descriptionFormatter (cell, row) {
    return (<DescriptionFormatter value={cell} model={row.model} mdv={row.mdv}/>);
}

function variableCodeListFormatFormatter (cell, row) {
    return <VariableCodeListFormatFormatter value={cell} defineVersion={row.defineVersion}/>;
}

function variableLengthFormatter (cell, row) {
    if (row.dataType !== undefined) {
        return (<VariableLengthFormatter value={cell} defineVersion={row.defineVersion} dataType={row.dataType} row={row}/>);
    }
}

function keyOrderFormatter (cell, row) {
    return (
        <Grid container spacing={2}>
            <Grid>
                {cell.orderNumber}
            </Grid>
            {cell.keySequence !== undefined &&
                    <Grid>
                        <abbr title='Key Sequence'>K</abbr>: {cell.keySequence}
                    </Grid>
            }
        </Grid>
    );
}

const nameLabelWhereClauseFormatter = toggleVlmRow => (cell, row) => {
    const hasVlm = (row.valueList !== undefined);
    if (hasVlm) {
        let itemVlmState = 'collaps';
        if (row.vlmState !== undefined) {
            itemVlmState = row.vlmState;
        }
        return (
            <VariableNameLabelWhereClauseFormatter
                value={cell}
                defineVersion={row.defineVersion}
                toggleVlmRow={toggleVlmRow}
                itemOid={row.oid}
                hasVlm={hasVlm}
                state={itemVlmState}
                mdv={row.mdv}
            />
        );
    } else {
        return (
            <VariableNameLabelWhereClauseFormatter
                value={cell}
                defineVersion={row.defineVersion}
                mdv={row.mdv}
            />
        );
    }
};

function roleFormatter (cell, row) {
    return (<RoleFormatter roleAttrs={cell}/>);
}

const menuFormatter = openMenu => (cell, row) => menuButton({
    reviewCommentStats: row.reviewCommentStats,
    params: {
        oid: row.oid,
        itemRefOid: row.itemRefOid,
        itemGroupVLOid: row.itemGroupOid,
        vlmLevel: row.vlmLevel,
        hasVlm: (row.valueList !== undefined),
    },
    handleMenuOpen: openMenu,
});

export const buildVariableColumns = ({ stdColumns, showRowSelect, dataTypes, openMenu, toggleVlmRow }) => buildColumns(stdColumns, showRowSelect, {
    oid: {
        dataFormat: menuFormatter(openMenu),
    },
    keyOrder: {
        dataFormat: keyOrderFormatter,
        customEditor: { getElement: keyOrderEditor },
    },
    nameLabelWhereClause: {
        dataFormat: nameLabelWhereClauseFormatter(toggleVlmRow),
        customEditor: { getElement: variableNameLabelWhereClauseEditor },
    },
    dataType: {
        customEditor: { getElement: simpleSelectEditor, customEditorParameters: { options: dataTypes, optional: true } },
    },
    lengthAttrs: {
        dataFormat: variableLengthFormatter,
        customEditor: { getElement: variableLengthEditor },
    },
    roleAttrs: {
        dataFormat: roleFormatter,
        customEditor: { getElement: roleEditor },
    },
    mandatory: {
        customEditor: { getElement: mandatoryEditor },
    },
    codeListFormatAttrs: {
        dataFormat: variableCodeListFormatFormatter,
        customEditor: { getElement: variableCodeListFormatEditor },
    },
    description: {
        dataFormat: descriptionFormatter,
        customEditor: { getElement: itemDescriptionEditor },
    },
});

export function variableRowClassName (row) {
    if (row.specialHighlight === true) {
        return 'specialHighlight';
    }
    return row.vlmLevel > 0 ? 'vlmRow' : 'variableRow';
}
