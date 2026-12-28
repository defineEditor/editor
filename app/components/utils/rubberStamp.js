/***********************************************************************************
 * This file is part of Visual Define-XML Editor. A program which allows to review  *
 * and edit XML files created using the CDISC Define-XML standard.                  *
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

import React from 'react';
import { keyframes } from '@emotion/react';
import Box from '@mui/material/Box';

const thunk = keyframes({
    from: { opacity: 0, transform: 'rotate(4deg) scale(2.2)' },
    '70%': { opacity: 1, transform: 'rotate(-7deg) scale(0.94)' },
    to: { transform: 'rotate(-5deg) scale(1)' },
});

const RubberStamp = ({ children }) => (
    <Box
        // A new text is stamped again
        key={children}
        sx={theme => ({
            px: 1.5,
            py: 0.75,
            border: '3px double',
            borderRadius: 1,
            color: 'secondary.main',
            fontFamily: theme.typography.h4.fontFamily,
            fontSize: '1rem',
            fontWeight: 800,
            textTransform: 'uppercase',
            letterSpacing: '0.06em',
            transform: 'rotate(-5deg)',
            // The theme without animations has no transitions
            animation: theme.transitions.create('transform') === 'none' ? 'none' : `${thunk} 260ms ease-out`,
            '@media print': { display: 'none' },
        })}
    >
        {children}
    </Box>
);

export default RubberStamp;
