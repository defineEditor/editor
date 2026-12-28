import React, { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { useDispatch, useSelector } from 'react-redux';
import { makeStyles } from 'tss-react/mui';
import Dialog from '@mui/material/Dialog';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogActions from '@mui/material/DialogActions';
import HeaderDialogTitle from 'components/utils/headerDialogTitle.js';
import Button from '@mui/material/Button';
import LinearProgress from '@mui/material/LinearProgress';
import { ipcRenderer } from 'platform';
import saveState from 'utils/saveState.js';
import { hasUserStudies } from 'utils/offerOldData.js';
import { closeModal, updateMainUi } from 'actions/index.js';

const useStyles = makeStyles()(theme => ({
    dialog: {
        paddingBottom: theme.spacing(1),
        borderRadius: '10px',
    },
}));

const count = (number, noun) => `${number} ${noun}${number === 1 ? '' : 's'}`;
const formatSize = size => (size < 1e6 ? `${Math.ceil(size / 1e3)} kB` : `${(size / 1e6).toFixed(1)} MB`);

const ModalOldData = ({ type, summary, atStart }) => {
    const dispatch = useDispatch();
    const { classes } = useStyles();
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
            open
            onKeyDown={onKeyDown}
            tabIndex='0'
            slotProps={{
                paper: { className: classes.dialog }
            }}>
            <HeaderDialogTitle>
                Copy data from the previous version
            </HeaderDialogTitle>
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
                <Button onClick={onCopy} color={replaces ? 'secondary' : 'primary'} disabled={busy}>
                    {replaces ? 'Replace and copy' : 'Copy'}
                </Button>
                <Button onClick={onClose} color='default' disabled={busy}>
                    {atStart ? 'Not now' : 'Cancel'}
                </Button>
                {atStart && (
                    <Button onClick={onNever} color='default' disabled={busy}>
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
