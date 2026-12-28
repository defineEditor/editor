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
import { connect } from 'react-redux';
import AppBar from '@mui/material/AppBar';
import IconButton from '@mui/material/IconButton';
import MenuIcon from '@mui/icons-material/Menu';
import Grid from '@mui/material/Grid';
import {
    toggleMainMenu,
} from 'actions/index.js';

const styles = theme => ({
    menuToggle: {
        marginLeft: theme.spacing(1),
    },
    menu: {
        marginRight: theme.spacing(2),
    },
});

const mapDispatchToProps = dispatch => {
    return {
        toggleMainMenu: () => dispatch(toggleMainMenu()),
    };
};

class ConnectedNavigationBar extends React.Component {
    renderChildElements = () => {
        return React.Children.map(this.props.children, (child) => (
            <Grid>
                {child}
            </Grid>
        ));
    }
    render () {
        const { classes } = this.props;
        return (
            <AppBar position="fixed" color='default'>
                <Grid
                    container
                    sx={{
                        justifyContent: 'flex-start',
                        alignItems: 'center'
                    }}>
                    <Grid className={classes.menu}>
                        <IconButton
                            color='default'
                            onClick={this.props.toggleMainMenu}
                            className={classes.menuToggle}>
                            <MenuIcon/>
                        </IconButton>
                    </Grid>
                    {this.props.children !== undefined && (
                        <Grid size={10}>
                            <Grid
                                container
                                sx={{
                                    justifyContent: 'flex-start',
                                    alignItems: 'center'
                                }}>
                                {this.renderChildElements()}
                            </Grid>
                        </Grid>
                    )}
                </Grid>
            </AppBar>
        );
    }
}

ConnectedNavigationBar.propTypes = {
    classes: PropTypes.object.isRequired,
    toggleMainMenu: PropTypes.func.isRequired,
};

const NavigationBar = connect(undefined, mapDispatchToProps)(ConnectedNavigationBar);
export default withStyles(NavigationBar, styles);
