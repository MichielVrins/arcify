import { ResultType, SpotlightTabMode } from './search-types.js';

export function isNewTabUrl(url) {
    return url === chrome.runtime.getURL('spotlight/newtab.html') || url === 'chrome://newtab/';
}

export class SearchEngine {
    constructor(dataProvider) {
        this.dataProvider = dataProvider;
    }

    async handleResultAction(result, mode, source = {}) {
        const { type, metadata = {}, url } = result;
        const newTab = mode === SpotlightTabMode.NEW_TAB;
        const reuse = source.newTab && !newTab && !source.pinned;
        if (type === ResultType.OPEN_TAB || (type === ResultType.PINNED_TAB && metadata.isActive)) {
            if (metadata.tabId == null) throw new Error('Missing target tab');
            const target = await chrome.tabs.update(metadata.tabId, { active: true });
            // A tab may have moved since the suggestions were rendered.
            if (target.windowId !== source.windowId) {
                await chrome.windows.update(target.windowId, { focused: true });
            } else if (reuse && source.disposable && target.id !== source.id) {
                // Remove only an untouched, empty Spotlight new tab. Never close
                // the originating document of a page overlay or a different window.
                const tab = await chrome.tabs.get(source.id).catch(() => null);
                if (tab && !tab.active && !tab.pinned && !tab.pendingUrl &&
                    tab.windowId === target.windowId && isNewTabUrl(tab.url)) {
                    await chrome.tabs.remove(tab.id);
                }
            }
            return;
        }

        if (type === ResultType.PINNED_TAB) {
            await this.dataProvider.openPinnedTab(metadata.pinnedItemId, url, source, reuse);
            return;
        }

        if (type === ResultType.SEARCH_QUERY ||
            (type === ResultType.AUTOCOMPLETE_SUGGESTION && !metadata.isUrl)) {
            if (!metadata.query) throw new Error('Missing search query');
            const destination = newTab ? { disposition: 'NEW_TAB' } : { tabId: source.id };
            await chrome.search.query({ text: metadata.query, ...destination });
            return;
        }

        if (![ResultType.URL_SUGGESTION, ResultType.BOOKMARK, ResultType.HISTORY,
            ResultType.TOP_SITE, ResultType.AUTOCOMPLETE_SUGGESTION].includes(type) || !url) {
            throw new Error('Missing URL or unsupported result');
        }
        if (newTab) {
            await chrome.tabs.create({ url, windowId: source.windowId, openerTabId: source.id });
        } else {
            await chrome.tabs.update(source.id, { url });
        }
    }
}
