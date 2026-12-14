import { BaseDataProvider } from './base-data-provider.js';
import { pinnedPresentation } from '../../../tabPresentation.js';
import { Utils } from '../../../utils.js';
import { bindPin, readPins, recentTabs, sidebarKey } from '../../../tabSession.js';

export class BackgroundDataProvider extends BaseDataProvider {
    // All tab and pin suggestions for a query use the same snapshot. Prefer
    // this window when a pin has an open instance in several windows.
    async getTabContext(source = {}) {
        const [all, state] = await Promise.all([chrome.tabs.query({}), Utils.getSidebarState()]);
        const visible = all.filter(tab => tab.id != null &&
            Boolean(tab.incognito) === Boolean(source.incognito));
        const [bindings, sessions] = await Promise.all([
            readPins(visible),
            chrome.storage.session.get([...new Set(visible.map(tab => sidebarKey(tab.windowId)))])
        ]);

        const links = new Map();
        Utils.walkPinnedItems(state.pinnedItems, item => {
            if (item.type === 'link' && item.url) links.set(item.id, item);
        });
        const tabs = await recentTabs(visible.map(tab => {
            const pin = links.get(bindings[tab.id]?.pinnedItemId);
            const alias = pin ? pinnedPresentation(pin, tab).title
                : sessions[sidebarKey(tab.windowId)]?.temporaryTitles?.[tab.id];
            return alias ? { ...tab, title: alias, originalTitle: tab.title } : tab;
        }));
        tabs.sort((a, b) => Number(b.windowId === source.windowId) - Number(a.windowId === source.windowId));
        return { tabs, links, bindings, sessions };
    }

    async getPinnedTabsData(query = '', context) {
        const { tabs, links, bindings, sessions } = context || await this.getTabContext();
        const claimed = new Set();
        const matches = [];
        for (const item of links.values()) {
            if (!this.matches(item, query)) continue;
            const tab = tabs.find(tab => bindings[tab.id]?.pinnedItemId === item.id)
                || tabs.find(tab => !sessions[sidebarKey(tab.windowId)] && !bindings[tab.id]
                    && !claimed.has(tab.id) && tab.url === item.url);
            if (tab) claimed.add(tab.id);
            matches.push({
                ...item, tabId: tab?.id ?? null, favIconUrl: tab?.favIconUrl,
                windowId: tab?.windowId ?? null, isActive: Boolean(tab)
            });
        }
        return matches;
    }

    async openPinnedTab(pinnedItemId, pinnedUrl, source, reuseSource) {
        if (!pinnedItemId || !pinnedUrl) throw new Error('Missing pin ID or URL');
        const tab = reuseSource
            ? await chrome.tabs.update(source.id, { url: pinnedUrl, active: true })
            : await chrome.tabs.create({ windowId: source?.windowId, url: pinnedUrl, active: true });
        await bindPin(tab.id, pinnedItemId, pinnedUrl);
    }

    async getBookmarksData(query) {
        return (await chrome.bookmarks.search(query)).filter(bookmark => Boolean(bookmark.url));
    }

    async getHistoryData(query) {
        return chrome.history.search({
            text: query, maxResults: 10, startTime: Date.now() - 7 * 24 * 60 * 60 * 1000
        });
    }

    async getTopSitesData() {
        return chrome.topSites.get();
    }
}
