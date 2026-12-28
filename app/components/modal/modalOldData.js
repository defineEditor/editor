import React, { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { useDispatch, useSelector } from 'react-redux';
import { makeStyles } from '@material-ui/core/styles';
import Dialog from '@material-ui/core/Dialog';
import DialogContent from '@material-ui/core/DialogContent';
import DialogContentText from '@material-ui/core/DialogContentText';
import DialogActions from '@material-ui/core/DialogActions';
import DialogTitle from '@material-ui/core/DialogTitle';
import Button from '@material-ui/core/Button';
import LinearProgress from '@material-ui/core/LinearProgress';
import { ipcRenderer } from 'platform';
import saveState from 'utils/saveState.js';
import { hasUserStudies } from 'utils/offerOldData.js';
import { closeModal, updateMainUi } from 'actions/index.js';

const useStyles = makeStyles(theme => ({
    dialog: {
        paddingBottom: theme.spacing(1),
        borderRadius: '10px',
    },
    title: {
        marginBottom: theme.spacing(2),
        backgroundColor: theme.palette.primary.main,
        color: '#FFFFFF',
        fontWeight: 'bold',
        fontFamily: '"Roboto", "Helvetica", "Arial", sans-serif',
        fontSize: '1.25rem',
        lineHeight: '1.6',
        letterSpacing: '0.0075em',
    },
}));

const count = (number, noun) => `${number} ${noun}${number === 1 ? '' : 's'}`;
const formatSize = size => (size < 1e6 ? `${Math.ceil(size / 1e3)} kB` : `${(size / 1e6).toFixed(1)} MB`);

const ModalOldData = ({ type, summary, atStart }) => {
    const dispatch = useDispatch();
    const classes = useStyles();
    const [busy, setBusy] = useState(false);
    const state = useSelector(state => state.present);
    const replacesStudies = hasUserStudies(state);
    const replacesCt = summary.terminology > 0 && state.controlledTerminology.allIds.length > 0;
    const replaces = replacesStudies || replacesCt;

    useEffect(() => {
        const failed = () => {
            setBusy(false);
        };
        ipcRenderer.on('importOldDataFailed', failed);
        return () => {
            ipcRenderer.removeListener('importOldDataFailed', failed);
        };
    }, []);

    const onClose = () => {
        dispatch(closeModal({ type }));
    };

    const onCopy = () => {
        setBusy(true);
        ipcRenderer.send('importOldData');
    };

    const onNever = () => {
        dispatch(updateMainUi({ oldDataAnswered: true }));
        saveState('noWrite');
        onClose();
    };

    const onBackup = () => {
        saveState('noWrite');
        ipcRenderer.send('makeBackup', { ...state.settings.backup, backupControlledTerminology: true });
    };

    const onKeyDown = event => {
        if (event.key === 'Escape' && !busy) {
            onClose();
        }
    };

    return (
        <Dialog
            disableBackdropClick
            disableEscapeKeyDown
            open
            PaperProps={{ className: classes.dialog }}
            onKeyDown={onKeyDown}
            tabIndex='0'
        >
            <DialogTitle className={classes.title} disableTypography>
                Copy data from the previous version
            </DialogTitle>
            <DialogContent>
                <DialogContentText>
                    Found {count(summary.defines, 'Define-XML document')} and{' '}
                    {count(summary.terminology, 'terminology package')} ({formatSize(summary.size)}, last changed{' '}
                    {new Date(summary.modified).toLocaleDateString()}).
                </DialogContentText>
                <DialogContentText>
                    Your old data stays where it is. The settings are copied too, except the CDISC Library credentials.
                    The application will be restarted.
                </DialogContentText>
                {replaces && (
                    <DialogContentText color='error'>
                        The {replacesStudies ? 'studies' : 'terminology packages'} and settings you have now will be
                        REPLACED.
                    </DialogContentText>
                )}
                {busy && <LinearProgress />}
            </DialogContent>
            <DialogActions>
                {replaces && (
                    <Button onClick={onBackup} color='primary' disabled={busy}>
                        Make a backup first
                    </Button>
                )}
                <Button onClick={onCopy} color='primary' disabled={busy}>
                    {replaces ? 'Replace and copy' : 'Copy'}
                </Button>
                <Button onClick={onClose} color='primary' disabled={busy}>
                    {atStart ? 'Not now' : 'Cancel'}
                </Button>
                {atStart && (
                    <Button onClick={onNever} color='primary' disabled={busy}>
                        Don&apos;t ask again
                    </Button>
                )}
            </DialogActions>
        </Dialog>
    );
};

ModalOldData.propTypes = {
    type: PropTypes.string.isRequired,
    summary: PropTypes.shape({
        defines: PropTypes.number.isRequired,
        terminology: PropTypes.number.isRequired,
        size: PropTypes.number.isRequired,
        modified: PropTypes.number.isRequired,
    }).isRequired,
    atStart: PropTypes.bool,
};

export default ModalOldData;
