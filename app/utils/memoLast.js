/***********************************************************************************
* This file is part of Visual Define-XML Editor. A program which allows to review  *
* and edit XML files created using the CDISC Define-XML standard.                  *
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

// Remembers the result of the last computation, for as long as the values it depends on are the same
const memoLast = () => {
    let last;
    return (dependencies, compute) => {
        if (last === undefined || dependencies.length !== last.dependencies.length ||
            dependencies.some((value, index) => !Object.is(value, last.dependencies[index]))
        ) {
            last = { dependencies, result: compute() };
        }
        return last.result;
    };
};

export default memoLast;
