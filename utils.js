const MAX_ARCHIVED_TABS = 100;
const ARCHIVED_TABS_KEY = 'archivedTabs';
const SIDEBAR_STATE_KEY = 'sidebarState';
const PINNED_ITEM_TYPES = {
    LINK: 'link',
    FOLDER: 'folder'
};
const PINNED_ITEM_PLACEMENTS = {
    SIDEBAR: 'sidebar',
    FAVORITE: 'favorite'
};

function normalizePinnedItems(items) {
    if (!Array.isArray(items)) return [];

    return items
        .map(item => {
            if (!item || typeof item !== 'object') return null;

            const type = item.type === PINNED_ITEM_TYPES.FOLDER ? PINNED_ITEM_TYPES.FOLDER : PINNED_ITEM_TYPES.LINK;
            const normalized = {
                id: item.id || crypto.randomUUID?.() || `item-${Date.now()}-${Math.random().toString(16).slice(2)}`,
                type,
                title: item.title || (type === PINNED_ITEM_TYPES.FOLDER ? 'Untitled' : 'Bookmark')
            };

            if (type === PINNED_ITEM_TYPES.FOLDER) {
                normalized.children = normalizePinnedItems(item.children);
            } else {
                normalized.url = item.url || '';
                normalized.customTitle = item.customTitle === undefined
                    ? true
                    : Boolean(item.customTitle);
                normalized.placement = item.placement === PINNED_ITEM_PLACEMENTS.FAVORITE
                    ? PINNED_ITEM_PLACEMENTS.FAVORITE
                    : PINNED_ITEM_PLACEMENTS.SIDEBAR;
            }

            return normalized;
        })
        .filter(Boolean);
}

export const Utils = {
    getFaviconUrl: function (u, size = "16") {
        const url = new URL(chrome.runtime.getURL("/_favicon/"));
        url.searchParams.set("pageUrl", u);
        url.searchParams.set("size", size);
        return url.toString();
    },

    // URL comparison key for pinned tabs:
    // intentionally ignore query params + hash to avoid treating benign changes (e.g. Google Docs) as "navigated away".
    getPinnedUrlKey: function (url) {
        if (!url) return '';
        try {
            const u = new URL(url);
            u.search = '';
            u.hash = '';
            return u.href;
        } catch {
            // Fallback for non-standard URLs
            return String(url).split('#')[0].split('?')[0];
        }
    },

    getSettings: async function () {
        const defaultSettings = {
            autoArchiveEnabled: false, // Default: disabled
            autoArchiveIdleMinutes: 360, // 6 hours
            googleSuggestions: false,
            enableSpotlight: true, // Default: enabled (controls both spotlight and custom new tab)
            debugLoggingEnabled: false, // Default: disabled (controls debug logging)
            showAllOpenTabsInCollapsedFolders: false, // Default: Arc behavior (only show active tab in collapsed folder)
            sidebarSurfaceColor: null,
            newTabPosition: 'bottom',
        };
        return chrome.storage.sync.get(defaultSettings);
    },

    getSidebarState: async function () {
        const result = await chrome.storage.local.get(SIDEBAR_STATE_KEY);
        return { pinnedItems: normalizePinnedItems(result[SIDEBAR_STATE_KEY]?.pinnedItems) };
    },

    walkPinnedItems: function (items, visitor, parent = null) {
        if (!Array.isArray(items)) return;
        items.forEach((item, index) => {
            visitor(item, { parent, index });
            if (item?.type === PINNED_ITEM_TYPES.FOLDER) {
                this.walkPinnedItems(item.children || [], visitor, item);
            }
        });
    },

    getArchivedTabs: async function () {
        const result = await chrome.storage.local.get(ARCHIVED_TABS_KEY);
        const tabs = result[ARCHIVED_TABS_KEY];
        return Array.isArray(tabs) ? tabs.filter(tab => tab && typeof tab.url === 'string' &&
            typeof tab.name === 'string') : [];
    },

    // Save all archived tabs
    saveArchivedTabs: async function (tabs) {
        await chrome.storage.local.set({ [ARCHIVED_TABS_KEY]: tabs });
    },

    // Add a tab to the archive
    addArchivedTab: async function (tabData) {
        if (!tabData || !tabData.url || !tabData.name) return;

        await navigator.locks.request(ARCHIVED_TABS_KEY, async () => {
            const tabs = await this.getArchivedTabs();
            const entry = { url: tabData.url, name: tabData.name, archivedAt: Date.now() };
            const next = [entry, ...tabs.filter(tab => tab.url !== entry.url)];
            await this.saveArchivedTabs(next.slice(0, MAX_ARCHIVED_TABS));
        });
    },

    // A restore in another window may already have consumed this entry.
    // Keep it recoverable if Chrome refuses to open the URL.
    restoreArchivedTab: async function (entry) {
        return navigator.locks.request(ARCHIVED_TABS_KEY, async () => {
            const tabs = await this.getArchivedTabs();
            const index = tabs.findIndex(tab => tab.url === entry.url &&
                (entry.archivedAt == null || tab.archivedAt === entry.archivedAt));
            if (index < 0) throw new Error('Archive entry changed');
            const tab = await chrome.tabs.create({ url: tabs[index].url, active: true });
            tabs.splice(index, 1);
            await this.saveArchivedTabs(tabs);
            return tab;
        });
    },
};
