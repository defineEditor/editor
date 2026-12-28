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

// The buttons which open the datasets whose variables use the codelist
import { useState } from 'react';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import Menu from 'components/utils/menu.js';
import { codeListUse } from './usedBy.js';

const CodeListVariables = ({ codeList, itemDefs, itemGroups, className, onOpen }) => {
    const [anchorEl, setAnchorEl] = useState(null);
    const { shown, more } = codeListUse(codeList, itemDefs, itemGroups);

    const items = Object.keys(shown).map(variableName => (
        <Button
            key={variableName}
            onClick={() => { onOpen(shown[variableName]); }}
            variant='contained'
            className={className}>
            {variableName}
        </Button>
    ));

    if (Object.keys(more).length > 0) {
        items.push(
            <Button
                key='more items'
                onClick={ (event) => { setAnchorEl(event.currentTarget); } }
                variant='contained'
                className={className}>
                MORE
            </Button>
        );
        items.push(
            <Menu
                anchorEl={anchorEl}
                open={Boolean(anchorEl)}
                key='menu items'
                onClose={ () => { setAnchorEl(null); } }
            >
                { Object.keys(more).map(variableName => (
                    <MenuItem
                        key={variableName}
                        onClick={() => { onOpen(more[variableName]); }}
                    >
                        {variableName}
                    </MenuItem>
                ))}
            </Menu>
        );
    }

    return items;
};

export default CodeListVariables;
