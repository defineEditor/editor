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

import PropTypes from 'prop-types';
import React from 'react';
import { withStyles } from 'tss-react/mui';
import Typography from '@mui/material/Typography';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import Grid from '@mui/material/Grid';

const styles = theme => ({
    title: {
        fontSize: '16px',
        color: 'var(--mui-palette-primary-main)',
        cursor: 'pointer',
    },
    textValues: {
        color: 'var(--mui-palette-text-secondary)',
    },
    variable: {
        padding: '0 0 4px 0',
    },
    caption: {
        color: 'var(--mui-palette-text-primary)',
    },
    shifted: {
        marginLeft: theme.spacing(3),
    },
});

class ArmAnalysisDatasetFormatter extends React.Component {
    render () {
        const { classes, dsData } = this.props;
        const { datasetName, whereClauseText, variables, itemGroupOid } = dsData;

        return (
            <Grid container spacing={1}>
                <Grid size={12}>
                    <Typography variant="h5" className={classes.title}>
                        <span onClick={() => { this.props.selectGroup(itemGroupOid); }}>{datasetName}</span>
                    </Typography>
                </Grid>
                { whereClauseText !== undefined && (
                    <Grid className={classes.shifted} size={12}>
                        <Typography variant="caption" className={classes.caption}>
                            Selection Criteria
                        </Typography>
                        <Typography variant="body1" className={classes.textValues}>
                            { whereClauseText }
                        </Typography>
                    </Grid>
                ) }
                { Object.keys(variables).length > 0 && (
                    <Grid className={classes.shifted} size={12}>
                        <Typography variant="caption" className={classes.caption}>
                            Analysis Variables
                        </Typography>
                        <List>
                            {Object.values(variables).map((variable, index) => (
                                <ListItem key={index} disableGutters className={classes.variable}>
                                    <ListItemText primary={variable} disableTypography className={classes.textValues}/>
                                </ListItem>
                            ))}
                        </List>
                    </Grid>
                ) }
            </Grid>
        );
    }
}

ArmAnalysisDatasetFormatter.propTypes = {
    classes: PropTypes.object,
    dsData: PropTypes.object.isRequired,
    selectGroup: PropTypes.func.isRequired,
};

export default withStyles(ArmAnalysisDatasetFormatter, styles);
