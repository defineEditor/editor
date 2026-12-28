// @ts-check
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

import clone from 'utils/clone.js';
import deepEqual from 'utils/equal.js';
import getColumnHiddenStatus from 'utils/getColumnHiddenStatus.js';

/** The standard columns of a table, united with their editors and formatters */
export function buildColumns (stdColumns, showRowSelect, editorFormatters) {
    const columns = clone(stdColumns);
    // The menu is not shown when selection is triggered
    if (Object.prototype.hasOwnProperty.call(columns, 'oid')) {
        columns.oid.hidden = showRowSelect;
    }
    Object.keys(columns).forEach(id => {
        columns[id] = { ...columns[id], ...editorFormatters[id] };
    });
    return columns;
}

/** getDerivedStateFromProps of a table without other derived state */
export function columnsFromProps (nextProps, prevState) {
    const columns = getColumnHiddenStatus(prevState.columns, nextProps.tabSettings.columns, nextProps.showRowSelect);
    return deepEqual(columns, prevState.columns) ? null : { columns };
}
