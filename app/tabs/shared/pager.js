/***********************************************************************************
* This file is part of Visual Define-XML Editor. A program which allows to review  *
* and edit XML files created using the CDISC Define-XML standard.                  *
* Copyright (C) 2018, 2019 Dmitry Kolosov                                          *
* Copyright (C) 2026 Visual Define-XML Editor contributors                         *
*                                                                                  *
* Visual Define-XML Editor is free software: you can redistribute it and/or modify *
* it under the terms of version 3 of the GNU Affero General Public License         *
*                                                                                  *
* Visual Define-XML Editor is distributed in the hope that it will be useful,      *
* but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY   *
* or FITNESS FOR A PARTICULAR PURPOSE. See the GNU Affero General Public License   *
* version 3 (http://www.gnu.org/licenses/agpl-3.0.txt) for more details.           *
***********************************************************************************/

import TablePagination from '@mui/material/TablePagination';

/** shownRows: the number of rows on this page */
const TablePager = ({ count, page, rowsPerPage, shownRows, onPageChange, onRowsPerPageChange }) => (
    <TablePagination
        component="div"
        count={count}
        page={page}
        rowsPerPage={rowsPerPage === 'All' ? shownRows : rowsPerPage}
        slotProps={{
            actions: {
                previousButton: {
                    'aria-label': 'Previous Page',
                },
                nextButton: {
                    'aria-label': 'Next Page',
                },
            }
        }}
        onPageChange={(event, newPage) => { onPageChange(newPage); }}
        onRowsPerPageChange={event => { onRowsPerPageChange(event.target.value); }}
        rowsPerPageOptions={rowsPerPage === 'All' ? [25, 50, 100, 250, 'All', shownRows] : [25, 50, 100, 250, 'All']}
    />
);

export default TablePager;
