// A newly created tab can report an empty title, "New Tab", a provisional
// URL, or the new-tab page while the requested document is still loading.
export function isBlankPage(url) {
    return !url || /^(?:about:blank|(?:chrome|edge|brave):\/\/newtab\/?)(?:[#?].*)?$/i.test(url);
}

export function pinnedPresentation(item, tab) {
    if (!tab || (isBlankPage(tab.url) && !isBlankPage(item.url))) {
        return { title: item.title, url: item.url };
    }
    const title = tab.title?.trim();
    const provisional = tab.status === 'loading' || !title || /^new tab$/i.test(title) ||
        title === tab.url || title === tab.url.replace(/^https?:\/\//i, '').replace(/\/$/, '');
    return {
        title: item.customTitle || provisional ? item.title : title,
        url: tab.url,
    };
}

// Never persist page-provided icon URLs. In particular, unread indicators are
// often generated as a fresh data URL and don't reach Chrome's favicon cache.
export function liveIconUrl(value) {
    if (!value || typeof value !== 'string') return undefined;
    if (/^data:image\/(?:png|gif|webp|jpeg|svg\+xml|x-icon|vnd\.microsoft\.icon)[;,]/i.test(value)) return value;
    if (/^https?:\/\//i.test(value)) return value;
    return undefined;
}

// An overlay belongs to the webpage. Never have it fetch another tab's remote
// icon directly or send large embedded images across the messaging boundary.
export function embeddedIcon(value) {
    return value?.length <= 64 * 1024 && /^data:/i.test(value) ? liveIconUrl(value) : undefined;
}
