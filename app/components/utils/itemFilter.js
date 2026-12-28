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

import React from 'react';
import { connect } from 'react-redux';
import PropTypes from 'prop-types';
import clone from 'clone';
import { withStyles } from 'tss-react/mui';
import Grid from '@mui/material/Grid';
import Dialog from '@mui/material/Dialog';
import DialogContent from '@mui/material/DialogContent';
import HeaderDialogTitle from 'components/utils/headerDialogTitle.js';
import FormControl from '@mui/material/FormControl';
import FormGroup from '@mui/material/FormGroup';
import FormControlLabel from '@mui/material/FormControlLabel';
import Switch from '@mui/material/Switch';
import TextField from '@mui/material/TextField';
import IconButton from '@mui/material/IconButton';
import Button from '@mui/material/Button';
import DoneAll from '@mui/icons-material/DoneAll';
import RemoveIcon from '@mui/icons-material/RemoveCircleOutlineOutlined';
import Autocomplete from '@mui/material/Autocomplete';
import { getDescription } from 'utils/defineStructureUtils.js';
import getSelectionList from 'utils/getSelectionList.js';
import getTableDataAsText from 'utils/getTableDataAsText.js';
import getItemGroupDataAsText from 'utils/getItemGroupDataAsText.js';
import getCodeListDataAsText from 'utils/getCodeListDataAsText.js';
import getCodedValuesAsText from 'utils/getCodedValuesAsText.js';
import getAnalysisResultDataAsText from 'utils/getAnalysisResultDataAsText.js';
import InternalHelp from 'components/utils/internalHelp.js';
import { filterFieldsByType, comparators } from 'constants/filterSettings.js';
import {
    updateFilter
} from 'actions/index.js';

const styles = theme => ({
    dialog: {
        position: 'absolute',
        top: '10%',
        maxHeight: '80%',
        width: '60%',
        overflowX: 'auto',
        overflowY: 'auto',
        paddingBottom: theme.spacing(1),
        margin: '0 auto',
        borderRadius: '10px',
        border: '2px solid',
        borderColor: 'primary',
    },
    // Rows of fields, which are containers themselves, and the lines between them: only the lines are spaced
    rows: {
        margin: theme.spacing(-1),
        width: `calc(100% + ${theme.spacing(2)})`,
        '& > .MuiGrid-root:not(.MuiGrid-container)': { padding: theme.spacing(1) },
    },
    textField: {
        whiteSpace: 'normal',
        minWidth: '120px',
    },
    textFieldComparator: {
        whiteSpace: 'normal',
        minWidth: '50px',
    },
    textFieldValues: {
        whiteSpace: 'normal',
        minWidth: '100px',
        marginLeft: theme.spacing(1),
    },
    autocompleteField: {
        whiteSpace: 'normal',
        minWidth: '250px',
        marginLeft: theme.spacing(1),
    },
    valuesGridItem: {
        maxWidth: '60%',
        marginLeft: theme.spacing(1),
    },
    buttonLine: {
        marginTop: theme.spacing(2),
        marginBottom: theme.spacing(2),
    },
    connector: {
        marginLeft: theme.spacing(7),
        marginTop: theme.spacing(2),
        padding: theme.spacing(0.5, 0.5, 0, 0.5),
    },
    firstRangeCheck: {
        marginLeft: theme.spacing(8),
        marginTop: theme.spacing(2),
    },
    followingRangeCheck: {
        marginTop: theme.spacing(2),
    },
    button: {
        marginLeft: theme.spacing(1),
    },
    controlButtons: {
        marginTop: theme.spacing(4),
        marginLeft: theme.spacing(1),
    },
});

// Redux functions
const mapDispatchToProps = dispatch => {
    return {
        updateFilter: (oid, updateObj) => dispatch(updateFilter(oid, updateObj)),
    };
};

const mapStateToProps = (state, props) => {
    if (props.source === 'studies') {
        return {};
    } else {
        return {
            mdv: state.present.odm.study.metaDataVersion,
            defineVersion: state.present.odm.study.metaDataVersion.defineVersion,
        };
    }
};

class ConnectedItemFilter extends React.Component {
    constructor (props) {
        super(props);
        const type = props.type;
        let conditions;
        let connectors;
        let filterFields = { ...filterFieldsByType[props.type] };
        // Add Any item filters;
        let countString = 0;
        let countNumber = 0;
        let countFlag = 0;
        Object.values(filterFields).forEach(field => {
            if (field.type === 'string') {
                countString += 1;
            }
            if (field.type === 'number') {
                countNumber += 1;
            }
            if (field.type === 'flag') {
                countFlag += 1;
            }
        });
        if (countString > 1) {
            filterFields.anyString = { label: 'Any Text', type: 'string' };
        }
        if (countNumber > 1) {
            filterFields.anyNumber = { label: 'Any Number', type: 'number' };
        }
        if (countFlag > 1) {
            filterFields.anyFlag = { label: 'Any Flag', type: 'flag' };
        }
        if (this.props.filter.conditions.length !== 0) {
            conditions = clone(this.props.filter.conditions);
            connectors = clone(this.props.filter.connectors);
        } else {
            conditions = [{
                field: Object.keys(filterFields)[0],
                comparator: this.props.source === 'studies' ? 'EQ' : 'IN',
                selectedValues: [],
                regexIsValid: true,
                level: 0
            }];
            connectors = [];
        }
        // Get the whole table
        // If itemGroupId is provided as a property, use only it
        let values = {};
        if (props.source !== 'studies') {
            if (type === 'variable') {
                if (this.props.itemGroupOid) {
                    values = this.getValues(type, this.props.itemGroupOid, filterFields);
                } else {
                    values = this.getValuesForItemGroups(conditions[0].selectedValues);
                    let itemGroups = this.props.mdv.itemGroups;
                    // Get the list of all datasets
                    values.dataset = Object.keys(itemGroups).map(itemGroupOid => (itemGroups[itemGroupOid].name));
                }
            } else if (['dataset', 'codeList', 'codedValue', 'resultDisplay', 'analysisResult'].includes(type)) {
                values = this.getValues(type, undefined, filterFields);
            }
            // As filters are cross-dataset, it is possible that some of the values are not in the new dataset
            // add all values which are already in the IN, NOTIN, EQ, NE filters
            conditions.forEach(condition => {
                if (['IN', 'NOTIN', 'EQ', 'NE'].includes(condition.comparator)) {
                    condition.selectedValues.forEach(selectedValue => {
                        if (selectedValue !== undefined && !values[condition.field].includes(selectedValue)) {
                            values[condition.field].push(selectedValue);
                        }
                    });
                }
            });
        }

        this.state = {
            conditions,
            connectors,
            values,
            filterFields,
            applyToVlm: this.props.filter.applyToVlm,
        };
    }

    handleChange = (name, index, connector) => (updateObj, options) => {
        let result = [ ...this.state.conditions ];
        const type = this.props.type;
        const filterFields = this.state.filterFields;
        result[index] = { ...this.state.conditions[index] };
        if (name === 'field') {
            // Do nothing if name did not change
            if (result[index].field === updateObj.target.value) {
                return;
            }
            result[index].field = updateObj.target.value;
            if (filterFields[this.state.conditions[index].field].type !== filterFields[result[index].field].type ||
                ['IN', 'NOTIN', 'EQ', 'NE'].includes(result[index].comparator)) {
                // If field type changed or IN/NOTIN/EQ/NE comparators were used, reset all other values
                // For flags use EQ as a default comparator
                // For Any String use CONTAINS
                // For Any Number use EQ
                if (filterFields[result[index].field].type === 'flag' || result[index].field === 'anyNumber') {
                    result[index].comparator = 'EQ';
                } else if (result[index].field === 'anyString') {
                    result[index].comparator = 'CONTAINS';
                } else if (this.props.source === 'studies') {
                    result[index].comparator = 'EQ';
                } else {
                    result[index].comparator = 'IN';
                }
                result[index].selectedValues = [];
                result[index].regexIsValid = true;
                result[index].level = 0;
            }
            this.setState({
                conditions: result,
            });
        } else if (name === 'comparator') {
            let newValues;
            if (result[index].comparator === updateObj.target.value) {
                return;
            }
            result[index].comparator = updateObj.target.value;
            // In case of regular expression, verify it is valid
            result[index].regexIsValid = true;
            if (result[index].comparator.startsWith('REGEX')) {
                try {
                    RegExp(result[index].selectedValues[0]);
                } catch (e) {
                    result[index].regexIsValid = false;
                }
            }
            // Reset check values if there are multiple values selected and changing from IN/NOT to a comparator with a single value
            if (['NOTIN', 'IN'].indexOf(this.state.conditions[index].comparator) >= 0 &&
                ['NOTIN', 'IN'].indexOf(result[index].comparator) < 0 &&
                result[index].selectedValues.length > 1
            ) {
                result[index].selectedValues = [];
            } else if (['NOTIN', 'IN'].indexOf(this.state.conditions[index].comparator) < 0 &&
                ['NOTIN', 'IN'].indexOf(result[index].comparator) >= 0 &&
                result[index].selectedValues.length === 1
            ) {
                // When changed from EQ/NE/REGEX/... to IN/NOTIN
                // It is possible that custom value was used and then user switched to NOTIN/IN selection
                // In this case add custom value to the values, so that they are shown in the drop-down selection
                const values = this.state.values;
                if (values.hasOwnProperty(result[index].field) && !values[result[index].field].includes(result[index].selectedValues[0])) {
                    newValues = { ...values, [result[index].field]: values[result[index].field].concat(result[index].selectedValues) };
                }
            }
            if (newValues === undefined) {
                this.setState({
                    conditions: result,
                });
            } else {
                this.setState({
                    conditions: result,
                    values: newValues,
                });
            }
        } else if (name === 'selectedValues' || name === 'selectAllValues') {
            if (name === 'selectAllValues' && this.state.values.hasOwnProperty(result[index].field)) {
                if (result[index].selectedValues.length === this.state.values[result[index].field].length) {
                    result[index].selectedValues = [];
                } else {
                    result[index].selectedValues = this.state.values[result[index].field];
                }
            } else if (name === 'selectAllValues') {
                // Select All does nothing when there is no codelist
                return;
            } else {
                if (Array.isArray(options)) {
                    result[index].selectedValues = options;
                } else if (typeof options !== 'object' && options !== undefined) {
                    result[index].selectedValues = [options];
                } else if (typeof updateObj.target.value === 'object') {
                    // Fix an issue when a blank values appreas when keyboard is used
                    // TODO: Investigate issue, see https://trello.com/c/GVhBqI4W/65
                    result[index].selectedValues = updateObj.target.value.filter(value => value !== '');
                } else {
                    result[index].selectedValues = [updateObj.target.value];
                }
            }
            // In case of a regular expression, verify it is valid
            result[index].regexIsValid = true;
            if (result[index].comparator.startsWith('REGEX')) {
                try {
                    RegExp(result[index].selectedValues[0]);
                } catch (e) {
                    result[index].regexIsValid = false;
                }
            }
            // If dataset is selected, update possible values
            if (type === 'variable' && result[index].field === 'dataset') {
                let newValues = this.getValuesForItemGroups(result[index].selectedValues);
                newValues.dataset = this.state.values.dataset;
                // Add values from existing conditions
                this.state.conditions.forEach(condition => {
                    if (['IN', 'NOTIN', 'EQ', 'NE'].includes(condition.comparator)) {
                        condition.selectedValues.forEach(selectedValue => {
                            if (!newValues[condition.field].includes(selectedValue)) {
                                newValues[condition.field].push(selectedValue);
                            }
                        });
                    }
                });
                this.setState({
                    conditions: result,
                    values: newValues,
                });
            } else {
                this.setState({
                    conditions: result,
                });
            }
        } else if (name === 'addRangeCheck') {
            let newIndex = result.length;
            let connectors = this.state.connectors.slice();
            connectors.push(connector);
            result[newIndex] = {};
            // Reset all other values
            if (type === 'variable') {
                result[newIndex].field = 'name';
            } else if (type === 'dataset') {
                result[newIndex].field = 'dataset';
            } else if (type === 'codeList' || type === 'codedValue') {
                result[newIndex].field = 'codeList';
            } else if (type === 'resultDisplay' || type === 'analysisResult') {
                result[newIndex].field = 'resultDisplay';
            }
            if (this.props.source === 'studies') {
                result[newIndex].comparator = 'EQ';
            } else {
                result[newIndex].comparator = 'IN';
            }
            result[newIndex].selectedValues = [];
            result[newIndex].regexIsValid = true;
            result[newIndex].level = 0;
            this.setState({
                conditions: result,
                connectors,
            });
        } else if (name === 'switchConnector') {
            let connectors = this.state.connectors.slice();
            connectors[index - 1] = connectors[index - 1] === 'AND' ? 'OR' : 'AND';
            this.setState({
                connectors,
            });
        } else if (name === 'deleteRangeCheck') {
            let connectors = this.state.connectors.slice();
            result.splice(index, 1);
            if (index !== 0) {
                connectors.splice(index - 1, 1);
            }
            this.setState({
                conditions: result,
                connectors,
            });
        }
    }

    getValuesForItemGroups = itemGroupNames => {
        // Get itemGroupOids from name
        let itemGroupOids = [];
        const filterFields = filterFieldsByType['variable'];
        Object.keys(this.props.mdv.itemGroups).forEach(itemGroupOid => {
            if (itemGroupNames.includes(this.props.mdv.itemGroups[itemGroupOid].name)) {
                itemGroupOids.push(itemGroupOid);
            }
        });
        // Default values
        let values = {};
        Object.keys(filterFields).forEach(field => {
            values[field] = [];
        });
        // Extract values for each dataset
        itemGroupOids.forEach(itemGroupOid => {
            let itemGroupValues = this.getValues('variable', itemGroupOid);
            Object.keys(itemGroupValues).forEach(field => {
                if (values.hasOwnProperty(field)) {
                    itemGroupValues[field].forEach(value => {
                        if (!values[field].includes(value)) {
                            values[field].push(value);
                        }
                    });
                } else {
                    values[field] = itemGroupValues[field];
                }
            });
        });
        return values;
    }

    getData = (itemGroupOid) => {
        const mdv = this.props.mdv;
        const dataset = mdv.itemGroups[itemGroupOid];
        // Get variable level metadata
        let variables = getTableDataAsText({
            source: dataset,
            datasetName: dataset.name,
            datasetOid: dataset.oid,
            itemDefs: mdv.itemDefs,
            codeLists: mdv.codeLists,
            mdv: mdv,
            defineVersion: this.props.defineVersion,
            vlmLevel: 0,
        });

        variables
            .filter(item => (item.valueListOid !== undefined))
            .forEach(item => {
                let vlmData = getTableDataAsText({
                    source: mdv.valueLists[item.valueListOid],
                    datasetName: dataset.name,
                    datasetOid: dataset.oid,
                    itemDefs: mdv.itemDefs,
                    codeLists: mdv.codeLists,
                    mdv: mdv,
                    defineVersion: this.props.defineVersion,
                    vlmLevel: 1,
                });
                let startIndex = variables.map(item => item.oid).indexOf(item.oid) + 1;
                variables.splice.apply(variables, [startIndex, 0].concat(vlmData));
            });

        return variables;
    }

    getValues = (type, itemGroupOid, fields) => {
        let values = {};
        if (type === 'variable') {
            let data = this.getData(itemGroupOid);
            let filterFields;
            if (fields !== undefined) {
                filterFields = fields;
            } else if (this.state !== undefined && this.state.filterFields !== undefined) {
                filterFields = this.state.filterFields;
            } else {
                filterFields = filterFieldsByType[this.props.type];
            }
            Object.keys(filterFields)
                .filter(field => (field !== 'dataset'))
                .forEach(field => {
                    let allValues = data.map(row => row[field]);
                    values[field] = [];
                    allValues.forEach(value => {
                        if (value !== undefined && !values[field].includes(value)) {
                            values[field].push(value);
                        }
                    });
                });
        } else if (type === 'dataset') {
            values = getItemGroupDataAsText(this.props.mdv, 'object');
        } else if (type === 'codeList') {
            values = getCodeListDataAsText(this.props.mdv, 'object');
        } else if (type === 'codedValue') {
            let codeListData = [];
            Object.values(this.props.mdv.codeLists)
                .filter(codeList => ['decoded', 'enumerated'].includes(codeList.codeListType))
                .forEach(codeList => {
                    let item = {
                        oid: codeList.oid,
                        codeList: codeList.name,
                        codeListType: codeList.codeListType,
                    };
                    let codedValueData = getCodedValuesAsText({ codeList, defineVersion: this.props.mdv.defineVersion });
                    codedValueData = codedValueData.map(row => {
                        return { ...row, ...item };
                    });
                    codeListData = codeListData.concat(codedValueData);
                });
            let headers = [
                'codeList',
                'codeListType',
                'value',
                'decode',
                'rank',
                'ccode',
            ];
            values = headers.reduce((acc, item) => { acc[item] = []; return acc; }, {});
            codeListData.forEach(item => {
                Object.keys(item).filter(attr => attr !== 'oid').forEach(attr => {
                    if (!values[attr].includes(item[attr]) && item[attr] !== undefined) {
                        values[attr].push(item[attr]);
                    }
                });
            });
        } else if (type === 'resultDisplay') {
            let resultDisplayOrder = this.props.mdv.analysisResultDisplays.resultDisplayOrder;
            values.resultDisplay = resultDisplayOrder.map(resultDisplayOid => {
                let resultDisplay = this.props.mdv.analysisResultDisplays.resultDisplays[resultDisplayOid];
                return resultDisplay.name;
            });
            let description = resultDisplayOrder.map(resultDisplayOid => {
                let resultDisplay = this.props.mdv.analysisResultDisplays.resultDisplays[resultDisplayOid];
                return getDescription(resultDisplay);
            }).sort();
            // Remove duplicates and undefined
            values.description = description.filter((item, index) => (description.indexOf(item) === index)).filter(item => (item !== undefined));
        } else if (type === 'analysisResult') {
            values = getAnalysisResultDataAsText(this.props.mdv, 'object');
        }
        return values;
    }

    enable = () => {
        this.props.updateFilter({
            source: this.props.source,
            isEnabled: true,
            conditions: this.state.conditions,
            connectors: this.state.connectors,
            applyToVlm: this.state.applyToVlm,
            type: this.props.type,
        });
        this.props.onClose();
    }

    disable = () => {
        this.props.updateFilter({
            source: this.props.source,
            isEnabled: false,
            conditions: this.state.conditions,
            connectors: this.state.connectors,
            applyToVlm: this.state.applyToVlm,
            type: this.props.type,
        });
        this.props.onClose();
    }

    save = () => {
        this.props.onUpdate({
            isEnabled: true,
            conditions: this.state.conditions,
            connectors: this.state.connectors,
            applyToVlm: this.state.applyToVlm,
            type: this.props.type,
        });
        this.props.onClose();
    }

    cancel = () => {
        this.props.onClose();
    }

    getRangeChecks = (type) => {
        const filterFields = this.state.filterFields;
        const { classes } = this.props;

        let result = [];
        this.state.conditions.forEach((condition, index) => {
            let options;
            if ((this.props.source === 'studies' && filterFields[condition.field].type === 'flag') || condition.field === 'anyFlag') {
                options = ['Yes', 'No'];
            } else {
                options = this.state.values[condition.field];
            }
            const multipleValuesSelect = (['IN', 'NOTIN'].indexOf(condition.comparator) >= 0);
            const valueSelect = (this.props.source !== 'studies' || filterFields[condition.field].type === 'flag') &&
                ['IN', 'NOTIN', 'EQ', 'NE'].indexOf(condition.comparator) >= 0 &&
                options.length > 0 &&
                !['anyString', 'anyNumber'].includes(condition.field)
            ;
            const value = multipleValuesSelect && valueSelect ? condition.selectedValues : condition.selectedValues[0] || '';
            // In case itemGroupOid is provided, exclude dataset from the list of fields
            // Allow dataset only for the first field for variable filter
            const fields = {};
            Object.keys(filterFields)
                .filter(field => ((!this.props.itemGroupOid && index === 0) || field !== 'dataset' || type !== 'variable'))
                .forEach(field => { fields[field] = filterFields[field].label; })
            ;

            let applicableComparators = comparators[filterFields[condition.field].type].slice();
            // Remove IN/NOTIN for Any [Type] fields and when called from studies because there is no allowed value list for them
            if (['anyString', 'anyNumber', 'anyFlag'].includes(condition.field) || this.props.source === 'studies') {
                applicableComparators.splice(applicableComparators.indexOf('IN'), 1);
                applicableComparators.splice(applicableComparators.indexOf('NOTIN'), 1);
            }

            result.push(
                <Grid container spacing={1} key={index} sx={{
                    alignItems: 'flex-end'
                }}>
                    {index !== 0 &&
                            [
                                <Grid key='connector' className={classes.connector} size={12}>
                                    <Button
                                        size='small'
                                        variant='contained'
                                        disabled={
                                            index === 1 &&
                                            this.props.itemGroupOid === undefined &&
                                            type === 'variable' &&
                                            this.props.source !== 'studies'
                                        }
                                        onClick={this.handleChange('switchConnector', index)}
                                        className={classes.button}>
                                        {this.state.connectors[index - 1]}
                                    </Button>
                                </Grid>,
                                <Grid key='deleteButton'>
                                    <IconButton
                                        color='secondary'
                                        onClick={this.handleChange('deleteRangeCheck', index)}
                                        className={classes.button}>
                                        <RemoveIcon />
                                    </IconButton>
                                </Grid>
                            ]
                    }
                    <Grid
                        className={index === 0 ? classes.firstRangeCheck : classes.followingRangeCheck}>
                        <TextField
                            label='Field'
                            fullWidth
                            autoFocus
                            select={true}
                            disabled={condition.field === 'dataset' && type === 'variable'}
                            value={condition.field}
                            onChange={this.handleChange('field', index)}
                            className={classes.textField}
                        >
                            {getSelectionList(fields)}
                        </TextField>
                    </Grid>
                    <Grid>
                        <TextField
                            label='Comparator'
                            fullWidth
                            select={true}
                            value={condition.comparator}
                            onChange={this.handleChange('comparator', index)}
                            className={classes.textFieldComparator}
                        >
                            {getSelectionList(applicableComparators)}
                        </TextField>
                    </Grid>
                    { valueSelect ? (
                        <Grid className={classes.valuesGridItem}>
                            <Grid
                                container
                                wrap='nowrap'
                                sx={{
                                    justifyContent: 'flex-start',
                                    alignItems: 'flex-end'
                                }}>
                                { multipleValuesSelect && (
                                    <Grid>
                                        <IconButton
                                            color="default"
                                            onClick={this.handleChange('selectAllValues', index)}>
                                            <DoneAll />
                                        </IconButton>
                                    </Grid>
                                )}
                                <Grid>
                                    <Autocomplete
                                        clearOnEscape={false}
                                        multiple={multipleValuesSelect}
                                        onChange={this.handleChange('selectedValues', index)}
                                        value={value}
                                        key={condition.comparator}
                                        disableCloseOnSelect
                                        filterSelectedOptions
                                        options={options}
                                        renderInput={params => (
                                            <TextField
                                                {...params}
                                                label='Values'
                                                fullWidth
                                                className={classes.autocompleteField}
                                            />
                                        )}
                                    />
                                </Grid>
                            </Grid>
                        </Grid>
                    ) : (
                        <Grid>
                            <TextField
                                label='Value'
                                fullWidth
                                multiline
                                error={!condition.regexIsValid}
                                value={value}
                                onChange={this.handleChange('selectedValues', index)}
                                className={classes.textFieldValues}
                            />
                        </Grid>
                    )}
                </Grid>
            );
        });
        result.push(
            <Grid container spacing={1} key='buttonLine' className={classes.connector} sx={{
                alignItems: 'flex-end'
            }}>
                <Grid className={classes.buttonLine} size={12}>
                    <Button
                        color='primary'
                        size='small'
                        variant='contained'
                        onClick={this.handleChange('addRangeCheck', 0, 'AND')}
                        className={classes.button}
                    >
                       AND
                    </Button>
                    <Button
                        color='primary'
                        size='small'
                        variant='contained'
                        disabled={
                            this.props.itemGroupOid === undefined &&
                            this.state.conditions.length === 1 &&
                            type === 'variable' &&
                            this.props.source !== 'studies'
                        }
                        onClick={this.handleChange('addRangeCheck', 0, 'OR')}
                        className={classes.button}
                    >
                       OR
                    </Button>
                </Grid>
            </Grid>
        );
        return result;
    }

    render () {
        const { classes, type } = this.props;
        // Check if any of the conditions has an invalid regex
        const hasInvalidRegex = this.state.conditions.some(condition => (!condition.regexIsValid));

        return (
            <Dialog
                open
                fullWidth
                maxWidth={false}
                slotProps={{
                    paper: { className: classes.dialog }
                }}>
                <HeaderDialogTitle>
                    Filter
                    <InternalHelp helpId='VARIABLE_FILTER'/>
                </HeaderDialogTitle>
                <DialogContent>
                    <Grid container className={classes.rows} sx={{
                        alignItems: 'flex-end'
                    }}>
                        {this.getRangeChecks(type)}
                        { type === 'variable' && !this.props.disableVlm && (
                            <Grid size={12}>
                                <FormControl component="fieldset">
                                    <FormGroup>
                                        <FormControlLabel
                                            control={
                                                <Switch
                                                    checked={this.state.applyToVlm}
                                                    onChange={() => { this.setState({ applyToVlm: !this.state.applyToVlm }); }}
                                                    color='primary'
                                                />
                                            }
                                            label='Apply Filter to VLM'
                                        />
                                    </FormGroup>
                                </FormControl>
                            </Grid>
                        )}
                        <Grid className={classes.controlButtons} size={12}>
                            <Grid container spacing={2} sx={{
                                justifyContent: 'flex-start'
                            }}>
                                { this.props.onUpdate === undefined ? (
                                    <React.Fragment>
                                        <Grid>
                                            <Button
                                                color='primary'
                                                size='small'
                                                onClick={this.enable}
                                                variant='contained'
                                                disabled={hasInvalidRegex}
                                                className={classes.button}
                                            >
                                                Enable
                                            </Button>
                                        </Grid>
                                        <Grid>
                                            <Button
                                                size='small'
                                                onClick={this.disable}
                                                variant='contained'
                                                className={classes.button}>
                                                Disable
                                            </Button>
                                        </Grid>
                                    </React.Fragment>
                                ) : (
                                    <Grid>
                                        <Button
                                            color='primary'
                                            size='small'
                                            onClick={this.save}
                                            variant='contained'
                                            disabled={hasInvalidRegex}
                                            className={classes.button}
                                        >
                                            Save
                                        </Button>
                                    </Grid>
                                )}
                                <Grid>
                                    <Button
                                        color='secondary'
                                        size='small'
                                        onClick={this.cancel}
                                        variant='contained'
                                        className={classes.button}
                                    >
                                        Cancel
                                    </Button>
                                </Grid>
                            </Grid>
                        </Grid>
                    </Grid>
                </DialogContent>
            </Dialog>
        );
    }
}

ConnectedItemFilter.propTypes = {
    classes: PropTypes.object.isRequired,
    onClose: PropTypes.func.isRequired,
    mdv: PropTypes.object,
    itemGroupOid: PropTypes.string,
    defineVersion: PropTypes.string,
    type: PropTypes.string.isRequired,
    filter: PropTypes.object.isRequired,
    updateFilter: PropTypes.func.isRequired,
    source: PropTypes.string,
    disableVlm: PropTypes.bool,
    onUpdate: PropTypes.func,
};

const ItemFilter = connect(mapStateToProps, mapDispatchToProps)(ConnectedItemFilter);
export default withStyles(ItemFilter, styles);
