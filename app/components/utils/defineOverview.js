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

import React, { useMemo } from 'react';
import { useSelector } from 'react-redux';
import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import RubberStamp from 'components/utils/rubberStamp.js';
import { getVerdict } from 'constants/cheekyTexts.js';
import { useCheeky } from 'utils/useCheeky.js';
import getDefineOverview from 'utils/getDefineOverview.js';

const countLabels = { datasets: 'Datasets', variables: 'Variables', codeLists: 'Codelists', documents: 'Documents' };

const measures = [
    { id: 'labelled', label: 'Variables with a label', none: 'No variables' },
    { id: 'origin', label: 'Variables with an origin', none: 'No variables' },
    { id: 'method', label: 'Derived variables with a method', none: 'No derived variables' },
];

// Rounded down, so that 100% means that nothing is missing
const percent = ({ done, total }) => Math.floor(100 * done / total);

const Meter = ({ label, none, value }) => {
    const share = value.total > 0 ? percent(value) : 0;
    const text = value.total > 0 ? `${value.done} of ${value.total} (${share}%)` : none;
    return (
        <>
            <Typography variant='body2' component='span'>{label}</Typography>
            <Box
                role='meter'
                aria-label={label}
                aria-valuemin={0}
                aria-valuemax={value.total}
                aria-valuenow={value.done}
                aria-valuetext={text}
                sx={{ height: 8, borderRadius: 1, overflow: 'hidden', bgcolor: 'rgba(var(--mui-palette-primary-mainChannel) / 0.16)' }}
            >
                <Box sx={{ height: '100%', width: `${value.total > 0 ? 100 * value.done / value.total : 0}%`, bgcolor: 'primary.main', borderRadius: '0 4px 4px 0' }}/>
            </Box>
            <Typography variant='body2' component='span' sx={{ fontVariantNumeric: 'tabular-nums', textAlign: 'right', color: 'text.secondary' }}>
                {text}
            </Typography>
        </>
    );
};

const DefineOverview = () => {
    const mdv = useSelector(state => state.present.odm.study.metaDataVersion);
    const { counts, completeness } = useMemo(() => getDefineOverview(mdv), [mdv]);

    const cheeky = useCheeky();

    return (
        <Paper component='section' aria-label='Overview' sx={{ p: 2, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 4 }}>
            <Box component='dl' sx={{ display: 'flex', gap: 4, m: 0 }}>
                {Object.entries(countLabels).map(([id, label]) => (
                    <Box key={id} sx={{ display: 'flex', flexDirection: 'column-reverse' }}>
                        <Typography component='dt' variant='body2' sx={{ color: 'text.secondary', fontWeight: 400 }}>{label}</Typography>
                        <Typography component='dd' sx={{ fontSize: '1.75rem', fontWeight: 600, lineHeight: 1.25, m: 0 }}>{counts[id]}</Typography>
                    </Box>
                ))}
            </Box>
            <Box sx={{ flex: '1 1 480px', display: 'grid', gridTemplateColumns: 'max-content minmax(80px, 1fr) max-content', columnGap: 2, rowGap: 1, alignItems: 'center' }}>
                {measures.map(measure => (
                    <Meter key={measure.id} label={measure.label} none={measure.none} value={completeness[measure.id]}/>
                ))}
            </Box>
            {cheeky && <RubberStamp>{getVerdict(completeness)}</RubberStamp>}
        </Paper>
    );
};

export default DefineOverview;
