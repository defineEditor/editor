import { beforeEach, describe, expect, it, vi } from 'vitest';
import { loadApiKey, report, storeApiKey } from 'platform';
import { restoreApiKey, saveApiKey } from 'utils/apiKey.js';
import { decrypt, encrypt } from 'utils/encryptDecrypt.js';

vi.mock('platform', () => ({ loadApiKey: vi.fn(), storeApiKey: vi.fn(), report: vi.fn() }));

describe('API key in the keychain', () => {
    beforeEach(() => { vi.resetAllMocks(); });

    it('does not touch the keychain without a key in the settings', async () => {
        expect(await restoreApiKey(undefined)).toBe('');
        expect(await restoreApiKey({ apiKey: '' })).toBe('');
        expect(loadApiKey).not.toHaveBeenCalled();
    });

    it('gives the token of an earlier session its value', async () => {
        vi.mocked(loadApiKey).mockResolvedValue('key');
        expect(await restoreApiKey({ apiKey: 'session:earlier' })).toBe('key');
        expect(decrypt('session:earlier')).toBe('key');
    });

    it('asks the keychain once for simultaneous requests', async () => {
        vi.mocked(loadApiKey).mockResolvedValue('key');
        const settings = { apiKey: 'session:twice' };
        expect(await Promise.all([restoreApiKey(settings), restoreApiKey(settings)])).toEqual(['key', 'key']);
        expect(loadApiKey).toHaveBeenCalledTimes(1);
    });

    it('uses the key entered in this session', async () => {
        expect(await restoreApiKey({ apiKey: encrypt('entered') })).toBe('entered');
        expect(loadApiKey).not.toHaveBeenCalled();
    });

    it('works without a stored key or a keychain', async () => {
        vi.mocked(loadApiKey).mockResolvedValueOnce(null).mockRejectedValueOnce(new Error('No keychain'));
        expect(await restoreApiKey({ apiKey: 'session:a' })).toBe('');
        expect(report).not.toHaveBeenCalled();
        expect(await restoreApiKey({ apiKey: 'session:a' })).toBe('');
        expect(vi.mocked(report).mock.calls[0][0]).toContain('No keychain');
    });

    it('reports a failure to store, without the key', async () => {
        vi.mocked(storeApiKey).mockRejectedValue(new Error('locked'));
        await saveApiKey('secret-key');
        expect(vi.mocked(report).mock.calls[0][0]).toContain('locked');
        expect(vi.mocked(report).mock.calls[0][0]).not.toContain('secret-key');
    });
});
