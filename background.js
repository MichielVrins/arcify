import { copyCurrentUrl } from './clipboard.js';
import { RecentSwitcher } from './recentSwitcher.js';
import { archiveIdleTabs } from './autoArchive.js';
import { PIN_PREFIX, activityKey, pinKey, sidebarKey, syncChangedPins } from './tabSession.js';
import { Utils } from './utils.js';
import { autocomplete } from './spotlight/shared/data-providers/autocomplete-provider.js';
import { SpotlightTabMode } from './spotlight/shared/search-types.js';
import { SearchEngine, isNewTabUrl } from './spotlight/shared/search-engine.js';
import { BackgroundDataProvider } from './spotlight/shared/data-providers/background-data-provider.js';
import { Logger } from './logger.js';

const dataProvider = new BackgroundDataProvider();
const backgroundSearchEngine = new SearchEngine(dataProvider);

const AUTO_ARCHIVE_ALARM_NAME = 'autoArchiveTabsAlarm';
const switcher = new RecentSwitcher();

function getOrigin(url) {
    if (!url) return null;
    try {
        return new URL(url).origin;
    } catch {
        return null;
    }
}

async function getPinnedNavigationGuardStateForTab(tabId) {
    if (!tabId) {
        return { enabled: false, pinnedUrl: null, pinnedOrigin: null };
    }

    const pinnedState = (await chrome.storage.session.get(pinKey(tabId)))[pinKey(tabId)];
    const pinnedUrl = pinnedState?.pinnedUrl || null;
    const pinnedOrigin = getOrigin(pinnedUrl);

    return {
        enabled: Boolean(pinnedUrl && pinnedOrigin),
        pinnedUrl,
        pinnedOrigin
    };
}

async function sendPinnedNavigationGuardState(tabId) {
    if (!tabId) return;

    let tab = null;
    try {
        tab = await chrome.tabs.get(tabId);
    } catch {
        return;
    }

    if (!supportsContentScripts(tab?.url)) {
        return;
    }

    const message = {
        action: 'updatePinnedNavigationGuard',
        ...(await getPinnedNavigationGuardStateForTab(tabId))
    };

    try {
        const response = await chrome.tabs.sendMessage(tabId, message);
        if (response?.success) {
            return;
        }
    } catch {
        // Existing pages lose their content-script context when the extension reloads.
    }

    try {
        await chrome.scripting.executeScript({
            target: { tabId },
            files: ['spotlight/overlay.js']
        });
        await chrome.tabs.sendMessage(tabId, message);
    } catch {
        // The page may reject content-script injection.
    }
}

async function openPinnedNavigationLink({ sourceTabId, url }) {
    if (!sourceTabId || !url) {
        throw new Error('Missing sourceTabId or url');
    }

    const sourceTab = await chrome.tabs.get(sourceTabId);
    const createdTab = await chrome.tabs.create({
        windowId: sourceTab.windowId,
        index: typeof sourceTab.index === 'number' ? sourceTab.index + 1 : undefined,
        openerTabId: sourceTabId,
        url,
        active: true
    });

    return { tabId: createdTab.id };
}

// Helper to handle async message responses with consistent error handling
function handleAsyncMessage(handler, sendResponse, errorContext, defaultErrorData = {}) {
    (async () => {
        try {
            const result = await handler();
            sendResponse({ success: true, ...result });
        } catch (error) {
            Logger.error(`[Background] Error ${errorContext}:`, error);
            sendResponse({ success: false, error: error.message, ...defaultErrorData });
        }
    })();
    return true; // Indicates async response
}

// Configure Chrome side panel behavior
chrome.sidePanel.setPanelBehavior({
    openPanelOnActionClick: true
}).catch(error => Logger.error(error));

// Listen for extension installation
chrome.runtime.onInstalled.addListener(async (details) => {
    if (details.reason === 'install') {
        // Check if onboarding has been completed before
        const result = await chrome.storage.sync.get(['onboardingCompleted']);
        if (!result.onboardingCompleted) {
            chrome.tabs.create({ url: 'installation-onboarding.html', active: true });
        }
    }

    if (chrome.contextMenus) {
        chrome.contextMenus.create({
            id: "openArcify",
            title: "Arcify",
            contexts: ["all"]
        });
    }
});

// Handle context menu clicks
if (chrome.contextMenus) {
    chrome.contextMenus.onClicked.addListener((info, tab) => {
        info.menuItemId === "openArcify" && chrome.sidePanel.open({
            windowId: tab.windowId
        })
    });
}

chrome.commands.onCommand.addListener(async function (command, tab) {
    if (command === 'recentTabSwitcher' || command === 'recentTabSwitcherPrevious') {
        await switcher.cycle(command === 'recentTabSwitcher' ? 1 : -1, tab?.windowId);
    } else if (command === "toggleSpotlightNewTab") {
        await injectSpotlightScript(SpotlightTabMode.NEW_TAB, tab);
    } else if (command === 'editCurrentUrl') {
        await injectSpotlightScript(SpotlightTabMode.CURRENT_TAB, tab);
    } else if (command === "copyCurrentUrl") {
        await copyCurrentUrl(tab);
    } else if (command === "reloadExtension") {
        chrome.runtime.reload();
    }
});

const spotlightOpenTabs = new Map();

function stopSpotlightRelay(tabId) {
    if (!spotlightOpenTabs.delete(tabId)) return;
    chrome.runtime.sendMessage({ action: 'spotlightRelayStopped', tabId }).catch(() => {});
}

function closeSpotlightInWindow(windowId, exceptTabId) {
    for (const [tabId, owner] of spotlightOpenTabs) {
        if (owner !== windowId || tabId === exceptTabId) continue;
        stopSpotlightRelay(tabId);
        chrome.tabs.sendMessage(tabId, { action: 'closeSpotlight' }).catch(() => {});
    }
}

// Helper function to check if a URL supports content script injection
function supportsContentScripts(url) {
    if (!url) return false;

    // URLs that don't support content scripts
    const restrictedPatterns = [
        /^chrome:\/\//,
        /^chrome-extension:\/\//,
        /^edge:\/\//,
        /^about:/,
        /^moz-extension:\/\//,
        /^vivaldi:\/\//,
        /^brave:\/\//,
        /^opera:\/\//
    ];

    // Check if URL matches any restricted pattern
    for (const pattern of restrictedPatterns) {
        if (pattern.test(url)) {
            return false;
        }
    }

    return true;
}

async function injectSpotlightScript(mode, commandTab) {
    const tab = commandTab || (await chrome.tabs.query({ active: true, currentWindow: true }))[0];
    if (!tab) return;
    const { enableSpotlight } = await Utils.getSettings();
    if (!enableSpotlight) {
        if (mode === SpotlightTabMode.NEW_TAB) await chrome.tabs.create({ windowId: tab.windowId });
        return;
    }

    closeSpotlightInWindow(tab.windowId, tab.id);
    if (isNewTabUrl(tab.url)) {
        await chrome.runtime.sendMessage({ action: 'focusSpotlightNewTab', tabId: tab.id }).catch(() => {});
        return;
    }
    if (supportsContentScripts(tab.url)) {
        const message = { action: 'activateSpotlight', mode, tabUrl: tab.url };
        try {
            // Use the manifest content script. Only older tabs opened before
            // installation/reload need a fresh copy.
            const response = await chrome.tabs.sendMessage(tab.id, message).catch(async () => {
                await chrome.scripting.executeScript({
                    target: { tabId: tab.id }, files: ['spotlight/overlay.js']
                });
                return chrome.tabs.sendMessage(tab.id, message);
            });
            if (response?.success) return;
        } catch (error) {
            Logger.log('Spotlight unavailable on this page', error);
        }
    }
    await chrome.tabs.create({
        url: chrome.runtime.getURL('spotlight/newtab.html'), windowId: tab.windowId, active: true
    });
}

// --- Alarm Creation ---
async function setupAutoArchiveAlarm() {
    try {
        const settings = await Utils.getSettings();
        if (settings.autoArchiveEnabled && settings.autoArchiveIdleMinutes > 0) {
            // Create the alarm to fire periodically
            // Note: Chrome alarms are not exact, they fire *at least* this often.
            // Minimum period is 1 minute.
            const period = Math.max(1, settings.autoArchiveIdleMinutes / 2); // Check more frequently than the idle time
            await chrome.alarms.create(AUTO_ARCHIVE_ALARM_NAME, {
                periodInMinutes: period
            });
        } else {
            // If disabled, clear any existing alarm
            await chrome.alarms.clear(AUTO_ARCHIVE_ALARM_NAME);
        }
    } catch (error) {
        Logger.error("Error setting up auto-archive alarm:", error);
    }
}

// --- Alarm Listener ---
chrome.alarms.onAlarm.addListener(async (alarm) => {
    if (alarm.name === AUTO_ARCHIVE_ALARM_NAME) {
        await runAutoArchiveCheck();
    }
});

// --- Archiving Logic ---
async function runAutoArchiveCheck() {
    const settings = await Utils.getSettings();
    if (!settings.autoArchiveEnabled) return;
    try {
        await archiveIdleTabs(settings.autoArchiveIdleMinutes);
    } catch (error) {
        Logger.error("Error during auto-archive check:", error);
    }
}

// --- Event Listeners to Track Activity and Setup Alarm ---

// Run setup when the extension is installed or updated
chrome.runtime.onInstalled.addListener(() => {
    setupAutoArchiveAlarm();
    // Obsolete, session-specific IDs must never be reused after a restart.
    chrome.storage.local.remove(['tabLastActivity', 'pinnedTabStatesById']);
});

// Run setup when Chrome starts
chrome.runtime.onStartup.addListener(() => {
    setupAutoArchiveAlarm();
});

function pinUrls(state) {
    const urls = new Map();
    Utils.walkPinnedItems(state?.pinnedItems, item => {
        if (item.type === 'link') urls.set(item.id, item.url);
    });
    return urls;
}

// Listen for changes in storage (e.g., settings updated from options page)
chrome.storage.onChanged.addListener((changes, areaName) => {
    // Check if any of the auto-archive settings changed
    const settingsChanged = ['autoArchiveEnabled', 'autoArchiveIdleMinutes'].some(key => key in changes);

    if ((areaName === 'sync' || areaName === 'local') && settingsChanged) {
        setupAutoArchiveAlarm(); // Re-create or clear the alarm based on new settings
    }

    if (areaName === 'local' && changes.sidebarState) {
        const { oldValue, newValue } = changes.sidebarState;
        void syncChangedPins(pinUrls(oldValue), pinUrls(newValue));
    }
    if (areaName === 'session') {
        for (const key of Object.keys(changes)) {
            if (!key.startsWith(PIN_PREFIX)) continue;
            void sendPinnedNavigationGuardState(Number(key.slice(PIN_PREFIX.length)));
        }
    }
});

// Track tab activation
chrome.tabs.onActivated.addListener(async (activeInfo) => {
    // Older Chrome builds lack Tab.lastAccessed.
    const tab = await chrome.tabs.get(activeInfo.tabId).catch(() => null);
    if (tab && !tab.lastAccessed) {
        await chrome.storage.session.set({ [activityKey(tab.id)]: Date.now() });
    }

    // Close any open spotlights when switching tabs
    closeSpotlightInWindow(activeInfo.windowId, activeInfo.tabId);
});

// Track tab updates (e.g., audible status changes)
chrome.tabs.onUpdated.addListener(async (tabId, changeInfo) => {
    if (changeInfo.status === 'loading') {
        stopSpotlightRelay(tabId);
        switcher.previews.delete(tabId);
    }
    if (changeInfo.audible === false) {
        await chrome.storage.session.set({ [activityKey(tabId)]: Date.now() });
    }
});

// Clean up timestamp when a tab is closed
chrome.tabs.onRemoved.addListener(async tabId => {
    switcher.previews.delete(tabId);
    stopSpotlightRelay(tabId);
    await chrome.storage.session.remove([pinKey(tabId), activityKey(tabId)]);
});

chrome.tabs.onCreated.addListener(tab => {
    if (tab.id != null && !tab.lastAccessed) {
        chrome.storage.session.set({ [activityKey(tab.id)]: Date.now() });
    }
});

chrome.windows.onRemoved.addListener(windowId => {
    chrome.storage.session.remove(sidebarKey(windowId));
});

chrome.tabs.onReplaced.addListener(async (addedId, removedId) => {
    const old = await chrome.storage.session.get(pinKey(removedId));
    if (old[pinKey(removedId)]) {
        await chrome.storage.session.set({ [pinKey(addedId)]: old[pinKey(removedId)] });
    }
    await chrome.storage.session.remove([pinKey(removedId), activityKey(removedId)]);
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {

    if (message.action === 'tabSwitcherKeyUp') {
        switcher.release(sender.tab?.windowId ?? message.windowId, message.cancel === true);
        return false;
    } else if (message.command === 'toggleSpotlightNewTab') {
        void injectSpotlightScript(SpotlightTabMode.NEW_TAB);
        return false;
    } else if (message.action === 'openNewTab') {
        chrome.tabs.create({ url: message.url });
        sendResponse({ success: true });
        return false; // Synchronous response
    } else if (message.action === 'getPinnedNavigationGuardState') {
        return handleAsyncMessage(async () => {
            const tabId = sender.tab?.id;
            return await getPinnedNavigationGuardStateForTab(tabId);
        }, sendResponse, 'getting pinned navigation guard state');
    } else if (message.action === 'openPinnedNavigationLink') {
        return handleAsyncMessage(async () => {
            return await openPinnedNavigationLink({
                sourceTabId: sender.tab?.id,
                url: message.url
            });
        }, sendResponse, 'opening pinned navigation link', { tabId: null });
    } else if (message.action === 'navigateToDefaultNewTab') {
        return handleAsyncMessage(async () => {
            if (!sender.tab || sender.url !== chrome.runtime.getURL('spotlight/newtab.html')) {
                throw new Error('Expected the new tab page');
            }
            await chrome.tabs.update(sender.tab.id, { url: 'chrome://new-tab-page/' });
            return {};
        }, sendResponse, 'opening native new tab');
    } else if (message.action === 'getAutocomplete') {
        return handleAsyncMessage(async () => ({
            suggestions: await autocomplete(message.query, sender.tab?.incognito)
        }), sendResponse, 'getting autocomplete suggestions', { suggestions: [] });
    } else if (message.action === 'getSpotlightSuggestions' || message.action === 'spotlightHandleResult') {
        const source = {
            ...sender.tab,
            newTab: sender.url === chrome.runtime.getURL('spotlight/newtab.html'),
            disposable: message.disposable === true
        };
        return handleAsyncMessage(async () => {
            if (message.action === 'getSpotlightSuggestions') {
                return { results: await dataProvider.getSpotlightSuggestions(message.query, source) };
            }
            await backgroundSearchEngine.handleResultAction(message.result, message.mode, source);
            return {};
        }, sendResponse, 'handling Spotlight request');
    } else if (message.action === 'spotlightOpened' && sender.tab) {
        const { id, windowId } = sender.tab;
        spotlightOpenTabs.set(id, windowId);
        chrome.runtime.sendMessage({ action: 'spotlightRelayStarted', tabId: id, windowId }).catch(() => {});
    } else if (message.action === 'spotlightClosed' && sender.tab) {
        stopSpotlightRelay(sender.tab.id);
    }

    return false; // No async response needed
});
