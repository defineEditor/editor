import { describe, expect, it } from 'vitest';
import getEmptyDefineXml from 'utils/getEmptyDefineXml.js';

const create = settings =>
    getEmptyDefineXml({
        standard: 'SDTM-IG',
        defineVersion: '2.0.0',
        study: { id: 'S1', name: 'Study' },
        settings,
        controlledTerminology: { allIds: [], byId: {} },
    });

describe('a new Define-XML', () => {
    it('takes the schema location of its version from the settings', () => {
        const location = 'http://www.cdisc.org/ns/odm/v1.3 define2-0-0.xsd';
        expect(create({ schemaLocation200: location, schemaLocation210: 'other' }).schemaLocation).toBe(location);
    });

    it('has none if the setting is empty', () => {
        expect(create({ schemaLocation200: '' }).schemaLocation).toBeUndefined();
    });
});
