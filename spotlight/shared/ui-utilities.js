import { ResultType } from './search-types.js';
import { websiteNameExtractor } from './website-name-extractor.js';
import { BASE_SCORES } from './scoring-constants.js';
import { Utils } from '../../utils.js';

export class SpotlightUtils {
    // A host with a port (localhost:3000) also parses as a custom URL scheme.
    // Parse the authority separately so paths, ports, IPs and query strings work.
    static address(text) {
        const input = text.trim();
        if (!input || /[\r\n\t]/.test(input)) return null;
        try {
            if (/^(?:https?|file|chrome|chrome-extension|edge|brave|vivaldi):\/\//i.test(input) ||
                /^about:blank(?:[#?].*)?$/i.test(input)) {
                return new URL(input).href;
            }
            if (/\s/.test(input)) return null;
            const candidate = new URL('https://' + input);
            const host = candidate.hostname;
            if (candidate.username || candidate.password) return null;
            const local = host === 'localhost' || host.endsWith('.localhost') ||
                host.startsWith('[') || /^\d+(?:\.\d+){3}$/.test(host);
            if (local) {
                // Refuse the URL parser's shorthand conversion of numbers to IPv4.
                if (/^\d/.test(host) && !/^\d+(?:\.\d+){3}(?:[:/?#]|$)/.test(input)) return null;
                return new URL('http://' + input).href;
            } else if (!/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+(?:[a-z]{2,63}|xn--[a-z0-9-]+)$/i.test(host)) {
                return null;
            }
            return candidate.href;
        } catch {
            return null;
        }
    }

    static isURL(text) {
        return Boolean(SpotlightUtils.address(text));
    }

    static normalizeURL(text) {
        return SpotlightUtils.address(text) || text;
    }

    // Generate instant suggestion based on current input (consolidated from overlay.js and popup.js)
    static generateInstantSuggestion(query) {
        const trimmedQuery = query.trim();

        if (!trimmedQuery) {
            return null;
        }
        const url = SpotlightUtils.address(trimmedQuery);
        if (url) {
            const websiteName = SpotlightUtils.extractWebsiteName(url);
            return {
                type: ResultType.URL_SUGGESTION,
                title: websiteName,
                url: url,
                score: BASE_SCORES.INSTANT_URL_SUGGESTION, // Use centralized scoring
                metadata: { originalInput: trimmedQuery },
                domain: '',
                favicon: null
            };
        } else {
            // Create search suggestion  
            return {
                type: ResultType.SEARCH_QUERY,
                title: `Search for "${trimmedQuery}"`,
                url: '',
                score: BASE_SCORES.INSTANT_SEARCH_QUERY, // Use centralized scoring
                metadata: { query: trimmedQuery },
                domain: '',
                favicon: null
            };
        }
    }

    static extractWebsiteName(url) {
        return websiteNameExtractor.extractWebsiteName(url);
    }

    static getFaviconUrl(result) {
        if (result.favicon) return result.favicon;
        if (result.url) return Utils.getFaviconUrl(result.url, '32');
        return chrome.runtime.getURL('assets/default_icon.png');
    }

    // Format result for display (moved from SearchEngine and duplicated code)
    static formatResult(result, mode) {
        const formatters = {
            [ResultType.URL_SUGGESTION]: {
                title: result.title,
                subtitle: result.url,
                action: '↵'
            },
            [ResultType.SEARCH_QUERY]: {
                title: result.title,
                subtitle: '',
                action: '↵'
            },
            [ResultType.AUTOCOMPLETE_SUGGESTION]: {
                title: result.title,
                subtitle: result.metadata?.isUrl ? result.url : '',
                action: '↵'
            },
            [ResultType.OPEN_TAB]: {
                title: result.title,
                subtitle: result.domain,
                action: 'Switch to Tab'
            },
            [ResultType.PINNED_TAB]: {
                title: result.title,
                subtitle: result.domain,
                action: result.metadata?.isActive ? 'Switch to Tab' : 'Open Pinned Tab'
            },
            [ResultType.BOOKMARK]: {
                title: result.title,
                subtitle: result.domain,
                action: '↵'
            },
            [ResultType.HISTORY]: {
                title: result.title,
                subtitle: result.domain,
                action: '↵'
            },
            [ResultType.TOP_SITE]: {
                title: result.title,
                subtitle: result.domain,
                action: '↵'
            }
        };

        return formatters[result.type] || {
            title: result.title,
            subtitle: result.url,
            action: '↵'
        };
    }

}
