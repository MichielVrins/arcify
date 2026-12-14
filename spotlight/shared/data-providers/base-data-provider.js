import { embeddedIcon } from '../../../tabPresentation.js';
import { SearchResult, ResultType } from '../search-types.js';
import { findMatchingDomains } from '../popular-sites.js';
import { BASE_SCORES, SCORE_BONUSES, getFuzzyMatchScore } from '../scoring-constants.js';
import { SpotlightUtils } from '../ui-utilities.js';
import { Logger } from '../../../logger.js';

const scores = {
    [ResultType.OPEN_TAB]: BASE_SCORES.OPEN_TAB,
    [ResultType.PINNED_TAB]: BASE_SCORES.PINNED_TAB,
    [ResultType.BOOKMARK]: BASE_SCORES.BOOKMARK,
    [ResultType.HISTORY]: BASE_SCORES.HISTORY,
    [ResultType.TOP_SITE]: BASE_SCORES.TOP_SITE,
};

export class BaseDataProvider {
    matches(item, query) {
        const needle = query.toLowerCase();
        return !needle || [item.title, item.originalTitle, item.url].some(
            value => value?.toLowerCase().includes(needle)
        );
    }

    async getSpotlightSuggestions(input, source = {}) {
        const query = input.trim().toLowerCase();
        // A disabled history source or a managed bookmark restriction shouldn't
        // discard tab matches. Remote autocomplete arrives separately.
        const sources = await Promise.allSettled([
            this.tabResults(query, source),
            query ? this.getBookmarksData(query) : [],
            query && !source.incognito ? this.getHistoryData(query) : [],
            query && !source.incognito ? this.getTopSitesData() : []
        ]);
        const [tabs, bookmarks, history, sites] = sources.map(source => {
            if (source.status === 'fulfilled') return source.value;
            Logger.error('[Spotlight] Local source unavailable', source.reason);
            return [];
        });
        if (!query) {
            // Keep the full recent tab list searchable without sending an
            // unbounded number of embedded icons for invisible rows.
            for (const result of tabs.slice(12)) result.favicon = null;
            return tabs;
        }

        const results = [...tabs];
        // Preserve distinct tabs at the same address (separate drafts, windows
        // or split views). Deduplicate passive suggestions by their actual URL.
        const urls = new Set(tabs.map(tab => tab.url));
        const add = (type, item, score) => {
            if (!item.url || urls.has(item.url)) return;
            urls.add(item.url);
            results.push(new SearchResult({ type, title: item.title || item.url, url: item.url, score }));
        };
        bookmarks.forEach(item => add(ResultType.BOOKMARK, item));
        history.forEach(item => add(ResultType.HISTORY, item));
        sites.filter(item => this.matches(item, query)).forEach(item => add(ResultType.TOP_SITE, item));
        if (!SpotlightUtils.isURL(input)) {
            for (const match of findMatchingDomains(query, 5)) {
                add(ResultType.TOP_SITE, { title: match.displayName, url: 'https://' + match.domain + '/' },
                    getFuzzyMatchScore(match.matchType, match.domain.length, query.length));
            }
        }
        const address = SpotlightUtils.address(input);
        for (const result of results) {
            if (!result.score) result.score = this.score(result, query, address);
        }
        return results.sort((a, b) => b.score - a.score).slice(0, 8);
    }

    async tabResults(query, source) {
        const context = await this.getTabContext(source);
        const pins = query ? await this.getPinnedTabsData(query, context) : [];
        const represented = new Set(pins.map(pin => pin.tabId));
        const results = pins.map(pin => new SearchResult({
            type: ResultType.PINNED_TAB, title: pin.title, url: pin.url,
            favicon: embeddedIcon(pin.favIconUrl),
            metadata: {
                pinnedItemId: pin.id, tabId: pin.tabId, windowId: pin.windowId, isActive: pin.isActive
            }
        }));
        for (const tab of context.tabs) {
            if (represented.has(tab.id) || !this.matches(tab, query)) continue;
            if (tab.id === source.id && (!query || source.newTab)) continue;
            results.push(new SearchResult({
                type: ResultType.OPEN_TAB, title: tab.title, url: tab.url,
                favicon: embeddedIcon(tab.favIconUrl),
                metadata: { tabId: tab.id, windowId: tab.windowId }
            }));
        }
        return results;
    }

    score(result, query, address) {
        const title = result.title.toLowerCase();
        const url = result.url.toLowerCase();
        let score = scores[result.type];
        if (title === query) score += SCORE_BONUSES.EXACT_TITLE_MATCH;
        else if (title.startsWith(query)) score += SCORE_BONUSES.TITLE_STARTS_WITH;
        else if (title.includes(query)) score += SCORE_BONUSES.TITLE_CONTAINS;
        if (url.includes(query)) score += SCORE_BONUSES.URL_CONTAINS;

        const actionable = result.type === ResultType.OPEN_TAB || result.type === ResultType.PINNED_TAB;
        if (actionable) {
            // An explicit URL must not be hijacked by a partial path match.
            if (address) return result.url === address ? 160 : score;
            if (title === query) score += SCORE_BONUSES.OPEN_TAB_MATCH;
            else if (result.metadata.tabId != null) score += 12;
        }
        return score;
    }
}
