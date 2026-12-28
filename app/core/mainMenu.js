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
import { ipcRenderer } from 'platform';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemText from '@mui/material/ListItemText';
import ListItemIcon from '@mui/material/ListItemIcon';
import Switch from '@mui/material/Switch';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';
import Divider from '@mui/material/Divider';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import Settings from '@mui/icons-material/Settings';
import Save from '@mui/icons-material/Save';
import SaveAlt from '@mui/icons-material/SaveAlt';
import History from '@mui/icons-material/History';
import Info from '@mui/icons-material/Info';
import Keyboard from '@mui/icons-material/Keyboard';
import Print from '@mui/icons-material/Print';
import Search from '@mui/icons-material/Search';
import FindInPage from '@mui/icons-material/FindInPage';
import Review from '@mui/icons-material/RemoveRedEye';
import LocalLibrary from '@mui/icons-material/LocalLibrary';
import Description from '@mui/icons-material/Description';
import Close from '@mui/icons-material/Close';
import Assignment from '@mui/icons-material/Assignment';
import Edit from '@mui/icons-material/Edit';
import Public from '@mui/icons-material/Public';
import { FaTools } from 'react-icons/fa';
import sendDefineObject from 'utils/sendDefineObject.js';
import saveState from 'utils/saveState.js';
import {
    toggleMainMenu,
    changePage,
    updateMainUi,
    toggleReviewMode,
    openModal,
} from 'actions/index.js';

const styles = theme => ({
    drawer: {
        zIndex: 9001,
    },
    drawerHeader: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'flex-end',
        padding: '0 8px',
        backgroundColor: theme.palette.primary.main,
    },
    reviewModeSwitch: {
        margin: 'none',
    },
    faIcon: {
        marginLeft: '3px',
        fontSize: '18px',
    },
});

// Redux functions
const mapStateToProps = state => {
    let currentPage = state.present.ui.main.currentPage;
    let pathToDefine;
    if (currentPage === 'editor') {
        if (state.present.odm && state.present.odm.defineId) {
            pathToDefine = state.present.defines.byId[state.present.odm.defineId].pathToFile || '';
        }
    }
    return {
        mainMenuOpened: state.present.ui.main.mainMenuOpened,
        currentPage,
        pathToDefine,
        currentDefineId: state.present.ui.main.currentDefineId,
        reviewMode: state.present.ui.main.reviewMode,
        enableCdiscLibrary: state.present.settings.cdiscLibrary.enableCdiscLibrary,
        actionsDone: state.index,
    };
};

const mapDispatchToProps = dispatch => {
    return {
        toggleMainMenu: () => dispatch(toggleMainMenu()),
        changePage: (updateObj) => dispatch(changePage(updateObj)),
        updateMainUi: (updateObj) => dispatch(updateMainUi(updateObj)),
        toggleReviewMode: (updateObj) => dispatch(toggleReviewMode(updateObj)),
        openModal: (updateObj) => dispatch(openModal(updateObj)),
    };
};

class ConnectedMainMenu extends React.Component {
    componentDidMount () {
        window.addEventListener('keydown', this.onKeyDown);
    }

    componentWillUnmount () {
        window.removeEventListener('keydown', this.onKeyDown);
    }

    onKeyDown = (event) => {
        if (event.ctrlKey && (event.keyCode === 77)) {
            this.props.toggleMainMenu();
        }
        if (this.props.mainMenuOpened === true) {
            if (event.keyCode === 83) {
                this.openStudies();
            } else if (event.keyCode === 69) {
                this.openEditor();
            } else if (event.keyCode === 84) {
                this.openSettings();
            } else if (event.keyCode === 67) {
                this.openControlledTerminology();
            } else if (event.keyCode === 82 && this.props.currentPage === 'studies') {
                this.openStudySearch();
            } else if (event.keyCode === 70) {
                this.props.toggleMainMenu();
                this.props.onToggleFindInPage();
            } else if (event.keyCode === 76 && this.props.enableCdiscLibrary) {
                this.openCdiscLibrary();
            } else if (event.keyCode === 80) {
                this.print();
            }
        }
    }

    print = () => {
        ipcRenderer.send('printCurrentView');
    }

    save = (noToggle) => {
        saveState();
        if (!(noToggle === true)) {
            this.props.toggleMainMenu();
        }
    }

    saveAs = () => {
        sendDefineObject();
        this.props.toggleMainMenu();
    }

    openStudies = () => {
        this.props.changePage({ page: 'studies' });
    }

    openEditor = () => {
        if (this.props.currentDefineId !== '') {
            this.props.changePage({ page: 'editor' });
        }
    }

    openControlledTerminology = () => {
        this.props.changePage({ page: 'controlledTerminology' });
    }

    openCdiscLibrary = () => {
        this.props.changePage({ page: 'cdiscLibrary' });
    }

    openSettings = () => {
        this.props.changePage({ page: 'settings' });
    }

    openStudySearch = () => {
        this.props.openModal({
            type: 'SEARCH_STUDIES'
        });
        this.props.toggleMainMenu();
    }

    openTools = () => {
        this.props.openModal({
            type: 'DEFINE_TOOLS'
        });
        this.props.toggleMainMenu();
    }

    render () {
        const { classes } = this.props;
        return (
            <Drawer open={this.props.mainMenuOpened} onClose={this.props.toggleMainMenu} className={classes.drawer}>
                <div
                    tabIndex={0}
                    role="button"
                >
                    <div className={classes.drawerHeader}>
                        <IconButton onClick={this.props.toggleMainMenu}>
                            <ChevronLeftIcon/>
                        </IconButton>
                    </div>
                    <Divider/>
                    <div className={classes.list}>
                        <List>
                            <ListItemButton key='studies' onClick={this.openStudies}>
                                <ListItemIcon>
                                    <Assignment/>
                                </ListItemIcon>
                                <ListItemText primary={<span><u>S</u>tudies</span>}/>
                            </ListItemButton>
                            <ListItemButton key='editor' onClick={this.openEditor} disabled={this.props.currentDefineId === ''}>
                                <ListItemIcon>
                                    <Edit/>
                                </ListItemIcon>
                                <ListItemText primary={<span><u>E</u>ditor</span>}/>
                            </ListItemButton>
                            <ListItemButton key='controlledTerminology' onClick={this.openControlledTerminology}>
                                <ListItemIcon>
                                    <Public/>
                                </ListItemIcon>
                                <ListItemText primary={<span><u>C</u>ontrolled Terminology</span>}/>
                            </ListItemButton>
                            <ListItemButton key='cdiscLibrary' onClick={this.openCdiscLibrary} disabled={!this.props.enableCdiscLibrary}>
                                <ListItemIcon>
                                    <LocalLibrary/>
                                </ListItemIcon>
                                <ListItemText primary={<span>CDISC <u>L</u>ibrary</span>}/>
                            </ListItemButton>
                            <ListItemButton key='settings' onClick={this.openSettings}>
                                <ListItemIcon>
                                    <Settings/>
                                </ListItemIcon>
                                <ListItemText primary={<span>Se<u>t</u>tings</span>}/>
                            </ListItemButton>
                            <ListItemButton key='about' onClick={() => this.props.changePage({ page: 'about' })}>
                                <ListItemIcon>
                                    <Info/>
                                </ListItemIcon>
                                <ListItemText primary='About'/>
                            </ListItemButton>
                            <ListItemButton key='shortcuts' onClick={() => { this.props.toggleMainMenu(); this.props.onToggleShortcuts(); }}>
                                <ListItemIcon>
                                    <Keyboard/>
                                </ListItemIcon>
                                <ListItemText primary='Keyboard Shortcuts'/>
                            </ListItemButton>
                            <Divider/>
                            <ListItemButton key='findInPage' onClick={() => { this.props.toggleMainMenu(); this.props.onToggleFindInPage(); }}>
                                <ListItemIcon>
                                    <FindInPage/>
                                </ListItemIcon>
                                <ListItemText primary={<span><u>F</u>ind in Page</span>}/>
                            </ListItemButton>
                            { this.props.currentPage === 'studies' && (
                                <ListItemButton key='searchStudies' onClick={this.openStudySearch}>
                                    <ListItemIcon>
                                        <Search/>
                                    </ListItemIcon>
                                    <ListItemText primary={<span>Sea<u>r</u>ch Studies</span>}/>
                                </ListItemButton>
                            )}
                            { this.props.currentPage === 'editor' && ([
                                (
                                    <ListItemButton key='redoundo' onClick={() => { this.props.toggleMainMenu(); this.props.onToggleRedoUndo(); }}>
                                        <ListItemIcon>
                                            <History/>
                                        </ListItemIcon>
                                        <ListItemText primary='History'/>
                                    </ListItemButton>
                                ), (
                                    <ListItemButton key='save' onClick={this.save}>
                                        <ListItemIcon>
                                            <Save/>
                                        </ListItemIcon>
                                        <ListItemText primary='Save'/>
                                    </ListItemButton>
                                ), (
                                    <ListItemButton key='saveAs' onClick={this.saveAs}>
                                        <ListItemIcon>
                                            <SaveAlt/>
                                        </ListItemIcon>
                                        <ListItemText primary='Save As'/>
                                    </ListItemButton>
                                ), (
                                    <ListItemButton key='print' onClick={() => { this.print(); this.props.toggleMainMenu(); }}>
                                        <ListItemIcon>
                                            <Print/>
                                        </ListItemIcon>
                                        <ListItemText primary='Print'/>
                                    </ListItemButton>
                                ), (
                                    <ListItemButton key='commentMethod' onClick={() => { this.props.updateMainUi({ showCommentMethodTable: true }); this.props.toggleMainMenu(); }}>
                                        <ListItemIcon>
                                            <Description/>
                                        </ListItemIcon>
                                        <ListItemText primary='Comments/Methods'/>
                                    </ListItemButton>
                                ), (
                                    <ListItemButton key='tools' onClick={this.openTools}>
                                        <ListItemIcon>
                                            <FaTools className={classes.faIcon}/>
                                        </ListItemIcon>
                                        <ListItemText primary='Tools'/>
                                    </ListItemButton>
                                ), (
                                    <ListItemButton key='reviewModeToggle' onClick={() => { this.props.toggleReviewMode(); }}>
                                        <ListItemIcon>
                                            { this.props.reviewMode === true ? (
                                                <Review/>
                                            ) : (
                                                <Edit/>
                                            )}
                                        </ListItemIcon>
                                        <ListItemText primary={[
                                            (
                                                <Switch
                                                    checked={this.props.reviewMode === true}
                                                    color='primary'
                                                    className={classes.reviewModeSwitch}
                                                    key='switch'
                                                />
                                            ), (
                                                <span key='modeText'> Review Mode</span>
                                            )]
                                        }/>
                                    </ListItemButton>
                                )]
                            )}
                            <ListItemButton key='quit' onClick={() => { this.props.toggleMainMenu(); ipcRenderer.send('appQuit'); }}>
                                <ListItemIcon>
                                    <Close/>
                                </ListItemIcon>
                                <ListItemText primary='Quit'/>
                            </ListItemButton>
                        </List>
                    </div>
                </div>
            </Drawer>
        );
    }
}

ConnectedMainMenu.propTypes = {
    classes: PropTypes.object.isRequired,
    mainMenuOpened: PropTypes.bool.isRequired,
    currentPage: PropTypes.string.isRequired,
    pathToDefine: PropTypes.string,
    currentDefineId: PropTypes.string.isRequired,
    reviewMode: PropTypes.bool.isRequired,
    toggleMainMenu: PropTypes.func.isRequired,
    onToggleRedoUndo: PropTypes.func.isRequired,
    onToggleFindInPage: PropTypes.func.isRequired,
    onToggleShortcuts: PropTypes.func.isRequired,
    changePage: PropTypes.func.isRequired,
    toggleReviewMode: PropTypes.func.isRequired,
    updateMainUi: PropTypes.func.isRequired,
    actionsDone: PropTypes.number.isRequired,
    enableCdiscLibrary: PropTypes.bool,
};

const MainMenu = connect(mapStateToProps, mapDispatchToProps)(ConnectedMainMenu);
export default withStyles(MainMenu, styles);
