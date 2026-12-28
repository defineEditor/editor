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
import React from 'react';
import classNames from 'utils/classNames.js';
import { withStyles } from 'tss-react/mui';
import Card from '@mui/material/Card';
import CardActions from '@mui/material/CardActions';
import CardContent from '@mui/material/CardContent';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import getOid from 'utils/getOid.js';
import RichTextEditor from 'components/utils/richTextEditor.js';
import { cleanHtml, hasText } from 'utils/richText.js';

const styles = theme => ({
    editorEdit: {
        backgroundColor: theme.vars.palette.app.headerBg,
        marginTop: theme.spacing(2),
        padding: theme.spacing(1),
        borderRadius: '20px',
        border: `1px solid ${theme.vars.palette.app.controlBorder}`,
    },
    editorView: {
        marginTop: theme.spacing(2),
    },
    resolved: {
        backgroundColor: theme.vars.palette.app.headerBg,
        opacity: '0.6',
    },
    time: {
        fontSize: '10pt',
        whiteSpace: 'pre-wrap',
        marginBottom: theme.spacing(2),
    },
    reply: {
        marginLeft: theme.spacing(6),
    },
    root: {
        marginTop: theme.spacing(1),
        marginBottom: theme.spacing(1),
        outline: 'none',
    }
});

class ReviewCommentRaw extends React.Component {
    constructor (props) {
        super(props);

        let text = '';
        let editMode;
        let showReplies = true;

        if (props.initialComment) {
            editMode = true;
        } else {
            let comment = props.reviewComments[props.oid];
            text = cleanHtml(comment.text);
            if (comment.resolvedBy) {
                showReplies = false;
            }
            // Focus on the initially created reply comment
            editMode = comment.modifiedAt === 'Initial Reply';
        }

        this.state = {
            editMode,
            confirmDelete: false,
            confirmResolve: false,
            text,
            showReplies,
        };
    }

    onKeyDown = (event) => {
        if (event.key === 'Escape' || event.keyCode === 27) {
            if (this.state.editMode && !(!hasText(this.state.text) && this.props.initialComment)) {
                event.stopPropagation();
                this.cancelEdit();
            }
        } else if (event.ctrlKey && (event.keyCode === 83)) {
            if (this.state.editMode && !this.props.initialComment) {
                event.stopPropagation();
                this.handleEditSave();
            } else if (this.state.editMode && !(!hasText(this.state.text) && this.props.initialComment)) {
                event.stopPropagation();
                this.handleAddComment();
            }
        }
    }

    cancelEdit = (event) => {
        const { text } = this.props.reviewComments[this.props.oid];
        this.setState({ text: cleanHtml(text), editMode: false });
    }

    handleAddComment = () => {
        const oid = getOid('ReviewComment', Object.keys(this.props.reviewComments));
        const { text } = this.state;
        this.setState({ text: '' },
            () => this.props.onAdd({
                oid,
                sources: this.props.sources,
                attrs: { text, author: this.props.author, sources: this.props.sources }
            })
        );
    }

    handleReply = () => {
        const oid = getOid('ReviewComment', Object.keys(this.props.reviewComments));
        this.props.onReply({
            oid,
            sourceOid: this.props.oid,
            attrs: {
                text: '',
                modifiedAt: 'Initial Reply',
                author: this.props.author,
                sources: { reviewComments: [this.props.oid] } }
        });
    }

    handleEditSave = () => {
        if (this.state.editMode) {
            this.setState({ editMode: !this.state.editMode });
            let { modifiedAt, createdAt, text } = this.props.reviewComments[this.props.oid];
            // Saving without a change keeps the author and the date of the comment
            if (modifiedAt !== 'Initial Reply' && this.state.text === text) {
                return;
            }
            if (modifiedAt === 'Initial Reply') {
                createdAt = new Date().toJSON();
                modifiedAt = createdAt;
            } else {
                modifiedAt = new Date().toJSON();
            }
            this.props.onUpdate({
                oid: this.props.oid,
                sources: this.props.sources,
                attrs: {
                    text: this.state.text,
                    author: this.props.author,
                    modifiedAt,
                    createdAt,
                }
            });
        } else {
            this.setState({ editMode: !this.state.editMode });
        }
    }

    handleDelete = () => {
        this.props.onDelete({
            oid: this.props.oid,
            sources: this.props.sources,
        });
    }

    toggleResolve = () => {
        this.props.onResolve({
            oid: this.props.oid,
            author: this.props.author,
        });
        this.setState({ showReplies: false });
    }

    toggleConfirmDelete = () => {
        this.setState({ confirmDelete: !this.state.confirmDelete });
    }

    toggleShowReplies = () => {
        this.setState({ showReplies: !this.state.showReplies });
    }

    onChange = (text) => {
        this.setState({ text });
    }

    getChildComments = (commentOids, isResolved) => {
        return commentOids
            .map(oid => (
                <ReviewComment
                    oid={oid}
                    key={oid}
                    sources={{ reviewComments: [this.props.oid] }}
                    author={this.props.author}
                    isReply={true}
                    isParentResolved={isResolved}
                    reviewComments={this.props.reviewComments}
                    onReply={this.props.onReply}
                    onUpdate={this.props.onUpdate}
                    onDelete={this.props.onDelete}
                />
            ));
    }

    render () {
        const { classes, oid, initialComment, isParentResolved, reviewComments, noEdit } = this.props;

        let author = this.props.author;
        let reviewCommentOids = [];
        let createdAt = '';
        let modifiedAt = '';
        let resolvedBy = '';
        let resolvedAt = '';
        let isResolved = false;
        if (!initialComment) {
            let reviewComment = reviewComments[oid];
            author = reviewComment.author;
            reviewCommentOids = reviewComment.reviewCommentOids;
            createdAt = reviewComment.createdAt;
            modifiedAt = reviewComment.modifiedAt;
            resolvedBy = reviewComment.resolvedBy;
            resolvedAt = reviewComment.resolvedAt;
            if (resolvedBy) {
                isResolved = true;
            }
            if (modifiedAt === 'Initial Reply') {
                modifiedAt = '';
                createdAt = '';
            }
        }

        let initCommHasText = false;
        if (initialComment) {
            initCommHasText = hasText(this.state.text);
        }
        // Class for editor
        // Additional class is added to identify if there are opened editors, when the comments window is closed
        let editorClass;
        if (this.state.editMode) {
            if (initCommHasText || !initialComment) {
                editorClass = classNames(classes.editorEdit, 'generalCommentEditorClass');
            } else {
                editorClass = classes.editorEdit;
            }
        } else {
            editorClass = classes.editorView;
        }

        return (
            <div
                className={classes.root}
                onKeyDown={this.onKeyDown}
                tabIndex='0'
            >
                <Card className={(isResolved || isParentResolved) && classes.resolved}>
                    <CardContent>
                        <Typography variant='subtitle2' color='primary' sx={{
                            display: 'inline'
                        }}>
                            {author}
                        </Typography>
                        { createdAt === modifiedAt ? (
                            <Typography variant='subtitle2' color='textSecondary' className={classes.time} sx={{
                                display: 'inline'
                            }}>
                                {'   ' + createdAt.replace(/(.*?)T(\d{2}:\d{2}).*/, '$1 $2')}
                            </Typography>
                        ) : (
                            <Typography variant='subtitle2' color='textSecondary' className={classes.time} sx={{
                                display: 'inline'
                            }}>
                                {'   ' + modifiedAt.replace(/(.*?)T(\d{2}:\d{2}).*/, '$1 $2') + ' (edited)'}
                            </Typography>
                        )}
                        { isResolved && (
                            <Typography variant='subtitle2' color='textSecondary' className={classes.time} sx={{
                                display: 'inline'
                            }}>
                                {`   (Resolved by ${resolvedBy} on ${resolvedAt.replace(/(.*?)T(\d{2}:\d{2}).*/, '$1 $2')})`}
                            </Typography>
                        )}
                        <div className={editorClass}>
                            <RichTextEditor
                                value={this.state.text}
                                onChange={this.onChange}
                                readOnly={!this.state.editMode}
                                autoFocus={true}
                            />
                        </div>
                        { (this.state.confirmDelete || this.state.editMode) && this.props.author !== author && (
                            <Typography variant='caption' color='secondary'>
                                This comment was created by a different user.
                            </Typography>
                        )}
                    </CardContent>
                    { initialComment && !noEdit ? (
                        <CardActions>
                            <Button
                                size='small'
                                color='primary'
                                onClick={this.handleAddComment}
                                disabled={!initCommHasText}
                            >
                                Add
                            </Button>
                        </CardActions>
                    ) : (
                        <CardActions>
                            <Button size='small' color='primary' onClick={this.handleReply} disabled={this.state.editMode || isResolved || isParentResolved || noEdit}>
                                Reply
                            </Button>
                            <Button size='small' color='primary' onClick={this.handleEditSave} disabled={isResolved || isParentResolved || noEdit}>
                                {this.state.editMode ? 'Save' : 'Edit'}
                            </Button>
                            { this.state.editMode && !isResolved && !isParentResolved && (
                                <Button size='small' color='default' onClick={this.cancelEdit}>
                                    Cancel
                                </Button>
                            )}
                            { !this.props.isReply && (
                                <Button size='small' color='primary' onClick={this.toggleResolve} disabled={this.state.editMode || noEdit}>
                                    { isResolved ? 'Unresolve' : 'Resolve' }
                                </Button>
                            )}
                            { this.state.confirmDelete ? (
                                [(
                                    <Button key='yes' size='small' color='secondary' onClick={this.handleDelete}>
                                        Yes
                                    </Button>
                                ), (
                                    <Button key='no' size='small' color='default' onClick={this.toggleConfirmDelete}>
                                        No
                                    </Button>
                                )]
                            ) : (
                                <Button size='small' color='secondary' onClick={this.toggleConfirmDelete} disabled={noEdit}>
                                    Delete
                                </Button>
                            )}
                            <Button size='small' color='primary' onClick={this.toggleShowReplies} disabled={reviewCommentOids.length === 0}>
                                {this.state.showReplies ? 'Hide' : 'Show' } replies
                            </Button>
                        </CardActions>
                    )}
                </Card>
                { reviewCommentOids.length > 0 && this.state.showReplies && (
                    <div className={classes.reply}>
                        {this.getChildComments(reviewCommentOids, isResolved || isParentResolved)}
                    </div>
                )}
            </div>
        );
    }
}

ReviewCommentRaw.propTypes = {
    classes: PropTypes.object.isRequired,
    reviewComments: PropTypes.object.isRequired,
    initialComment: PropTypes.bool,
    isReply: PropTypes.bool,
    isParentResolved: PropTypes.bool,
    sources: PropTypes.object.isRequired,
    oid: PropTypes.string,
    author: PropTypes.string.isRequired,
    noEdit: PropTypes.bool.isRequired,
    onDelete: PropTypes.func,
    onUpdate: PropTypes.func,
    onReply: PropTypes.func,
    onAdd: PropTypes.func,
};

const ReviewComment = withStyles(ReviewCommentRaw, styles);
export default ReviewComment;
