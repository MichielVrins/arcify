import { showRecentTabs, hideRecentTabs, recentTabsVisible } from './shared/recent-overlay.js';
import spotlightCss from './shared/spotlight-styles.css?inline';
import { SpotlightTabMode } from './shared/search-types.js';
import { mountSpotlightController } from './shared/spotlight-controller.js';
import { Logger } from '../logger.js';

// A previous extension instance may have left its dialog open on reload.
window.arcifyCloseSpotlight?.();
document.querySelector('[data-arcify-spotlight-host]')?.remove();

const pinnedNavigationGuard = window.arcifyPinnedNavigationGuard || {
    enabled: false,
    pinnedUrl: null,
    pinnedOrigin: null
};
window.arcifyPinnedNavigationGuard = pinnedNavigationGuard;

function setPinnedNavigationGuardState(nextState = {}) {
    pinnedNavigationGuard.enabled = Boolean(nextState.enabled && nextState.pinnedUrl && nextState.pinnedOrigin);
    pinnedNavigationGuard.pinnedUrl = nextState.pinnedUrl || null;
    pinnedNavigationGuard.pinnedOrigin = nextState.pinnedOrigin || null;
}

function isSupportedGuardUrl(url) {
    return typeof url === 'string' && /^(https?:)?\/\//i.test(url);
}

function isTabSwitcherModifierRelease(event) {
    return (event.key === 'Alt' || event.code === 'AltLeft' || event.code === 'AltRight')
        && !event.altKey;
}

if (!window.arcifyTabSwitcherKeyListenerInstalled) {
    window.arcifyTabSwitcherKeyListenerInstalled = true;
    window.addEventListener('keyup', (event) => {
        if (!isTabSwitcherModifierRelease(event)) {
            return;
        }

        hideRecentTabs();
        chrome.runtime.sendMessage({ action: 'tabSwitcherKeyUp' }).catch(() => {});
    }, true);
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) hideRecentTabs();
    });
    window.addEventListener('keydown', event => {
        if (event.key !== 'Escape' || !recentTabsVisible()) return;
        event.preventDefault();
        event.stopPropagation();
        hideRecentTabs();
        chrome.runtime.sendMessage({ action: 'tabSwitcherKeyUp', cancel: true }).catch(() => {});
    }, true);
}

function shouldIgnoreGuardedClick(event, anchor) {
    if (!anchor) return true;
    if (event.defaultPrevented || event.button !== 0) return true;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return true;
    if (anchor.target && anchor.target !== '_self') return true;
    if (anchor.hasAttribute('download')) return true;
    return false;
}

function shouldOpenLinkOutsidePinnedTab(destinationUrl) {
    if (!pinnedNavigationGuard.enabled || !pinnedNavigationGuard.pinnedOrigin || !isSupportedGuardUrl(destinationUrl)) {
        return false;
    }

    try {
        return new URL(destinationUrl, window.location.href).origin !== pinnedNavigationGuard.pinnedOrigin;
    } catch {
        return false;
    }
}

async function syncPinnedNavigationGuardState() {
    try {
        const response = await chrome.runtime.sendMessage({ action: 'getPinnedNavigationGuardState' });
        if (response?.success) {
            setPinnedNavigationGuardState(response);
        }
    } catch (error) {
        Logger.log('[PinnedNavigationGuard] Failed to sync state:', error);
    }
}

async function handlePinnedNavigationClick(event) {
    const anchor = event.composedPath().find(node => node instanceof HTMLAnchorElement && node.hasAttribute('href'));
    if (shouldIgnoreGuardedClick(event, anchor)) {
        return;
    }

    const href = anchor.href;
    if (!shouldOpenLinkOutsidePinnedTab(href)) {
        return;
    }

    event.preventDefault();
    event.stopPropagation();

    try {
        const response = await chrome.runtime.sendMessage({
            action: 'openPinnedNavigationLink',
            url: href
        });
        if (!response?.success) throw new Error(response?.error || 'Could not open link');
    } catch (error) {
        Logger.log('[PinnedNavigationGuard] Failed to open outbound link in new tab:', error);
        window.location.href = href;
    }
}

if (window.arcifyPinnedNavigationClickListener) {
    try {
        document.removeEventListener('click', window.arcifyPinnedNavigationClickListener, true);
    } catch {
        // A listener from an invalidated extension context can be discarded.
    }
}
window.arcifyPinnedNavigationClickListener = handlePinnedNavigationClick;
document.addEventListener('click', handlePinnedNavigationClick, true);

// A blob favicon can disappear as soon as the site updates its unread count.
// Only read the current document's actual icon, never arbitrary page blobs.
async function readBlobFavicon(url) {
    if (!url?.startsWith('blob:') || new URL(url).origin !== location.origin) return null;
    const icons = document.querySelectorAll('link[rel~="icon" i]');
    if (![...icons].some(link => link.href === url)) return null;
    const blob = await (await fetch(url)).blob();
    if (!blob.type.startsWith('image/') || blob.size > 512 * 1024) return null;
    return new Promise(resolve => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(blob);
    });
}

function handleArcifyRuntimeMessage(message, sender, sendResponse) {
    if (message.action === 'showRecentTabs' || message.action === 'hideRecentTabs') {
        if (message.action === 'showRecentTabs') showRecentTabs(message);
        else hideRecentTabs(message.token);
        sendResponse({ success: true });
        return false;
    }
    if (message.action === 'readBlobFavicon') {
        void readBlobFavicon(message.url).then(icon => sendResponse({ icon }), () => sendResponse({ icon: null }));
        return true;
    }
    if (message.action === 'activateSpotlight') {
        try {
            if (window.arcifyCloseSpotlight) window.arcifyCloseSpotlight();
            else openSpotlight(message);
            sendResponse({ success: true });
        } catch (error) {
            window.arcifyCloseSpotlight?.();
            sendResponse({ success: false, error: String(error) });
        }
    } else if (message.action === 'closeSpotlight') {
        window.arcifyCloseSpotlight?.();
        sendResponse({ success: true });
    } else if (message.action === 'updatePinnedNavigationGuard') {
        setPinnedNavigationGuardState(message);
        sendResponse({ success: true });
    } else if (message.action === 'spotlightRelayKey') {
        if (!window.arcifySpotlightRelayKey) return false;
        window.arcifySpotlightRelayKey(message.keyEvent);
        sendResponse({ success: true });
    }
    return false;
}

if (window.arcifyRuntimeMessageListener) {
    try {
        chrome.runtime.onMessage.removeListener(window.arcifyRuntimeMessageListener);
    } catch {
        // A listener from an invalidated extension context can be discarded.
    }
}
window.arcifyRuntimeMessageListener = handleArcifyRuntimeMessage;
chrome.runtime.onMessage.addListener(handleArcifyRuntimeMessage);

// The manifest runs this script at document_start. A page restored from
// back/forward cache may have missed pin changes while it was frozen.
syncPinnedNavigationGuardState();
if (!window.arcifyPinnedPageShowListener) {
    window.arcifyPinnedPageShowListener = event => {
        if (event.persisted) void syncPinnedNavigationGuardState();
    };
    window.addEventListener('pageshow', window.arcifyPinnedPageShowListener);
}

function openSpotlight({ mode, tabUrl }) {
    // Use the browser's modal focus management and isolate the command bar
    // from the page's styles, selectors and ordinary DOM inspection.
    const host = document.createElement('div');
    host.dataset.arcifySpotlightHost = '';
    const shadow = host.attachShadow({ mode: 'closed' });
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(spotlightCss);
    shadow.adoptedStyleSheets = [sheet];
    const dialog = document.createElement('dialog');
    dialog.setAttribute('aria-label', 'Arcify Spotlight');
    const root = document.createElement('div');
    root.className = 'arcify-spotlight-container';
    dialog.append(root);
    shadow.append(dialog);
    document.documentElement.append(host);

    let controller;
    function close() {
        if (window.arcifyCloseSpotlight !== close) return;
        window.arcifyCloseSpotlight = null;
        window.arcifySpotlightRelayKey = null;
        window.removeEventListener('pagehide', close);
        controller?.dispose();
        if (dialog.open) dialog.close();
        host.remove();
        chrome.runtime.sendMessage({ action: 'spotlightClosed' }).catch(() => {});
    }

    window.arcifyCloseSpotlight = close;
    window.addEventListener('pagehide', close);
    dialog.addEventListener('close', close);
    dialog.addEventListener('click', event => {
        if (event.target === dialog) close();
    });
    for (const type of ['keydown', 'keyup', 'keypress', 'input', 'paste']) {
        dialog.addEventListener(type, event => event.stopPropagation());
    }
    dialog.showModal();
    controller = mountSpotlightController({
        root,
        mode,
        initialValue: mode === SpotlightTabMode.CURRENT_TAB ? tabUrl : '',
        onSuccess: close,
        onEscape: close,
    });
    window.arcifySpotlightRelayKey = controller.relayKey;
    chrome.runtime.sendMessage({ action: 'spotlightOpened' }).catch(() => {});
}
