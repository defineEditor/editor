// @ts-check
// Replaces Electron's --vde* process arguments. Filled in by initPlatform() before the app modules load.
export const appInfo = {
    type: 'main',
    version: '',
    name: '',
    mode: 'PROD',
    platform: 'linux',
    userName: '',
    dataDir: '',
    label: 'main',
};

export const os = {
    get EOL () {
        return appInfo.platform === 'win32' ? '\r\n' : '\n';
    },
};
