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
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import SaveIcon from '@mui/icons-material/Save';
import ClearIcon from '@mui/icons-material/Clear';

const styles = theme => ({
    buttonMini: {
        margin: 'none',
    },
    button: {
        margin: theme.spacing(1),
    },
    icon: {
        marginRight: theme.spacing(1),
    }
});

class SaveCancel extends React.Component {
    render () {
        const { classes } = this.props;
        const mini = this.props.mini;
        const style = mini ? classes.buttonMini : classes.button;
        const justify = this.props.justify ? this.props.justify : 'flex-start';

        return (
            <React.Fragment>
                {mini !== true &&
                        <Grid container spacing={0} sx={{
                            justifyContent: justify
                        }}>
                            <Grid>
                                <Button color='primary' size='small' onClick={this.props.save} variant='contained' className={style} disabled={this.props.disabled}>
                                    { this.props.icon && <SaveIcon className={classes.icon}/>}
                                    Save
                                </Button>
                            </Grid>
                            <Grid>
                                <Button color='secondary' size='small' onClick={this.props.cancel} variant='contained' className={style}>
                                    { this.props.icon && <ClearIcon className={classes.icon}/>}
                                    Cancel
                                </Button>
                            </Grid>
                        </Grid>
                }
                {mini === true &&
                        <Grid container spacing={0} sx={{
                            justifyContent: justify
                        }}>
                            <Grid size={6}>
                                <IconButton
                                    color='primary'
                                    onClick={this.props.save}
                                    className={style}
                                    disabled={this.props.disabled}>
                                    <SaveIcon/>
                                </IconButton>
                            </Grid>
                            <Grid size={6}>
                                <IconButton
                                    color='secondary'
                                    onClick={this.props.cancel}
                                    className={style}>
                                    <ClearIcon/>
                                </IconButton>
                            </Grid>
                        </Grid>
                }
            </React.Fragment>
        );
    }
}

SaveCancel.propTypes = {
    mini: PropTypes.bool,
    icon: PropTypes.bool,
    save: PropTypes.func.isRequired,
    cancel: PropTypes.func.isRequired,
    disabled: PropTypes.bool,
    justify: PropTypes.string,
};

export default withStyles(SaveCancel, styles);
