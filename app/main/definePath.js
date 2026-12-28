// @ts-check
import { appInfo, path } from 'platform';
import isSafeFileName from '../utils/safeFileName.js';

// Location of a define in the internal storage
function definePath (defineId) {
    if (!isSafeFileName(defineId)) {
        throw new Error('Invalid Define ID: ' + defineId);
    }
    return path.join(appInfo.dataDir, 'defines', defineId + '.nogz');
}

export default definePath;
