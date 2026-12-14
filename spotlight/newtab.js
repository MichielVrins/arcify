import { mountSpotlightController } from './shared/spotlight-controller.js';
import { SpotlightTabMode } from './shared/search-types.js';

async function initialize() {
    const settings = await chrome.storage.sync.get({ enableSpotlight: true });
    if (!settings.enableSpotlight) {
        const response = await chrome.runtime.sendMessage({ action: 'navigateToDefaultNewTab' });
        if (response?.success) return;
    }
    const root = document.getElementById('spotlight-container');
    const controller = mountSpotlightController({ root, mode: SpotlightTabMode.CURRENT_TAB });
    const tab = await chrome.tabs.getCurrent();
    window.addEventListener('keyup', event => {
        if (event.key === 'Alt' && !event.altKey) {
            chrome.runtime.sendMessage({ action: 'tabSwitcherKeyUp' }).catch(() => {});
        }
    });
    chrome.runtime.onMessage.addListener(message => {
        if (message.action === 'focusSpotlightNewTab' && message.tabId === tab?.id) {
            controller.focus();
        }
    });
    document.addEventListener('visibilitychange', () => {
        if (!document.hidden) controller.refresh();
    });
}

void initialize();
