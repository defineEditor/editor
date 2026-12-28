/***********************************************************************************
 * This file is part of Visual Define-XML Editor. A program which allows to review  *
 * and edit XML files created using the CDISC Define-XML standard.                  *
 * Copyright (C) 2018, 2019 Dmitry Kolosov                                          *
 *                                                                                  *
 * Visual Define-XML Editor is free software: you can redistribute it and/or modify *
 * it under the terms of version 3 of the GNU Affero General Public License         *
 *                                                                                  *
 * Visual Define-XML Editor is distributed in the hope that it will be useful,      *
 * but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY   *
 * or FITNESS FOR A PARTICULAR PURPOSE. See the GNU Affero General Public License   *
 * version 3 (http://www.gnu.org/licenses/agpl-3.0.txt) for more details.           *
 ***********************************************************************************/

import React, { useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import PropTypes from 'prop-types';
import { makeStyles } from 'tss-react/mui';
import ListSubheader from '@mui/material/ListSubheader';
import IconButton from '@mui/material/IconButton';
import Grow from '@mui/material/Grow';
import Tooltip from '@mui/material/Tooltip';
import AddIcon from '@mui/icons-material/Add';
import SearchIcon from '@mui/icons-material/Search';
import NavigationBar from 'core/navigationBar.js';
import StudyTile from 'components/utils/studyTile.js';
import StudyOrderEditor from 'components/orderEditors/studyOrderEditor.js';
import { Study } from 'core/mainStructure.js';
import AddDefineForm from 'core/addDefineForm.js';
import getOid from 'utils/getOid.js';
import { addStudy, openModal } from 'actions/index.js';

const getStyles = makeStyles()(theme => ({
    root: {
        backgroundColor: theme.vars.palette.background.default,
        minHeight: `calc(100vh - ${theme.spacing(7)})`,
        marginTop: theme.spacing(7)
    },
    iconButton: {
        marginLeft: theme.spacing(1),
    },
    grid: {
        width: '100%',
        boxSizing: 'border-box',
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(min(340px, 100%), 1fr))',
        gap: theme.spacing(2),
        padding: theme.spacing(0, 3, 3),
        margin: 0,
        listStyle: 'none',
        '& > li': {
            display: 'grid',
        },
    },
    subheader: {
        gridColumn: '1 / -1',
        textAlign: 'center',
    },
    fabIcon: {
        transform: 'translate(0, -5%)',
        marginLeft: theme.spacing(2),
    },
}));

const getStudies = (props) => {
    let studies = props.studies.byId;
    return props.studies.allIds.map((studyId, index) => {
        let study = studies[studyId];
        return (
            <Grow in={true} timeout={ Math.min(100 * index, 1000) } key={index} style={{ transformOrigin: '0 0 0' }}>
                <li key={study.id}>
                    <StudyTile
                        study={study}
                        defines={props.defines}
                        currentDefineId={props.currentDefineId}
                        currentStudyId={props.currentStudyId}
                        isCurrentDefineSaved={props.isCurrentDefineSaved}
                    />
                </li>
            </Grow>
        );
    });
};

getStudies.propTypes = {
    studies: PropTypes.object.isRequired,
    defines: PropTypes.object.isRequired,
    currentDefineId: PropTypes.string,
    currentStudyId: PropTypes.string,
};

const Studies = (props) => {
    const dispatch = useDispatch();
    const studies = useSelector(state => state.present.studies);
    const defines = useSelector(state => state.present.defines);
    const { currentDefineId, currentStudyId, isCurrentDefineSaved } = useSelector(state => state.present.ui.main);
    const { classes } = getStyles();

    // It is expected to rerender, because studies will change after this action is triggered
    // eslint-disable-next-line react-hooks/exhaustive-deps
    const onAddStudy = () => {
        let id = getOid('Study', studies.allIds);
        let name = 'Study ' + (studies.allIds.length + 1).toString();
        let study = new Study({ id, name });
        dispatch(addStudy({ study: { ...study } }));
    };

    const onSearch = () => {
        dispatch(openModal({ type: 'SEARCH_STUDIES' }));
    };

    useEffect(() => {
        const onKeyDown = (event) => {
            if (event.ctrlKey && (event.keyCode === 78)) {
                onAddStudy();
            }
        };

        window.addEventListener('keydown', onKeyDown);

        return () => {
            window.removeEventListener('keydown', onKeyDown);
        };
    }, [onAddStudy]);

    let studyNum = Object.keys(studies.byId).length;
    let subHeaderText;
    if (studyNum === 0) {
        subHeaderText = 'No Studies';
    } else if (studyNum === 1) {
        subHeaderText = '1 Study';
    } else {
        subHeaderText = studyNum.toString() + ' Studies';
    }

    return (
        <React.Fragment>
            <NavigationBar>
                <Tooltip title='Add Study' placement='bottom' enterDelay={700}>
                    <IconButton
                        color='default'
                        edge='end'
                        onClick={onAddStudy}
                        className={classes.iconButton}>
                        <AddIcon/>
                    </IconButton>
                </Tooltip>
                <Tooltip title='Search in Studies' placement='bottom' enterDelay={700}>
                    <IconButton
                        color='default'
                        edge='end'
                        onClick={onSearch}
                        className={classes.iconButton}>
                        <SearchIcon/>
                    </IconButton>
                </Tooltip>
                <StudyOrderEditor iconClass={classes.iconButton}/>
            </NavigationBar>
            <div className={classes.root}>
                <ul className={classes.grid}>
                    <li className={classes.subheader}>
                        <ListSubheader component="div">{subHeaderText}</ListSubheader>
                    </li>
                    {getStudies({ studies, defines, currentDefineId, currentStudyId, isCurrentDefineSaved })}
                </ul>
            </div>
            <AddDefineForm />
        </React.Fragment>
    );
};

export default Studies;
