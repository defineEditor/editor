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

import React from 'react';
import { withStyles } from 'tss-react/mui';
import Button from '@mui/material/Button';
import Grid from '@mui/material/Grid';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import CheekyText from 'components/utils/cheekyText.js';
import { failedTexts, loadingTexts } from 'constants/cheekyTexts.js';

const styles = theme => ({
    root: {
        margin: 0,
        position: 'absolute',
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
    },
});

class Loading extends React.Component {
    render () {
        const { classes, onRetry, failed } = this.props;
        return (
            <div className={classes.root}>
                <Grid container spacing={3} sx={{
                    flexDirection: 'column',
                    alignItems: 'center'
                }}>
                    <Grid>
                        <Typography variant="h6" color='textSecondary' sx={{
                            display: 'inline'
                        }}>
                            {failed
                                ? <CheekyText key='failed' texts={failedTexts}>Not loaded</CheekyText>
                                : <CheekyText key='loading' texts={loadingTexts}>Loading</CheekyText>
                            }
                        </Typography>
                    </Grid>
                    { !failed && (
                        <Grid>
                            {[0, 1, 2, 3].map(row => <Skeleton key={row} width={360} height={28}/>)}
                        </Grid>
                    )}
                    <Grid>
                        <Button
                            size='large'
                            variant='contained'
                            className={classes.button}
                            onClick={onRetry}>
                            Retry
                        </Button>
                    </Grid>
                </Grid>
            </div>
        );
    }
}

export default withStyles(Loading, styles);
