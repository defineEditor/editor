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

import { useState } from 'react';
import { makeStyles } from 'tss-react/mui';
import { shell, appInfo } from 'platform';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import UpdateIcon from '@mui/icons-material/Update';
import Grid from '@mui/material/Grid';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Typography from '@mui/material/Typography';
import CheekyText from 'components/utils/cheekyText.js';
import LicenseDialog from 'components/utils/licenseDialog.js';
import { slogans } from 'constants/cheekyTexts.js';
import NavigationBar from 'core/navigationBar.js';

const useAboutStyles = makeStyles()(theme => ({
    root: {
        maxWidth: '95%',
    },
    firstElement: {
        marginTop: '10%',
    },
    heroUnit: {
        backgroundColor: theme.vars.palette.background.default,
    },
    heroContent: {
        margin: '0 auto',
        padding: `${theme.spacing(8)} 0 ${theme.spacing(6)}`,
    },
    layout: {
        width: 'auto',
        marginLeft: theme.spacing(3),
        marginRight: theme.spacing(3),
        [theme.breakpoints.up(1100 + parseInt(theme.spacing(6), 10))]: {
            width: 1100,
            marginLeft: 'auto',
            marginRight: 'auto',
        },
    },
    features: {
        padding: `${theme.spacing(8)} 0`,
    },
    highlights: {
        backgroundColor: theme.vars.palette.background.default,
    },
    card: {
        display: 'flex',
        verticalAlign: 'top',
    },
    cardContent: {
        flex: '1 1 auto',
    },
}));

const openLink = (event) => {
    event.preventDefault();
    shell.openExternal(event.target.href);
};

const openDownloads = () => {
    shell.openExternal('https://github.com/defineEditor/editor/releases');
};

const About = () => {
    const { classes, cx } = useAboutStyles();
    const [license, setLicense] = useState(null);
    // Get release notes link
    const appVersion = appInfo.version;
    const releaseNotesLink = 'https://github.com/tomhub/editor_revival/releases';

    return (
        <div className={classes.root}>
            <NavigationBar />
            <div className={cx(classes.firstElement, classes.heroUnit)}>
                <div className={classes.heroContent}>
                    <Typography variant='h5' align='center' color='primary' gutterBottom>
                        Visual Define-XML Editor
                    </Typography>
                    <Typography variant='body1' align='center' color='primary' gutterBottom>
                        Application Version: { appVersion }
                        <Tooltip title='Open Downloads Page' placement='bottom' enterDelay={500}>
                            <IconButton onClick={openDownloads}>
                                <UpdateIcon/>
                            </IconButton>
                        </Tooltip>
                    </Typography>
                    <Typography variant='body1' align='center' color='textPrimary' gutterBottom>
                        See&nbsp;
                        <a onClick={openLink} href={releaseNotesLink}>
                            release notes
                        </a> for the list of changes.
                    </Typography>
                    <Typography variant='h5' align='center' color='secondary' gutterBottom>
                        <CheekyText texts={slogans}/>
                    </Typography>
                    <Typography variant='h6' align='center' color='textPrimary' sx={{
                        marginBottom: "16px"
                    }}>
                        An open-source application, which allows to review and edit XML files created using the CDISC Define-XML standard.
                    </Typography>
                </div>
            </div>
            {/* End hero unit */}
            <div className={cx(classes.layout, classes.features)}>
                <Grid container spacing={5}>
                    <Grid
                        size={{
                            xs: 12,
                            md: 4
                        }}>
                        <Card className={classes.card}>
                            <div className={classes.cardContent}>
                                <CardContent>
                                    <Typography variant='h6' color='primary'>Contacts</Typography>
                                    <Typography variant='body1' sx={{
                                        marginBottom: "16px"
                                    }}>
                                        <a onClick={openLink} href='https://t.me/defineeditor'>
                                            Telegram
                                        </a>
                                        <br/>
                                        <a onClick={openLink} href='https://chat.whatsapp.com/HpBqZZboqCJ2fp7gOpxRZR'>
                                            WhatsApp
                                        </a>
                                        <br/>
                                        <a onClick={openLink} href='https://defineeditor.com'>
                                            Website
                                        </a>
                                        <br/>
                                        <a onClick={openLink} href='https://x.com/defineeditor'>
                                            Twitter
                                        </a>
                                        <br/>
                                        <a onClick={openLink} href='mailto:info@defineeditor.com'>
                                            E-mail
                                        </a>
                                    </Typography>
                                </CardContent>
                            </div>
                        </Card>
                    </Grid>
                    <Grid
                        size={{
                            xs: 12,
                            md: 4
                        }}>
                        <Card className={classes.card}>
                            <div className={classes.cardContent}>
                                <CardContent>
                                    <Typography variant='h6' color='primary'>Development team</Typography>
                                    <Typography variant='body1' sx={{
                                        marginBottom: "16px"
                                    }}>
                                        <a onClick={openLink} href='https://www.linkedin.com/in/dmitry-kolosov-91751413/'>
                                            Dmitry Kolosov
                                        </a>
                                        <br/>
                                        <a onClick={openLink} href='https://www.linkedin.com/in/sergey-krivtsov-677419b4/'>
                                            Sergei Krivtcov
                                        </a>
                                    </Typography>
                                </CardContent>
                            </div>
                        </Card>
                    </Grid>
                    <Grid
                        size={{
                            xs: 12,
                            md: 4
                        }}>
                        <Card className={classes.card}>
                            <div className={classes.cardContent}>
                                <CardContent>
                                    <Typography variant='h6' color='primary'>Source code and development</Typography>
                                    <Typography variant='body1' sx={{
                                        marginBottom: "16px"
                                    }}>
                                        <a onClick={openLink} href='https://github.com/tomhub/editor_revival'>
                                            GitHub (this version)
                                        </a>
                                        <br/>
                                        <a onClick={openLink} href='https://github.com/defineEditor'>
                                            GitHub (original project)
                                        </a>
                                        <br/>
                                        <a onClick={openLink} href='https://trello.com/b/h3bjgZNk'>
                                            Trello (development)
                                        </a>
                                        <br/>
                                        <a onClick={openLink} href='https://trello.com/b/pD5uFwWA'>
                                            Trello (releases)
                                        </a>
                                    </Typography>
                                </CardContent>
                            </div>
                        </Card>
                    </Grid>
                    <Grid size={12}>
                        <Card className={classes.card}>
                            <div className={classes.cardContent}>
                                <CardContent>
                                    <Typography variant='h6' color='primary'>Licence</Typography>
                                    <Typography variant='body1' sx={{ marginBottom: '16px' }}>
                                        Copyright © 2018–2024 Dmitry Kolosov, Sergei Krivtcov and contributors.
                                        <br/>
                                        This is a modified version of the original editor. Changes copyright © 2025–2026
                                        the contributors of editor_revival.
                                    </Typography>
                                    <Typography variant='body1' sx={{ marginBottom: '16px' }}>
                                        This program is free software: you can redistribute it and change it under the terms
                                        of version 3 of the GNU Affero General Public License. It comes without any warranty.
                                    </Typography>
                                    <Button onClick={() => setLicense('editor')}>Licence of the editor</Button>
                                    <Button onClick={() => setLicense('others')}>Software of others</Button>
                                </CardContent>
                            </div>
                        </Card>
                    </Grid>
                </Grid>
            </div>
            {license && <LicenseDialog name={license} onClose={() => setLicense(null)}/>}
        </div>
    );
};

export default About;
