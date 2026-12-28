import { expect, test } from 'vitest';
import createDefine from 'core/createDefine.js';
import { loadSyntheticOdm } from './helpers/define.js';

const withoutDate = xml => xml.replace(/CreationDateTime="[^"]*"/, '');

// Save passes the version as an option, Save As and the preview pass the version itself
test('Save and Save As write the same XML', async () => {
    const odm = await loadSyntheticOdm();
    const save = withoutDate(createDefine(odm, { version: '2.0.0' }));
    expect(save).toContain('def:DefineVersion="2.0.0"');
    expect(withoutDate(createDefine(odm, '2.0.0'))).toBe(save);
});
