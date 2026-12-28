import { describe, expect, it } from 'vitest';
import { setFsBackend } from 'platform/fs.js';
import { listXmlFiles } from '../app/main/scanControlledTerminologyFolder.js';

describe('the Controlled Terminology folder scan', () => {
    it('takes XML files whatever the case of their extension', async () => {
        setFsBackend({
            readDir: async () =>
                ['a.xml', 'B.XML', 'c.Xml', 'd.xml.zip', 'exml'].map(name => ({ name, isDirectory: false })),
        });
        expect(await listXmlFiles('/ct')).toEqual(['/ct/a.xml', '/ct/B.XML', '/ct/c.Xml']);
    });
});
