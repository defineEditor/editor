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

import { useState } from 'react';
import { useSelector } from 'react-redux';

export const cheekyAppearance = 'trialAndError';

/** Whether the "Trial & Error" appearance is chosen */
export const useCheeky = () => useSelector(state => state.present.settings.general.appearance === cheekyAppearance);

/** One of the texts, the same as long as the component is shown; undefined in the other appearances
 * @param {string[]} texts */
export const useCheekyText = texts => {
    const cheeky = useCheeky();
    const [text] = useState(() => texts[Math.floor(Math.random() * texts.length)]);
    return cheeky ? text : undefined;
};
