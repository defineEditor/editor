// @ts-check
/* global localStorage */
import { getCurrentWindow } from '@tauri-apps/api/window';
import { WebviewWindow } from '@tauri-apps/api/webviewWindow';
import { appInfo } from './appInfo.js';

const reviewKey = label => `review:${label}`;

export const currentWindow = {
    setTitle: title => getCurrentWindow().setTitle(title),
    // The title bar and the native dialogs; null follows the system
    setTheme: theme => getCurrentWindow().setTheme(theme),
    destroy: () => getCurrentWindow().destroy(),
    // The window stays open when shouldClose returns false
    onCloseRequested: shouldClose => getCurrentWindow().onCloseRequested(event => {
        if (!shouldClose()) {
            event.preventDefault();
        }
    }),
};

export function openReviewWindow (data) {
    const label = `review-${Date.now()}`;
    localStorage.setItem(reviewKey(label), JSON.stringify(data));
    const review = new WebviewWindow(label, {
        url: 'index.html',
        title: appInfo.name,
        width: 1024,
        height: 768,
        maximized: true,
        dragDropEnabled: false,
    });
    return new Promise((resolve, reject) => {
        review.once('tauri://created', resolve);
        review.once('tauri://error', event => reject(new Error(String(event.payload))));
    });
}

export function takeReviewData () {
    const data = localStorage.getItem(reviewKey(appInfo.label));
    localStorage.removeItem(reviewKey(appInfo.label));
    return data === null ? undefined : JSON.parse(data);
}
