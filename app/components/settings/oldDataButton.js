import React, { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import Button from '@material-ui/core/Button';
import { findOldData, report } from 'platform';
import { openModal } from 'actions/index.js';

const OldDataButton = () => {
    const dispatch = useDispatch();
    const [summary, setSummary] = useState(null);

    useEffect(() => {
        let mounted = true;
        findOldData().then(
            result => mounted && setSummary(result),
            error => report(error.message, error)
        );
        return () => {
            mounted = false;
        };
    }, []);

    return (
        <Button
            variant='contained'
            disabled={summary === null}
            onClick={() => {
                dispatch(openModal({ type: 'OLD_DATA', props: { summary } }));
            }}
        >
            Copy data from the previous version
        </Button>
    );
};

export default OldDataButton;
