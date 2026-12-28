import { appInfo, findOldData, report } from 'platform';
import store from 'store/index.js';
import { openModal } from 'actions/index.js';

// Studies and documents other than the bundled sample
export const hasUserStudies = ({ studies, defines }) =>
    studies.allIds.some(id => id !== 'NG.SDY.SAMPLE') || defines.allIds.some(id => id !== 'NG.DEF.SAMPLE.SDTM');

// At start, asks whether the data of the previous version is to be copied
const offerOldData = async () => {
    try {
        const state = store.getState().present;
        if (appInfo.type !== 'main' || state.ui.main.oldDataAnswered || hasUserStudies(state)) {
            return;
        }
        const summary = await findOldData();
        if (summary !== null && !summary.startedWithFile) {
            store.dispatch(openModal({ type: 'OLD_DATA', props: { summary, atStart: true } }));
        }
    } catch (error) {
        report(error.message, error);
    }
};

export default offerOldData;
