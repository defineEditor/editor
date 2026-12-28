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
import TextField from '@mui/material/TextField';
import SearchInTable from 'components/utils/searchInTable.js';
import Breadcrumbs from '@mui/material/Breadcrumbs';
import {
    changeCtView,
} from 'actions/index.js';

const styles = theme => ({
    breadcrumbs: {
        marginTop: theme.spacing(1),
        marginBottom: theme.spacing(1),
    },
    searchField: {
        marginTop: '0',
        marginRight: theme.spacing(2),
    },
    searchInput: {
        paddingTop: '9px',
        paddingBottom: '9px',
    },
});

// Redux functions
const mapDispatchToProps = dispatch => {
    return {
        changeCtView: (updateObj) => dispatch(changeCtView(updateObj)),
    };
};

const mapStateToProps = state => {
    return {
        currentView: state.present.ui.controlledTerminology.currentView,
        packageId: state.present.ui.controlledTerminology.codeLists.packageId,
        codeListId: state.present.ui.controlledTerminology.codedValues.codeListId,
        stdCodeLists: state.present.stdCodeLists,
    };
};

class ConnectedControlledTerminologyBreadcrumbs extends React.Component {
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
        const { classes, currentView, packageId, codeListId, stdCodeLists } = this.props;
        let packageName;
        if (currentView === 'codeLists' || currentView === 'codedValues') {
            packageName = stdCodeLists[packageId] ? `${stdCodeLists[packageId].type} ${stdCodeLists[packageId].version}` : '';
        }
        let codeListName = '';
        if (currentView === 'codedValues') {
            if (stdCodeLists[packageId] && stdCodeLists[packageId].codeLists[codeListId]) {
                codeListName = stdCodeLists[packageId].codeLists[codeListId].cdiscSubmissionValue;
            }
        }
        return (
            <Grid container sx={{
                justifyContent: 'space-between'
            }}>
                <Grid>
                    <Breadcrumbs className={classes.breadcrumbs}>
                        <Button
                            color={currentView === 'packages' ? 'default' : 'primary'}
                            onClick={() => { this.props.changeCtView({ view: 'packages' }); }}
                            disabled={currentView === 'packages'}
                        >
                            Packages
                        </Button>
                        { (currentView === 'codeLists' || currentView === 'codedValues') &&
                                <Button
                                    color={currentView === 'codeLists' ? 'default' : 'primary'}
                                    onClick={() => { this.props.changeCtView({ view: 'codeLists', codeListId: this.props.codeListId }); }}
                                >
                                    {packageName}
                                </Button>
                        }
                        { (currentView === 'codedValues') &&
                                <Button disabled={true}>
                                    {codeListName}
                                </Button>
                        }
                    </Breadcrumbs>
                </Grid>
                <Grid>
                    <Grid
                        container
                        spacing={1}
                        sx={{
                            justifyContent: 'flex-end',
                            alignItems: 'center'
                        }}>
                        { this.props.additionalActions && (
                            this.props.additionalActions.map((action, index) => {
                                return (
                                    <Grid key={index}>
                                        {action}
                                    </Grid>
                                );
                            })
                        )}
                        <Grid>
                            { currentView === 'codeLists' || currentView === 'codedValues' ? (
                                <SearchInTable
                                    header={this.props.header}
                                    className={classes.searchField}
                                    onSeachUpdate={(value) => { return this.props.onSearchUpdate({ target: { value } }); }}
                                    margin='dense'
                                />
                            ) : (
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
                            )}
                        </Grid>
                    </Grid>
                </Grid>
            </Grid>
        );
    }
}

ConnectedControlledTerminologyBreadcrumbs.propTypes = {
    classes: PropTypes.object.isRequired,
    currentView: PropTypes.string.isRequired,
    searchString: PropTypes.string,
    packageId: PropTypes.string,
    codeListId: PropTypes.string,
    changeCtView: PropTypes.func.isRequired,
    scanControlledTerminologyFolder: PropTypes.func,
    additionalActions: PropTypes.array,
    header: PropTypes.array,
};

ConnectedControlledTerminologyBreadcrumbs.displayName = 'ControlledTerminologyBreadcrumbs';

const ControlledTerminologyBreadcrumbs = connect(mapStateToProps, mapDispatchToProps)(ConnectedControlledTerminologyBreadcrumbs);
export default withStyles(ControlledTerminologyBreadcrumbs, styles);
