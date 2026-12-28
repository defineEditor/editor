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

// The columns of the Coded Values table
import CodedValueEditor from 'editors/codedValueEditor.js';
import menuButton from 'components/menus/menuButton.js';
import { simpleInputEditor } from 'tabs/shared/editors.js';
import { buildColumns } from 'tabs/shared/columns.js';
import { applyCodedValueColumnRules } from './columnRules.js';

function codedValueEditor (onUpdate, props) {
    return (<CodedValueEditor onUpdate={ onUpdate } {...props}/>);
}

/** openMenu gets the oid of the row */
export function buildCodedValueColumns ({ stdColumns, showRowSelect, codeList, openMenu }) {
    const columns = buildColumns(stdColumns, showRowSelect, {
        oid: {
            dataFormat: (cell, row) => menuButton({ params: row.oid, handleMenuOpen: openMenu }),
        },
        value: {
            customEditor: { getElement: codedValueEditor },
        },
        decode: {
            customEditor: { getElement: simpleInputEditor,
                customEditorParameters: { options:
                {
                    checkForSpecialChars: { type: 'Error' },
                    lengthLimit: { type: 'Error', maxLength: 200 },
                }
                } },
        },
        rank: {
            customEditor: { getElement: simpleInputEditor },
        },
        ccode: {
            customEditor: { getElement: simpleInputEditor },
        },
    });
    applyCodedValueColumnRules(columns, codeList);
    return columns;
}
