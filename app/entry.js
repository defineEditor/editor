// Application entry: the platform is initialised first, because the app modules read appInfo
// and the persisted state while they are being imported.
import { initPlatform, flushReports, report } from 'platform';

const start = async () => {
    await initPlatform();
    const { registerHandlers } = await import('./main/webview.js');
    await registerHandlers();
    await import('./index.js');
    flushReports();
};

window.addEventListener('unhandledrejection', event => {
    report(`Unexpected error: ${(event.reason && event.reason.message) || event.reason}`, event.reason);
});
window.addEventListener('securitypolicyviolation', event => {
    console.error(`Blocked by the content security policy: ${event.violatedDirective} ${event.blockedURI}`);
});

start().catch(error => {
    console.error(error);
    document.getElementById('root').textContent = `The application failed to start: ${(error && error.message) || error}`;
});
