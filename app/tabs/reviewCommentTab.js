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

import PropTypes from 'prop-types';
import { connect } from 'react-redux';
import React from 'react';
import { ipcRenderer, shortcutLabel } from 'platform';
import { withStyles } from 'tss-react/mui';
import DOMPurify from 'dompurify';
import Grid from '@mui/material/Grid';
import Tooltip from '@mui/material/Tooltip';
import TextField from '@mui/material/TextField';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableRow from '@mui/material/TableRow';
import Accordion from '@mui/material/Accordion';
import GoToSourceIcon from '@mui/icons-material/ArrowCircleRight';
import Check from '@mui/icons-material/Check';
import Close from '@mui/icons-material/Close';
import FileDownload from '@mui/icons-material/FileDownload';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import AccordionDetails from '@mui/material/AccordionDetails';
import AccordionSummary from '@mui/material/AccordionSummary';
import Typography from '@mui/material/Typography';
import Button from '@mui/material/Button';
import Fab from '@mui/material/Fab';
import IconButton from '@mui/material/IconButton';
import CommentIcon from '@mui/icons-material/Comment';
import setScrollPosition from 'utils/setScrollPosition.js';
import { htmlToText } from 'utils/htmlText.js';
import { getDescription } from 'utils/defineStructureUtils.js';
import {
    openModal,
    selectGroup,
    changeTab,
    toggleResolveComment,
    toggleReviewCommentPanels,
    toggleReviewCommentShowResolved,
} from 'actions/index.js';

const styles = theme => ({
    table: {
        backgroundColor: theme.vars.palette.background.paper,
    },
    resolved: {
        backgroundColor: theme.vars.palette.app.headerBg,
    },
    root: {
        flexGrow: 1,
        marginTop: theme.spacing(3),
        width: '100%',
        padding: theme.spacing(2),
        backgroundColor: theme.vars.palette.app.headerBg,
    },
    heading: {
        fontSize: theme.typography.pxToRem(15),
        flexBasis: '33.33%',
        flexShrink: 0,
    },
    secondaryHeading: {
        fontSize: theme.typography.pxToRem(15),
        color: theme.vars.palette.text.secondary,
    },
    icon: {
        marginLeft: theme.spacing(1),
    },
    searchInput: {
        paddingTop: '9px',
        paddingBottom: '9px',
    },
    exportComments: {
        transform: 'translate(0, -5%)',
    },
});

// Redux functions
const mapDispatchToProps = dispatch => {
    return {
        openModal: (updateObj) => dispatch(openModal(updateObj)),
        selectGroup: (updateObj) => dispatch(selectGroup(updateObj)),
        changeTab: (updateObj) => dispatch(changeTab(updateObj)),
        toggleResolveComment: (updateObj) => dispatch(toggleResolveComment(updateObj)),
        toggleReviewCommentPanels: (updateObj) => dispatch(toggleReviewCommentPanels(updateObj)),
        toggleReviewCommentShowResolved: () => dispatch(toggleReviewCommentShowResolved()),
    };
};

const mapStateToProps = state => {
    const settings = state.present.ui.tabs.settings[state.present.ui.tabs.currentTab];
    return {
        defineVersion: state.present.odm.study.metaDataVersion.defineVersion,
        reviewComments: state.present.odm.reviewComments,
        mdv: state.present.odm.study.metaDataVersion,
        odm: state.present.odm,
        tabs: state.present.ui.tabs,
        author: state.present.settings.general.userName,
        panelStatus: settings.panelStatus,
        showResolved: settings.showResolved,
        windowType: state.present.ui.main.windowType,
        removeHtmlTagsInCommentsExport: state.present.settings.editor.removeHtmlTagsInCommentsExport,
    };
};

const updateText = (text) => {
    return htmlToText(text.replace(/<\/p>/g, ' ').replace(/<br>\n?/g, '\n'));
};

const panelLabels = {
    standards: 'Standards',
    itemGroups: 'Datasets',
    itemDefs: 'Variables',
    codeLists: 'Codelists',
    resultDisplays: 'Result Displays',
    analysisResults: 'Analysis Results',
};

const panels = Object.keys(panelLabels);

const CustomTableCell = withStyles(TableCell, theme => ({
    head: {
        backgroundColor: theme.vars.palette.app.headerBg,
        color: theme.vars.palette.text.primary,
        fontWeight: theme.typography.fontWeightMedium,
    },
}));

class ConnectedReviewCommentTab extends React.Component {
    constructor (props) {
        super(props);

        this.searchFieldRef = React.createRef();
        // Expanded is true unless all panels are expanded
        let expandedToggled = !panels.some(panelId => (props.panelStatus[panelId] === false));

        this.state = {
            expandedToggled,
            searchString: '',
        };
    }

    componentDidMount () {
        window.addEventListener('keydown', this.onKeyDown);
        setScrollPosition(this.props.tabs);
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
            this.setState({ searchString: event.target.value });
        }
    }

    static getDerivedStateFromProps (nextProps, prevState) {
        // If all panels are got closed/opened change the expandedToggle status;
        let allAreClosed = !panels.reduce((accStatus, panelId) => (accStatus || Boolean(nextProps.panelStatus[panelId])), false);
        let allAreOpened = panels.reduce((accStatus, panelId) => (accStatus && Boolean(nextProps.panelStatus[panelId])), true);
        if ((prevState.expandedToggled === true && allAreOpened) ||
            (prevState.expandedToggled === false && allAreClosed)
        ) {
            return ({ expandedToggled: !prevState.expandedToggled });
        } else {
            return null;
        }
    }

    handleChange = (panelId) => () => {
        this.props.toggleReviewCommentPanels({ panelIds: [panelId] });
    }

    toggleShowResolved = () => {
        this.props.toggleReviewCommentShowResolved();
    }

    toggleExpand = () => {
        this.props.toggleReviewCommentPanels({ panelIds: panels, status: this.state.expandedToggled });
        this.setState({ expandedToggled: !this.state.expandedToggled });
    }

    openComments = (reviewCommentId) => () => {
        this.props.openModal({
            type: 'REVIEW_COMMENT',
            props: { sources: { reviewComments: [reviewCommentId] } },
        });
    }

    goToSource = (panelId, parentItemOid) => () => {
        const tabNames = this.props.tabs.tabNames;
        if (['standards', 'itemGroups', 'resultDisplays'].includes(panelId)) {
            let updateObj = {
                selectedTab: tabNames.indexOf(panelLabels[panelId]),
                currentScrollPosition: window.scrollY,
            };
            this.props.changeTab(updateObj);
        } else if (['analysisResults', 'itemDefs'].includes(panelId)) {
            let updateObj = {
                tabIndex: tabNames.indexOf(panelLabels[panelId]),
                groupOid: parentItemOid,
                scrollPosition: window.scrollY,
            };
            this.props.selectGroup(updateObj);
        } else if (['codeLists'].includes(panelId)) {
            // For codelists, navigate to the Coded Value tab instead
            let updateObj = {
                tabIndex: tabNames.indexOf('Coded Values'),
                groupOid: parentItemOid,
                scrollPosition: window.scrollY,
            };
            this.props.selectGroup(updateObj);
        }
    }

    toggleResolve = (oid) => () => {
        this.props.toggleResolveComment({
            oid: oid,
            author: this.props.author,
        });
    }

    exportReviewComments = () => {
        // Prepare data for the export
        const { reviewComments, mdv } = this.props;
        let exportData = {};
        panels.forEach(panelId => {
            let data = this.getReviewCommentData(reviewComments, panelId, true, mdv, undefined, true, this.props.removeHtmlTagsInCommentsExport);
            let panelStats = this.getPanelStats(data);
            exportData[panelId] = { data, panelStats };
        });
        // All comments
        let data = this.getReviewCommentData(reviewComments, 'allComments', true, mdv, undefined, true, this.props.removeHtmlTagsInCommentsExport);
        let panelStats = this.getPanelStats(data);
        exportData['allComments'] = { data, panelStats };
        ipcRenderer.send('exportReviewComments', exportData);
    }

    getReviewCommentData = (reviewComments, panelId, showResolved, mdv, searchString, extendedFormat, removeHtmlTagsInCommentsExport) => {
        // Filter required comments
        let results = [];
        let rcOids = Object.keys(reviewComments).filter(id => {
            if (panelId === 'standards') {
                return Object.keys(reviewComments[id].sources).some(sourceId => {
                    if (['standards', 'metaDataVersion', 'globalVariables', 'odm'].includes(sourceId)) {
                        return true;
                    }
                });
            } else if (panelId === 'allComments') {
                return true;
            } else {
                return Object.keys(reviewComments[id].sources).includes(panelId);
            }
        });

        rcOids.forEach(id => {
            let reviewComment = reviewComments[id];
            let commentData = {};
            if (extendedFormat) {
                commentData = { ...reviewComment, id };
                if (reviewComment.resolvedBy) {
                    commentData.resolvedFlag = 'Yes';
                }
                if (removeHtmlTagsInCommentsExport === true && typeof reviewComment.text === 'string') {
                    commentData.text = updateText(reviewComment.text);
                }
            } else {
                commentData = {
                    id,
                    text: DOMPurify.sanitize(reviewComment.text),
                    resolved: false,
                    author: reviewComment.author,
                };
            }
            if (reviewComment.resolvedBy) {
                if (showResolved === false) {
                    // In case resolved comments are not show, skip the iteration
                    return;
                } else {
                    commentData.resolved = true;
                }
            }
            // Get names of the sources
            let sourceName = '';
            let sourceParts = [];
            let sources = reviewComments[id].sources;
            if (panelId === 'standards') {
                let sourceId = Object.keys(sources)[0];
                switch (sourceId) {
                    case 'standards':
                        sourceName = 'Standards';
                        break;
                    case 'metaDataVersion':
                        sourceName = 'Metadata Version';
                        break;
                    case 'globalVariables':
                        sourceName = 'Global Variables';
                        break;
                    case 'odm':
                        sourceName = 'ODM';
                        break;
                    default:
                        sourceName = '';
                        break;
                }
                sourceParts.push(sourceName);
            } else if (panelId === 'allComments') {
                sourceName = 'Review Comment';
                sourceParts.push(sourceName);
            } else {
                let sourceId = Object.keys(sources)[0];
                let sourceValue = sources[sourceId][0];
                if (['analysisResults', 'resultDisplays'].includes(panelId)) {
                    if (sourceId &&
                        mdv.analysisResultDisplays &&
                        mdv.analysisResultDisplays[sourceId] &&
                        mdv.analysisResultDisplays[sourceId].hasOwnProperty(sourceValue) &&
                        mdv.analysisResultDisplays[sourceId][sourceValue].descriptions
                    ) {
                        if (panelId === 'analysisResults') {
                            sourceName = getDescription(mdv.analysisResultDisplays[sourceId][sourceValue]);
                            // Get name of the result display
                            const analysisResult = mdv.analysisResultDisplays[sourceId][sourceValue];
                            const resultDisplays = mdv.analysisResultDisplays.resultDisplays;
                            if (analysisResult.sources &&
                                analysisResult.sources.resultDisplays &&
                                analysisResult.sources.resultDisplays.length > 0 &&
                                resultDisplays.hasOwnProperty(analysisResult.sources.resultDisplays[0])
                            ) {
                                const resultDisplay = resultDisplays[analysisResult.sources.resultDisplays[0]];
                                commentData.parentItemOid = resultDisplay.oid;
                                if (resultDisplay) {
                                    sourceParts = [resultDisplay.name, sourceName];
                                    sourceName = `${resultDisplay.name} ${sourceName}`;
                                }
                            }
                        } else {
                            sourceName = mdv.analysisResultDisplays[sourceId][sourceValue].name;
                            sourceParts.push(sourceName);
                        }
                    }
                } else {
                    if (sourceId && mdv[sourceId] && mdv[sourceId].hasOwnProperty(sourceValue)) {
                        if (sourceId === 'itemDefs') {
                            const variableName = mdv[sourceId][sourceValue].name;
                            sourceName = '';
                            // Get the dataset name or the VLM name
                            const itemDef = mdv[sourceId][sourceValue];
                            if (itemDef.parentItemDefOid && mdv.itemDefs.hasOwnProperty(itemDef.parentItemDefOid)) {
                                // VLM
                                const parentItemDef = mdv.itemDefs[itemDef.parentItemDefOid];
                                const itemGroupOids = parentItemDef.sources && parentItemDef.sources.itemGroups && parentItemDef.sources.itemGroups;
                                itemGroupOids.forEach(itemGroupOid => {
                                    commentData.parentItemOid = itemGroupOid;
                                    if (itemGroupOid && mdv.itemGroups.hasOwnProperty(itemGroupOid)) {
                                        sourceName = `${sourceName} ${mdv.itemGroups[itemGroupOid].name}.${parentItemDef.name}.${variableName}`;
                                        sourceParts = sourceParts.concat([mdv.itemGroups[itemGroupOid].name, parentItemDef.name, variableName]);
                                    }
                                });
                            } else {
                                const itemGroupOids = itemDef.sources && itemDef.sources.itemGroups && itemDef.sources.itemGroups;
                                itemGroupOids.forEach(itemGroupOid => {
                                    commentData.parentItemOid = itemGroupOid;
                                    if (itemGroupOid && mdv.itemGroups.hasOwnProperty(itemGroupOid)) {
                                        sourceName = `${sourceName} ${mdv.itemGroups[itemGroupOid].name}.${variableName}`;
                                        sourceParts = sourceParts.concat([mdv.itemGroups[itemGroupOid].name, variableName, '']);
                                    }
                                });
                            }
                        } else {
                            if (sourceId === 'codeLists') {
                                commentData.parentItemOid = sourceValue;
                            }
                            sourceName = mdv[sourceId][sourceValue].name;
                            sourceParts.push(sourceName);
                        }
                    }
                }
            }
            commentData.sourceName = sourceName.trim();
            if (extendedFormat) {
                commentData.sourceParts = sourceParts;
            }
            if (searchString) {
                // If search string contains capital cases, use case-sensitive search
                const caseSensitiveSearch = /[A-Z]/.test(searchString);
                // Go through each text item and search for the corresponding text, exlude ID items
                const matched = Object.keys(commentData)
                    .filter(item => (!['id'].includes(item)))
                    .some(item => {
                        if (caseSensitiveSearch) {
                            return typeof commentData[item] === 'string' && commentData[item].includes(searchString);
                        } else {
                            return typeof commentData[item] === 'string' && commentData[item].toLowerCase().includes(searchString);
                        }
                    });
                if (!matched) {
                    return;
                }
            }
            results.push(commentData);
        });

        return results;
    };

    getPanelStats = (data) => {
        let result = { count: 0, resolvedCount: 0 };
        result.count = Object.keys(data).length;
        result.resolvedCount = Object.values(data).filter(comment => (comment.resolved)).length;
        return result;
    };

    getTable = (data, panelId) => {
        const { classes } = this.props;
        return (
            <Table className={classes.table}>
                <colgroup>
                    <col style={{ width: '15%' }}/>
                    <col style={{ width: '15%' }}/>
                    <col style={{ width: '55%' }}/>
                    <col style={{ width: '20%' }}/>
                </colgroup>
                <TableBody>
                    { data.map(row =>
                        <TableRow key={row.id} className={row.resolved ? classes.resolved : undefined}>
                            <CustomTableCell>
                                {row.sourceName}
                            </CustomTableCell>
                            <CustomTableCell>
                                {row.author}
                            </CustomTableCell>
                            <CustomTableCell>
                                <div className='htmlContent' dangerouslySetInnerHTML={{ __html: row.text }}/>
                            </CustomTableCell>
                            <CustomTableCell>
                                <Tooltip title="Open Comment" placement="bottom" enterDelay={700}>
                                    <IconButton onClick={this.openComments(row.id)} className={classes.icon}>
                                        <CommentIcon/>
                                    </IconButton>
                                </Tooltip>
                                <Tooltip title="Go to source" placement="bottom" enterDelay={700}>
                                    <IconButton
                                        onClick={this.goToSource(panelId, row.parentItemOid)}
                                        className={classes.icon}>
                                        <GoToSourceIcon/>
                                    </IconButton>
                                </Tooltip>
                                <Tooltip title={row.resolved ? 'Unresolve' : 'Resolve'} placement="bottom" enterDelay={700}>
                                    <IconButton
                                        onClick={this.toggleResolve(row.id)}
                                        className={classes.icon}
                                        disabled={this.props.windowType === 'reviewWindow'}>
                                        {row.resolved ? <Close/> : <Check/>}
                                    </IconButton>
                                </Tooltip>
                            </CustomTableCell>
                        </TableRow>
                    )}
                </TableBody>
            </Table>
        );
    }

    render () {
        const { classes, reviewComments, mdv, showResolved } = this.props;
        return (
            <div className={classes.root}>
                <Grid container spacing={1} sx={{
                    justifyContent: 'space-between'
                }}>
                    <Grid>
                        <Typography variant="h4" color='textSecondary' sx={{
                            display: 'inline'
                        }}>
                            Review comments
                        </Typography>
                    </Grid>
                    <Grid>
                        <Grid container spacing={2} sx={{
                            justifyContent: 'flex-end'
                        }}>
                            <Grid>
                                <TextField
                                    variant='outlined'
                                    label='Search'
                                    placeholder={shortcutLabel('Ctrl+F')}
                                    inputRef={this.searchFieldRef}
                                    defaultValue={this.state.searchString}
                                    onKeyDown={this.onSearchKeyDown}
                                    onBlur={(event) => { this.setState({ searchString: event.target.value }); }}
                                    slotProps={{
                                        htmlInput: { className: classes.searchInput, spellCheck: 'false' },
                                        inputLabel: { shrink: true }
                                    }} />
                            </Grid>
                            <Grid>
                                <Tooltip title="Export comments" placement="bottom" enterDelay={700}>
                                    <Fab
                                        size='small'
                                        color='default'
                                        onClick={ this.exportReviewComments }
                                        className={this.props.classes.exportComments}
                                    >
                                        <FileDownload/>
                                    </Fab>
                                </Tooltip>
                            </Grid>
                            <Grid>
                                <Button
                                    variant={showResolved ? 'contained' : 'outlined'}
                                    color={showResolved ? 'default' : 'primary'}
                                    onClick={ this.toggleShowResolved }
                                >
                                    {`${showResolved ? 'Hide' : 'Show'} resolved`}
                                </Button>
                            </Grid>
                            <Grid>
                                <Button variant='contained' onClick={this.toggleExpand}>
                                    {`${this.state.expandedToggled ? 'Expand' : 'Collapse'} all`}
                                    {this.state.expandedToggled ? <ExpandMoreIcon style={{ marginLeft: '7px' }}/> : <ExpandLessIcon style={{ marginLeft: '7px' }}/>}
                                </Button>
                            </Grid>
                        </Grid>
                    </Grid>
                    <Grid size={12}>
                        { panels.map(panelId => {
                            let data = this.getReviewCommentData(reviewComments, panelId, showResolved, mdv, this.state.searchString);
                            let panelStats = this.getPanelStats(data);
                            return (
                                <Accordion
                                    key={panelId}
                                    expanded={this.props.panelStatus[panelId] === true && panelStats.count > 0}
                                    onChange={this.handleChange(panelId)}
                                    disabled={panelStats.count === 0}
                                >
                                    <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                                        <Typography className={classes.heading}>{panelLabels[panelId]}</Typography>
                                        <Typography className={classes.secondaryHeading}>
                                            {panelStats.count} comment{panelStats.count !== 1 && ('s')}
                                            { panelStats.resolvedCount > 0 && (`(${panelStats.resolvedCount} resolved)`) }
                                        </Typography>
                                    </AccordionSummary>
                                    <AccordionDetails>
                                        {this.getTable(data, panelId)}
                                    </AccordionDetails>
                                </Accordion>
                            );
                        }) }
                    </Grid>
                </Grid>
            </div>
        );
    }
}

ConnectedReviewCommentTab.propTypes = {
    defineVersion: PropTypes.string.isRequired,
    reviewComments: PropTypes.object.isRequired,
    mdv: PropTypes.object.isRequired,
    odm: PropTypes.object.isRequired,
    author: PropTypes.string.isRequired,
    openModal: PropTypes.func.isRequired,
    selectGroup: PropTypes.func.isRequired,
    changeTab: PropTypes.func.isRequired,
    toggleResolveComment: PropTypes.func.isRequired,
    toggleReviewCommentPanels: PropTypes.func.isRequired,
    toggleReviewCommentShowResolved: PropTypes.func.isRequired,
    windowType: PropTypes.string,
    removeHtmlTagsInCommentsExport: PropTypes.bool,
};
ConnectedReviewCommentTab.displayName = 'ReviewCommentTab';

const ReviewCommentTab = connect(mapStateToProps, mapDispatchToProps)(ConnectedReviewCommentTab);
export default withStyles(ReviewCommentTab, styles);
