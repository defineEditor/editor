/***********************************************************************************
 * This file is part of Visual Define-XML Editor. A program which allows to review  *
 * and edit XML files created using the CDISC Define-XML standard.                  *
 * Copyright (C) 2019 Dmitry Kolosov                                                *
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
import { shortcutLabel } from 'platform';
import { connect } from 'react-redux';
import React from 'react';
import { withStyles } from 'tss-react/mui';
import Grid from '@mui/material/Grid';
import Button from '@mui/material/Button';
import Breadcrumbs from '@mui/material/Breadcrumbs';
import TextField from '@mui/material/TextField';
import Switch from '@mui/material/Switch';
import FormControlLabel from '@mui/material/FormControlLabel';
import Typography from '@mui/material/Typography';
import Tooltip from '@mui/material/Tooltip';
import Fab from '@mui/material/Fab';
import Refresh from '@mui/icons-material/Refresh';
import SearchInTable from 'components/utils/searchInTable.js';
import DependencyMenu from 'components/cdiscLibrary/dependencyMenu.js';
import {
    changeCdiscLibraryView,
    toggleCdiscLibraryItemGroupGridView,
} from 'actions/index.js';

const styles = theme => ({
    switch: {
        marginTop: '6px',
        marginLeft: theme.spacing(1),
        outline: 'none',
    },
    traffic: {
        marginTop: theme.spacing(2),
        marginRight: theme.spacing(3),
    },
    breadcrumbs: {
        marginTop: theme.spacing(1),
    },
    searchField: {
        marginTop: theme.spacing(1),
        marginLeft: theme.spacing(3),
        marginRight: theme.spacing(3),
    },
    refreshButton: {
        marginTop: '4px',
        marginRight: theme.spacing(1),
    },
    searchInput: {
        paddingTop: '9px',
        paddingBottom: '9px',
    },
});

// Redux functions
const mapDispatchToProps = dispatch => {
    return {
        toggleCdiscLibraryItemGroupGridView: (mountPoint) => dispatch(toggleCdiscLibraryItemGroupGridView(mountPoint)),
        changeCdiscLibraryView: (updateObj, mountPoint) => dispatch(changeCdiscLibraryView(updateObj, mountPoint)),
    };
};

const mapStateToProps = (state, props) => {
    let cdiscLibrary;
    let cdiscLibraryVersion = '';
    if (state.present.ui.cdiscLibrary && state.present.ui.cdiscLibrary.info) {
        cdiscLibraryVersion = state.present.ui.cdiscLibrary.info.cdiscLibraryVersion;
    }
    if (props.mountPoint === 'main') {
        cdiscLibrary = state.present.ui.cdiscLibrary;
    } else if (['variables', 'datasets'].includes(props.mountPoint)) {
        cdiscLibrary = state.present.ui.tabs.settings[state.present.ui.tabs.currentTab].cdiscLibrary;
    }
    if (cdiscLibrary) {
        return {
            currentView: cdiscLibrary.currentView,
            productId: cdiscLibrary.itemGroups.productId,
            productName: cdiscLibrary.itemGroups.productName,
            itemGroupId: cdiscLibrary.items.itemGroupId,
            gridView: cdiscLibrary.itemGroups.gridView,
            cdiscLibraryVersion,
        };
    }
};

class ConnectedCdiscLibraryBreadcrumbs extends React.Component {
    constructor (props) {
        super(props);

        this.searchFieldRef = React.createRef();
    }

    componentDidMount () {
        window.addEventListener('keydown', this.onKeyDown);
    }

    componentWillUnmount () {
        window.removeEventListener('keydown', this.onKeyDown);
    }

    onKeyDown = (event) => {
        if (event.ctrlKey && (event.keyCode === 70)) {
            this.searchFieldRef.current.focus();
        }
    }

    onSearchKeyDown = (event) => {
        if (event.keyCode === 13) {
            event.preventDefault();
            this.props.onSearchUpdate(event);
        }
    }

    render () {
        const { classes, currentView, additionalActions } = this.props;
        return (
            <Grid container sx={{
                justifyContent: 'space-between'
            }}>
                <Grid>
                    <Grid container sx={{
                        alignItems: 'baseline'
                    }}>
                        <Grid>
                            <Breadcrumbs className={classes.breadcrumbs}>
                                <Button
                                    color={currentView === 'products' ? 'default' : 'primary'}
                                    onClick={() => { this.props.changeCdiscLibraryView({ view: 'products' }, this.props.mountPoint); }}
                                    disabled={currentView === 'products'}
                                >
                                    Products
                                </Button>
                                { (currentView === 'itemGroups' || currentView === 'items') &&
                                        <Button
                                            color={currentView === 'itemGroups' ? 'default' : 'primary'}
                                            onClick={() => {
                                                this.props.changeCdiscLibraryView(
                                                    {
                                                        view: 'itemGroups',
                                                        itemGroupId: this.props.itemGroupId
                                                    }, this.props.mountPoint);
                                            }}
                                            disabled={currentView === 'products'}
                                        >
                                            {this.props.productName}
                                        </Button>
                                }
                                { (currentView === 'items') &&
                                        <Button disabled={true}>
                                            {this.props.itemGroupId}
                                        </Button>
                                }
                            </Breadcrumbs>
                        </Grid>
                    </Grid>
                </Grid>
                <Grid>
                    <Grid container sx={{
                        justifyContent: 'flex-end'
                    }}>
                        { additionalActions && (
                            additionalActions.map((action, index) => {
                                return (
                                    <Grid key={index}>
                                        {action}
                                    </Grid>
                                );
                            })
                        )}
                        { currentView === 'products' &&
                                <Grid>
                                    <Tooltip title='Reload the list of products' placement='bottom' enterDelay={500}>
                                        <Fab
                                            onClick={this.props.reloadProducts}
                                            className={classes.refreshButton}
                                            size='small'
                                            color='default'
                                        >
                                            <Refresh/>
                                        </Fab>
                                    </Tooltip>
                                </Grid>
                        }
                        { currentView === 'itemGroups' && this.props.mountPoint !== 'datasets' &&
                                <Grid>
                                    <FormControlLabel
                                        className={classes.switch}
                                        control={
                                            <Switch
                                                checked={this.props.gridView}
                                                onChange={() => (this.props.toggleCdiscLibraryItemGroupGridView(this.props.mountPoint))}
                                                color='primary'
                                            />
                                        }
                                        label='Grid View'
                                    />
                                </Grid>
                        }
                        <Grid>
                            { currentView === 'products' &&
                                    <TextField
                                        variant='outlined'
                                        label='Search'
                                        placeholder={shortcutLabel('Ctrl+F')}
                                        inputRef={this.searchFieldRef}
                                        className={classes.searchField}
                                        defaultValue={this.props.searchString}
                                        onKeyDown={this.onSearchKeyDown}
                                        onBlur={(event) => { this.props.onSearchUpdate(event); }}
                                        slotProps={{
                                            htmlInput: { className: classes.searchInput, spellCheck: 'false' },
                                            inputLabel: { shrink: true }
                                        }} />
                            }
                            { currentView === 'itemGroups' && [
                                <DependencyMenu key='depMenu' productId={this.props.productId} mountPoint={this.props.mountPoint} />,
                                <TextField
                                    variant='outlined'
                                    label='Search'
                                    key='search'
                                    placeholder={shortcutLabel('Ctrl+F')}
                                    inputRef={this.searchFieldRef}
                                    className={classes.searchField}
                                    defaultValue={this.props.searchString}
                                    onKeyDown={this.onSearchKeyDown}
                                    onBlur={(event) => { this.props.onSearchUpdate(event); }}
                                    slotProps={{
                                        htmlInput: { className: classes.searchInput, spellCheck: 'false' },
                                        inputLabel: { shrink: true }
                                    }} />
                            ]}
                            { currentView === 'items' &&
                                    <SearchInTable
                                        header={this.props.header}
                                        onSeachUpdate={(value) => { return this.props.onSearchUpdate({ target: { value } }); }}
                                        margin='dense'
                                    />
                            }
                        </Grid>
                        <Grid>
                            <Typography variant="body2" color='textSecondary' className={classes.traffic}>
                                {currentView === 'products' && `Version: ${this.props.cdiscLibraryVersion}  `}
                                {`Traffic used: ${this.props.traffic}`}
                            </Typography>
                        </Grid>
                    </Grid>
                </Grid>
            </Grid>
        );
    }
}

ConnectedCdiscLibraryBreadcrumbs.propTypes = {
    classes: PropTypes.object.isRequired,
    traffic: PropTypes.string.isRequired,
    currentView: PropTypes.string.isRequired,
    searchString: PropTypes.string,
    product: PropTypes.string,
    productId: PropTypes.string,
    productName: PropTypes.string,
    itemGroupId: PropTypes.string,
    cdiscLibraryVersion: PropTypes.string,
    gridView: PropTypes.bool.isRequired,
    changeCdiscLibraryView: PropTypes.func.isRequired,
    toggleCdiscLibraryItemGroupGridView: PropTypes.func.isRequired,
    loadFullProduct: PropTypes.func,
    onSearchUpdate: PropTypes.func,
    reloadProducts: PropTypes.func,
    additionalActions: PropTypes.array,
    header: PropTypes.array,
};

ConnectedCdiscLibraryBreadcrumbs.displayName = 'CdiscLibraryBreadCrumbs';

const CdiscLibraryBreadcrumbs = connect(mapStateToProps, mapDispatchToProps)(ConnectedCdiscLibraryBreadcrumbs);
export default withStyles(CdiscLibraryBreadcrumbs, styles);
