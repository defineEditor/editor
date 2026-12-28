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
import { connect } from 'react-redux';
import { withStyles } from 'tss-react/mui';
import IconButton from '@mui/material/IconButton';
import TextField from '@mui/material/TextField';
import DocumentEditor from 'editors/documentEditor.js';
import Grid from '@mui/material/Grid';
import RemoveIcon from '@mui/icons-material/RemoveCircleOutlineOutlined';
import AddIcon from '@mui/icons-material/AddCircle';
import Typography from '@mui/material/Typography';
import InsertLink from '@mui/icons-material/InsertLink';
import Tooltip from '@mui/material/Tooltip';
import { Document } from 'core/defineStructure.js';
import checkForSpecialChars from 'utils/checkForSpecialChars.js';

const styles = theme => ({
    iconButton: {
        marginLeft: '0px',
        marginRight: '0px',
        marginBottom: '8px',
    },
    resultDisplayInput: {
        marginBottom: '8px',
    },
    helperText: {
        whiteSpace: 'pre-wrap',
        color: theme.vars.palette.primary.main,
    },
    code: {
        fontFamily: "'JetBrains Mono Variable', monospace"
    },
});

const mapStateToProps = state => {
    return {
        leafs: state.present.odm.study.metaDataVersion.leafs,
        lang: state.present.odm.study.metaDataVersion.lang,
    };
};

class ConnectedArmProgrammingCodeView extends React.Component {
    addDocument = () => {
        let leafs = this.props.leafs;
        if (leafs && Object.keys(leafs).length > 0) {
            let document = new Document({ leafId: Object.keys(leafs)[0] });
            this.props.onChange('addDocument')(document);
        } else {
            this.props.onChange('addDocument')();
        }
    }

    render () {
        const { classes, programmingCode } = this.props;
        let issueContext = false;
        let issueCode = false;
        let helperTextContext;
        let helperTextCode;
        let context;
        let code;
        let docObj;
        if (programmingCode !== undefined) {
            context = programmingCode.context || '';
            code = programmingCode.code || '';
            docObj = { documents: programmingCode.documents };
            if (context !== '') {
                // Check for special characters
                // eslint-disable-next-line no-control-regex
                let issues = checkForSpecialChars(context, new RegExp(/[^\u0020-\u007f]/, 'g'));
                if (issues.length > 0) {
                    issueContext = true;
                    helperTextContext = issues.join('\n');
                }
            }
            if (code !== '') {
                // Check for special characters
                // eslint-disable-next-line no-control-regex
                let issues = checkForSpecialChars(code, new RegExp(/[^\u0009\u000A\u000D\u0020-\u007f]/, 'g'));
                if (issues.length > 0) {
                    issueCode = true;
                    helperTextCode = issues.join('\n');
                }
            }
        }

        return (
            <Grid container>
                <Grid size={12}>
                    <Typography variant="subtitle1">
                        Programming Code
                        <Tooltip title={programmingCode === undefined ? 'Add ProgrammingCode' : 'Remove ProgrammingCode'} placement='bottom' enterDelay={1000}>
                            <span>
                                <IconButton
                                    onClick={programmingCode === undefined ? this.props.onChange('addProgrammingCode') : this.props.onChange('deleteProgrammingCode')}
                                    className={classes.iconButton}
                                    color={programmingCode === undefined ? 'primary' : 'secondary'}>
                                    {programmingCode === undefined ? <AddIcon/> : <RemoveIcon/>}
                                </IconButton>
                            </span>
                        </Tooltip>
                        <Tooltip title='Add Link to Document' placement='bottom' enterDelay={1000}>
                            <span>
                                <IconButton
                                    onClick={this.addDocument}
                                    className={classes.iconButton}
                                    color='primary'
                                    disabled={programmingCode === undefined || Object.keys(this.props.leafs).length < 1}>
                                    <InsertLink/>
                                </IconButton>
                            </span>
                        </Tooltip>
                    </Typography>
                </Grid>
                { programmingCode !== undefined &&
                        <Grid size={12}>
                            <TextField
                                label="Context"
                                multiline
                                fullWidth
                                maxRows="10"
                                helperText={issueContext && helperTextContext}
                                value={context}
                                className={classes.resultDisplayInput}
                                onChange={this.props.onChange('contextUpdate')}
                                slotProps={{
                                    formHelperText: { className: classes.helperText }
                                }}
                            />
                            <TextField
                                label="Code"
                                multiline
                                fullWidth
                                maxRows="40"
                                helperText={issueCode && helperTextCode}
                                value={code}
                                className={classes.resultDisplayInput}
                                onChange={this.props.onChange('codeUpdate')}
                                slotProps={{
                                    input: { classes: { input: classes.code } },
                                    formHelperText: { className: classes.helperText }
                                }} />
                            <DocumentEditor
                                parentObj={docObj}
                                handleChange={this.props.onChange('updateDocument')}
                                leafs={this.props.leafs}
                            />
                        </Grid>
                }
            </Grid>
        );
    }
}

ConnectedArmProgrammingCodeView.propTypes = {
    programmingCode: PropTypes.object,
    leafs: PropTypes.object.isRequired,
    lang: PropTypes.string.isRequired,
    onChange: PropTypes.func.isRequired,
};

const ArmProgrammingCodeView = connect(mapStateToProps)(ConnectedArmProgrammingCodeView);
export default withStyles(ArmProgrammingCodeView, styles);
