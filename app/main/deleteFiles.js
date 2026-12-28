// @ts-check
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

import { appInfo, fs, path } from 'platform';

// Only used to remove Controlled Terminology packages: nothing outside of their folder is deleted
const deleteFiles = async (filesToDelete) => {
    const folder = path.join(appInfo.dataDir, 'controlledTerminology');
    const failed = [];
    await Promise.all(filesToDelete.map(async (file) => {
        try {
            if (path.dirname(path.resolve(file)) !== folder) {
                throw new Error('Not a stored file');
            }
            await fs.unlink(file);
        } catch (error) {
            failed.push(file);
        }
    }));
    if (failed.length > 0) {
        throw new Error('Could not remove file ' + failed.join(', ') + '.');
    }
};

export default deleteFiles;
