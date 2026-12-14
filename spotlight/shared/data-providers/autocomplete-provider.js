import { SearchResult, ResultType } from '../search-types.js';
import { getAutocompleteScore } from '../scoring-constants.js';
import { SpotlightUtils } from '../ui-utilities.js';

// Remote suggestions are independent of local results. Check the preference
// here in the worker even if a stale overlay requests suggestions.
export async function autocomplete(query, incognito = false) {
    const text = query.trim();
    if (incognito || text.length < 2 || text.length > 200 ||
        /[:/@\\?#]/.test(text) || SpotlightUtils.isURL(text)) return [];
    const settings = await chrome.storage.sync.get({ googleSuggestions: false });
    if (!settings.googleSuggestions) return [];

    const response = await fetch(
        'https://clients1.google.com/complete/search?client=firefox&q=' + encodeURIComponent(text),
        { signal: AbortSignal.timeout(2000), credentials: 'omit', referrerPolicy: 'no-referrer' }
    );
    if (!response.ok) return [];
    const data = await response.json();
    if (!Array.isArray(data?.[1])) return [];
    return data[1].filter(item => typeof item === 'string' && item.trim()).slice(0, 5)
        .map((suggestion, index) => {
            const url = SpotlightUtils.address(suggestion);
            return new SearchResult({
                type: ResultType.AUTOCOMPLETE_SUGGESTION,
                title: suggestion,
                url: url || '',
                score: getAutocompleteScore(index),
                metadata: { query: suggestion, isUrl: Boolean(url) }
            });
        });
}
