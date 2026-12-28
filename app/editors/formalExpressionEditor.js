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
import PropTypes from 'prop-types';
import { withStyles } from 'tss-react/mui';
import Grid from '@mui/material/Grid';
import TextField from '@mui/material/TextField';
import clone from 'utils/clone.js';

const styles = theme => ({
    context: {
        marginBottom: theme.spacing(1)
    },
    value: {
        fontFamily: "'JetBrains Mono Variable', monospace"
    },
});

class FormalExpressionEditor extends React.Component {
    handleChange = name => event => {
        let newFormalExpression = clone(this.props.value);
        // Overwrite the updated property
        newFormalExpression[name] = event.target.value;
        // Lift the state up
        this.props.handleChange(newFormalExpression);
    }

    render () {
        const { classes } = this.props;

        return (
            <Grid container spacing={1} sx={{
                alignItems: 'center'
            }}>
                <Grid size={12}>
                    <TextField
                        label='Expression Context'
                        fullWidth
                        placeholder='Programming language or software used to evaluate the value'
                        defaultValue={this.props.value.context}
                        onBlur={this.handleChange('context')}
                        className={classes.context}
                    />
                </Grid>
                <Grid size={12}>
                    <TextField
                        label='Expression Value'
                        multiline
                        fullWidth
                        defaultValue={this.props.value.value}
                        onBlur={this.handleChange('value')}
                        slotProps={{
                            input: { classes: { input: classes.value } }
                        }}
                    />
                </Grid>
            </Grid>
        );
    }
}

FormalExpressionEditor.propTypes = {
    classes: PropTypes.object.isRequired,
    value: PropTypes.object,
    handleChange: PropTypes.func.isRequired,
};

export default withStyles(FormalExpressionEditor, styles);
