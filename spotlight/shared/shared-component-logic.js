import { SpotlightUtils } from './ui-utilities.js';
import { ResultType } from './search-types.js';

export function combineResults(instant, local, remote = []) {
    const results = [...local];
    const urls = new Set(results.map(item => item.url).filter(Boolean));
    const exact = instant?.url && local.some(item => item.url === instant.url &&
        (item.type === ResultType.OPEN_TAB || item.type === ResultType.PINNED_TAB));
    if (instant && !exact) {
        // An explicitly typed address wins over partial matches. Never silently
        // substitute a different query, path, or scheme for the user's text.
        if (instant.url) {
            return [instant, ...local.filter(item => item.url !== instant.url)];
        }
        results.push(instant);
    }
    results.sort((a, b) => b.score - a.score);
    const queries = new Set([instant?.metadata?.query?.toLowerCase()]);
    for (const result of remote) {
        const query = result.metadata?.query?.toLowerCase();
        if (queries.has(query) || urls.has(result.url)) continue;
        results.push(result);
        queries.add(query);
        if (result.url) urls.add(result.url);
    }
    return results;
}

function element(tag, name, text) {
    const node = document.createElement(tag);
    node.className = 'arcify-spotlight-' + name;
    if (text) node.textContent = text;
    return node;
}

export function createSpotlight(root) {
    const wrapper = element('div', 'input-wrapper');
    const icon = element('span', 'search-icon');
    icon.setAttribute('aria-hidden', 'true');
    const input = element('input', 'input');
    input.type = 'text';
    input.placeholder = 'Search or enter URL…';
    input.spellcheck = false;
    input.autocomplete = 'off';
    input.autocapitalize = 'off';
    input.setAttribute('autocorrect', 'off');
    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-label', 'Search tabs or enter URL');
    input.setAttribute('aria-expanded', 'true');
    input.setAttribute('aria-autocomplete', 'list');
    const results = element('div', 'results');
    results.id = 'arcify-spotlight-results';
    results.setAttribute('role', 'listbox');
    results.setAttribute('aria-label', 'Suggestions');
    input.setAttribute('aria-controls', results.id);
    wrapper.append(icon, input);
    root.replaceChildren(wrapper, results);
    return { input, results };
}

export function renderResults(container, results, emptyText) {
    const fragment = document.createDocumentFragment();
    if (!results.length) fragment.append(element('div', 'empty', emptyText));
    results.forEach((result, index) => {
        const formatted = SpotlightUtils.formatResult(result);
        const item = element('div', 'result-item');
        item.setAttribute('role', 'option');
        item.id = 'arcify-result-' + index;
        item.dataset.index = String(index);
        const icon = element('img', 'result-favicon');
        icon.alt = '';
        icon.loading = 'lazy';
        icon.addEventListener('error', () => { icon.src = chrome.runtime.getURL('assets/default_icon.png'); }, { once: true });
        icon.src = SpotlightUtils.getFaviconUrl(result);
        const details = element('div', 'result-content');
        details.append(element('div', 'result-title', formatted.title),
            element('div', 'result-url', formatted.subtitle));
        item.append(icon, details, element('div', 'result-action', formatted.action));
        fragment.append(item);
    });
    container.replaceChildren(fragment);
}
