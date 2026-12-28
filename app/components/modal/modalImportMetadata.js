/***********************************************************************************
* This file is part of Visual Define-XML Editor. A program which allows to review  *
* and edit XML files created using the CDISC Define-XML standard.                  *
* Copyright (C) 2020 Dmitry Kolosov                                                *
*                                                                                  *
* Visual Define-XML Editor is free software: you can redistribute it and/or modify *
* it under the terms of version 3 of the GNU Affero General Public License         *
*                                                                                  *
* Visual Define-XML Editor is distributed in the hope that it will be useful,      *
* but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY   *
* or FITNESS FOR A PARTICULAR PURPOSE. See the GNU Affero General Public License   *
* version 3 (http://www.gnu.org/licenses/agpl-3.0.txt) for more details.           *
***********************************************************************************/

import React, { useState } from 'react';
import { makeStyles } from 'tss-react/mui';
import { useDispatch, useSelector } from 'react-redux';
import { clipboard } from 'platform';
import { cleanPastedText, convertLayout, convertTabs } from 'utils/importMetadata/layout.js';
import Dialog from '@mui/material/Dialog';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import HeaderDialogTitle from 'components/utils/headerDialogTitle.js';
import Tabs from '@mui/material/Tabs';
import Tab from '@mui/material/Tab';
import Button from '@mui/material/Button';
import AppBar from '@mui/material/AppBar';
import MenuItem from '@mui/material/MenuItem';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import Toolbar from '@mui/material/Toolbar';
import Typography from '@mui/material/Typography';
import TextField from '@mui/material/TextField';
import CopyIcon from '@mui/icons-material/ContentCopy';
import PasteIcon from '@mui/icons-material/ContentPaste';
import InternalHelp from 'components/utils/internalHelp.js';
import LoadFromXpt from 'components/utils/loadFromXpt.js';
import LoadFromDefine from 'components/utils/loadFromDefine.js';
import convertImportMetadata from 'utils/convertImportMetadata.js';
import MetadataImportTableView from 'components/utils/metadataImportTableView.js';
import ImportMetadataOptions from 'components/utils/importMetadataOptions.js';
import {
    openModal,
    closeModal,
    openSnackbar,
    addImportMetadata,
} from 'actions/index.js';

const getStyles = makeStyles()(theme => ({
    dialog: {
        position: 'absolute',
        top: '5%',
        maxWidth: 10000,
        height: '90%',
        width: '95%',
        overflowX: 'auto',
        overflowY: 'auto',
        margin: '0 auto',
        display: 'flex',
    },
    title: {
        padding: 0,
    },
    firstAppBar: {
        paddingTop: theme.spacing(1),
        paddingBottom: theme.spacing(1),
    },
    helpIcon: {
        marginLeft: theme.spacing(1),
        boxShadow: 'none',
    },
    titleLabel: {
        display: 'none',
        [theme.breakpoints.up('sm')]: {
            display: 'block',
        },
    },
    formatLabel: {
        display: 'none',
        marginLeft: theme.spacing(2),
        [theme.breakpoints.up('sm')]: {
            display: 'block',
        },
    },
    loadLabel: {
        display: 'none',
        marginLeft: theme.spacing(3),
        [theme.breakpoints.up('sm')]: {
            display: 'block',
        },
    },
    content: {
        padding: 0,
        '.MuiDialogTitle-root + &': { paddingTop: 0 },
        display: 'flex',
    },
    mainContent: {
        padding: '8px 24px',
    },
    layoutSelect: {
        marginLeft: theme.spacing(1),
        width: 80,
    },
    button: {
        marginLeft: theme.spacing(1),
    },
    clipboardIcon: {
        color: theme.vars.palette.text.secondary,
        marginLeft: theme.spacing(1),
    },
    grow: {
        flexGrow: 1,
    },
    color: {
        color: theme.vars.palette.text.primary,
    },
    select: {
        marginTop: 2,
        fontSize: 20,
    },
}));

const varDefault = {
    isEnabled: false,
    applyToVlm: true,
    conditions: [{ field: 'dataset', comparator: 'IN', selectedValues: [], regexIsValid: true }],
    connectors: [],
};

const clDefault = {
    isEnabled: false,
    applyToVlm: false,
    conditions: [{ field: 'codeList', comparator: 'IN', selectedValues: [], regexIsValid: true }],
    connectors: [],
};

const rlDefault = {
    isEnabled: false,
    applyToVlm: false,
    conditions: [{ field: 'resultDisplay', comparator: 'IN', selectedValues: [], regexIsValid: true }],
    connectors: [],
};

const tabNames = ['datasets', 'variables', 'codeLists', 'codedValues', 'resultDisplays', 'analysisResults'];
const tabLabels = ['Datasets', 'Variables', 'Codelists', 'Coded Values', 'Result Displays', 'Analysis Results'];
let placeholders = {
    datasets: 'dataset,label,class, ...\nADSL,Subject Level Analysis Dataset,ADSL,...\nADLB,Laboratory Analysis Laboratory Dataset,BDS,...',
    variables: 'dataset,variable,length,...\nADSL,AVAL,20,...\nADSL,AVAL.AST,8,...',
    codeLists: 'codeList,codeListType,dataType,...\nNo Yes Response,decoded,text,...\nRace,decoded,text,...',
    codedValues: 'codeList,codedValue,decode,...\nNo Yes Response,Y,Yes,...\nNo Yes Response,N,No,...',
    resultDisplays: 'resultDisplay,description,...\nTable 1.1,Kaplan-Meier Overall Survival Analysis,...',
    analysisResults: 'resultDisplay,description,...\nTable 1.1,OS Analysis,...',
};

const ModalImportMetadata = (props) => {
    const dispatch = useDispatch();
    let { classes } = getStyles();
    const reviewMode = useSelector(state => state.present.ui.main.reviewMode);
    const options = useSelector(state => state.present.ui.main.metadataImportOptions);
    const onlyArmEdit = useSelector(state => state.present.settings.editor.onlyArmEdit);
    const hasArm = useSelector(state => state.present.odm.study.metaDataVersion.analysisResultDisplays !== undefined &&
        Object.keys(state.present.odm.study.metaDataVersion.analysisResultDisplays).length > 0
    );

    const [varData, setVarData] = useState('');
    const [dsData, setDsData] = useState('');
    const [codeListData, setCodeListData] = useState('');
    const [codedValueData, setCodedValueData] = useState('');
    const [resultDisplayData, setResultDisplayData] = useState('');
    const [analysisResultData, setAnalysisResultData] = useState('');
    const [showXptLoad, setShowXptLoad] = useState(false);
    const [showDefineLoad, setShowDefineLoad] = useState(false);

    const [currentTab, setCurrentTab] = useState(props.tab || 'variables');
    const handleTabChange = (event, newTab) => {
        setCurrentTab(newTab);
    };

    let currentData = [dsData, varData, codeListData, codedValueData, resultDisplayData, analysisResultData][tabNames.indexOf(currentTab)];
    let currentSetter = [setDsData, setVarData, setCodeListData, setCodedValueData, setResultDisplayData, setAnalysisResultData][tabNames.indexOf(currentTab)];
    const handleChange = (event) => {
        currentSetter(event.target.value);
    };

    const handleClose = () => {
        dispatch(closeModal({ type: props.type }));
    };

    const onKeyDown = (event) => {
        if (event.key === 'Escape' || event.keyCode === 27) {
            handleClose();
        }
    };

    const [filters, setFilters] = useState({
        dataset: varDefault,
        variable: varDefault,
        codeList: clDefault,
        codedValue: clDefault,
        resultDisplay: rlDefault,
        analysisResult: rlDefault,
    });

    const [selectedAttributes, setSelectedAttributes] = useState({
        dataset: [],
        variable: [],
        codeList: [],
        codedValue: [],
        resultDisplay: [],
        analysisResult: [],
    });

    const [selectedItems, setSelectedItems] = useState({
        dataset: [],
        variable: [],
        codeList: [],
        codedValue: [],
        resultDisplay: [],
        analysisResult: [],
    });

    const [selectedItemNum, setSelectedItemNum] = useState({
        dataset: 0,
        variable: 0,
        codeList: 0,
        codedValue: 0,
        resultDisplay: 0,
        analysisResult: 0,
    });

    const handleImportMetadata = async () => {
        const tabData = [dsData, varData, codeListData, codedValueData, resultDisplayData, analysisResultData];
        const { data, failed } = convertTabs(tabData, layout, 'table', options);
        const metadata = {
            dsData: data[0],
            varData: data[1],
            codeListData: data[2],
            codedValueData: data[3],
            resultDisplayData: data[4],
            analysisResultData: data[5],
        };
        let convertedMetadata;
        try {
            if (failed.length > 0) {
                throw new Error(`Invalid data on tab: ${failed.map(index => tabLabels[index]).join(', ')}`);
            }
            convertedMetadata = convertImportMetadata(metadata);
            dispatch(addImportMetadata(convertedMetadata));
            dispatch(closeModal({ type: props.type }));
        } catch (error) {
            dispatch(openModal({
                type: 'GENERAL',
                props: {
                    title: 'Failed Import',
                    markdown: true,
                    message: 'Check your are using a correct **Format** option and the metadata is properly structured.\n\nError message(s):\n\n' + error.message
                }
            }));
        }
    };

    const handleXptFinish = (varData, dsData, codedValueData) => {
        setShowXptLoad(false);
        if (layout !== 'csv') {
            setVarData(convertLayout(varData, 'csv', layout, options));
            setDsData(convertLayout(dsData, 'csv', layout, options));
            setCodedValueData(convertLayout(codedValueData, 'csv', layout, options));
        } else {
            setVarData(varData);
            setDsData(dsData);
            setCodedValueData(codedValueData);
        }
    };

    const handleDefineFinish = (varData, dsData, codeListData, codedValueData, resultDisplayData, analysisResultData) => {
        setShowDefineLoad(false);
        if (layout !== 'csv') {
            setVarData(convertLayout(varData, 'csv', layout, options));
            setDsData(convertLayout(dsData, 'csv', layout, options));
            setCodeListData(convertLayout(codeListData, 'csv', layout, options));
            setCodedValueData(convertLayout(codedValueData, 'csv', layout, options));
            setResultDisplayData(convertLayout(resultDisplayData, 'csv', layout, options));
            setAnalysisResultData(convertLayout(analysisResultData, 'csv', layout, options));
        } else {
            setVarData(varData);
            setDsData(dsData);
            setCodeListData(codeListData);
            setCodedValueData(codedValueData);
            setResultDisplayData(resultDisplayData);
            setAnalysisResultData(analysisResultData);
        }
    };

    const copyToClipboard = () => {
        if (layout === 'table') {
            clipboard.writeText(JSON.stringify(currentData));
        } else {
            clipboard.writeText(currentData);
        }
    };

    const pasteFromClipboard = async () => {
        if (layout !== 'table') {
            let data = await clipboard.readText();
            data = cleanPastedText(data, layout);
            currentSetter(data);
        } else {
            try {
                currentSetter(JSON.parse(await clipboard.readText()));
            } catch (error) {
                dispatch(
                    openSnackbar({
                        type: 'error',
                        message: 'Invalid JSON data',
                    })
                );
            }
        }
    };

    const [layout, setLayout] = useState('excel');
    const handleLayout = (event) => {
        const newLayout = event.target.value;
        const tabData = [dsData, varData, codeListData, codedValueData, resultDisplayData, analysisResultData];
        const { data, failed } = convertTabs(tabData, layout, newLayout, options);
        // Check if any of the data tabs failed during conversion
        if (failed.length > 0) {
            dispatch(
                openSnackbar({
                    type: 'error',
                    message: 'Invalid data',
                })
            );
        } else {
            const setters = [setDsData, setVarData, setCodeListData, setCodedValueData, setResultDisplayData, setAnalysisResultData];
            data.forEach((converted, index) => {
                setters[index](converted);
            });
            setLayout(newLayout);
        }
    };

    let placeholder = placeholders[currentTab];
    if (layout !== 'csv') {
        placeholder = placeholder.replace(/,/g, '\t');
    }

    return (
        <React.Fragment>
            <Dialog
                open
                onKeyDown={onKeyDown}
                tabIndex='0'
                slotProps={{
                    paper: { className: classes.dialog }
                }}>
                <HeaderDialogTitle className={classes.title} spacing='none'>
                    <AppBar position="relative" className={classes.firstAppBar}>
                        <Toolbar variant="dense">
                            <Typography className={classes.titleLabel} variant="h6" noWrap>
                                Import metadata
                                <InternalHelp helpId='IMPORT_METADATA' buttonClass={classes.helpIcon} />
                            </Typography>
                            <Typography className={classes.formatLabel} variant="h6" noWrap>
                                Format:
                            </Typography>
                            <TextField
                                value={layout}
                                onChange={handleLayout}
                                className={classes.layoutSelect}
                                select
                                margin='dense'
                                slotProps={{
                                    input: {
                                        disableUnderline: true,
                                    },

                                    select: {
                                        className: classes.select,
                                        classes: {
                                            icon: classes.color,
                                            select: classes.color,
                                            root: classes.color,
                                        },
                                    }
                                }}>
                                <MenuItem key='csv' value={'csv'}>CSV</MenuItem>
                                <MenuItem key='excel' value={'excel'}>Excel</MenuItem>
                                <MenuItem key='table' value={'table'}>Table</MenuItem>
                            </TextField>
                            <Typography className={classes.loadLabel} variant="h6" noWrap>
                                Load From:
                            </Typography>
                            <Button
                                variant='contained'
                                onClick={() => { setShowXptLoad(true); }}
                                className={classes.button}>
                                XPT
                            </Button>
                            <Button
                                variant='contained'
                                onClick={() => { setShowDefineLoad(true); }}
                                className={classes.button}>
                                Define
                            </Button>
                            <div className={classes.grow} />
                            <ImportMetadataOptions/>
                            <Tooltip
                                title='Copy to clipboard'
                                placement='bottom'
                                enterDelay={700}
                            >
                                <IconButton onClick={copyToClipboard} className={classes.clipboardIcon}>
                                    <CopyIcon/>
                                </IconButton>
                            </Tooltip>
                            <Tooltip
                                title='Paste from clipboard'
                                placement='bottom'
                                enterDelay={700}
                            >
                                <IconButton
                                    onClick={pasteFromClipboard}
                                    className={classes.clipboardIcon}>
                                    <PasteIcon/>
                                </IconButton>
                            </Tooltip>
                        </Toolbar>
                    </AppBar>
                    <AppBar position='static' color='default'>
                        <Tabs
                            value={currentTab}
                            onChange={handleTabChange}
                            variant='fullWidth'
                            centered
                            indicatorColor='primary'
                            textColor='primary'
                        >
                            { tabNames
                                .filter(tab => (hasArm === true || !['analysisResults', 'resultDisplays'].includes(tab)))
                                .map((tab, index) => {
                                    return <Tab value={tab} key={tab} label={tabLabels[index]}/>;
                                })
                            }
                        </Tabs>
                    </AppBar>
                </HeaderDialogTitle>
                <DialogContent className={classes.content}>
                    { layout === 'table' && typeof currentData === 'object' ? (
                        <MetadataImportTableView data={currentData} />
                    ) : (
                        <TextField
                            multiline
                            autoFocus
                            fullWidth
                            value={currentData}
                            className={classes.mainContent}
                            placeholder={placeholder}
                            onChange={handleChange}
                            slotProps={{
                                input: {
                                    disableUnderline: true,
                                    classes: {
                                        root: classes.textFieldRoot,
                                        input: classes.textFieldInput,
                                    },
                                }
                            }}
                        />
                    )
                    }
                </DialogContent>
                <DialogActions>
                    <Button
                        onClick={handleImportMetadata}
                        color="primary"
                        disabled={reviewMode ||
                                (onlyArmEdit && (varData !== '' || dsData !== '' || codedValueData !== '' || codeListData !== '')) ||
                                (varData === '' && dsData === '' && codedValueData === '' && codeListData === '' && resultDisplayData === '' && analysisResultData === '')}
                    >
                        Import
                    </Button>
                    <Button onClick={handleClose} color="default">
                        Close
                    </Button>
                </DialogActions>
            </Dialog>
            { showXptLoad &&
                    <LoadFromXpt onClose={() => { setShowXptLoad(false); }} onFinish={handleXptFinish}/>
            }
            { showDefineLoad &&
                    <LoadFromDefine
                        onClose={() => { setShowDefineLoad(false); }}
                        onFinish={handleDefineFinish}
                        selection={{
                            filters,
                            setFilters,
                            selectedAttributes,
                            setSelectedAttributes,
                            selectedItems,
                            setSelectedItems,
                            selectedItemNum,
                            setSelectedItemNum,
                        }}
                    />
            }
        </React.Fragment>
    );
};

export default ModalImportMetadata;
