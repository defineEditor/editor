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

import { Suspense } from 'react';
import { useSelector } from 'react-redux';
import ModalQuitApplication from 'components/modal/modalQuitApplication.js';
import ModalBugReport from 'components/modal/modalBugReport.js';
import ModalGeneral from 'components/modal/modalGeneral.js';
import ModalConfirmChange from 'components/modal/modalConfirmChange.js';
import lazyModals from 'components/modal/lazyModals.js';

const MODAL_COMPONENTS = {
    ...lazyModals,
    'BUG_REPORT': ModalBugReport,
    'QUIT': ModalQuitApplication,
    'GENERAL': ModalGeneral,
    'CONFIRM_CHANGE': ModalConfirmChange,
};

const ModalRoot = () => {
    let modal = useSelector(state => state.present.ui.modal);
    if (modal.type.length === 0) {
        return null;
    }

    let result = [];
    modal.type.forEach(modalType => {
        const Modal = MODAL_COMPONENTS[modalType];
        result.push(
            <Suspense key={modalType} fallback={null}>
                <Modal type={modalType} { ...modal.props[modalType] } />
            </Suspense>
        );
    });
    return result;
};

export default ModalRoot;
