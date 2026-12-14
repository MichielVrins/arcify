import { Utils } from './utils.js';
import { activityKey, pinKey, sidebarKey } from './tabSession.js';

function protectedTab(tab, session, pinnedUrls) {
    return !tab.url || tab.pendingUrl || tab.incognito || tab.active || tab.audible || tab.pinned ||
        (tab.splitViewId != null && tab.splitViewId >= 0) || session[pinKey(tab.id)] ||
        (!session[sidebarKey(tab.windowId)] && pinnedUrls.has(Utils.getPinnedUrlKey(tab.url)));
}

export async function archiveIdleTabs(idleMinutes) {
    if (!Number.isFinite(idleMinutes) || idleMinutes < 1) return;
    const cutoff = Date.now() - idleMinutes * 60_000;
    const [tabs, sidebar] = await Promise.all([
        chrome.tabs.query({ pinned: false }),
        Utils.getSidebarState()
    ]);
    // On browser startup the sidebar may not yet have recovered its bindings.
    const pinnedUrls = new Set();
    Utils.walkPinnedItems(sidebar.pinnedItems, item => {
        if (item.type === 'link') pinnedUrls.add(Utils.getPinnedUrlKey(item.url));
    });
    const keys = tab => [activityKey(tab.id), pinKey(tab.id), sidebarKey(tab.windowId)];
    const session = await chrome.storage.session.get([...new Set(tabs.flatMap(keys))]);
    const lastActivity = (tab, data) =>
        Math.max(tab.lastAccessed || 0, data[activityKey(tab.id)] || 0);

    const candidates = [];
    const seen = {};
    for (const tab of tabs) {
        if (tab.incognito || tab.id == null) continue;
        const last = lastActivity(tab, session);
        if (!last || tab.active || tab.audible) {
            // Unknown age (e.g. a new background tab) gets a full idle period.
            seen[activityKey(tab.id)] = Date.now();
        } else if (last < cutoff && !protectedTab(tab, session, pinnedUrls)) {
            candidates.push(tab);
        }
    }
    if (Object.keys(seen).length) await chrome.storage.session.set(seen);

    for (const candidate of candidates) {
        // Earlier archive writes may have taken time. Recheck before closing.
        const [tab, current] = await Promise.all([
            chrome.tabs.get(candidate.id).catch(() => null),
            chrome.storage.session.get(keys(candidate))
        ]);
        if (!tab || tab.url !== candidate.url || tab.windowId !== candidate.windowId ||
            protectedTab(tab, current, pinnedUrls) ||
            lastActivity(tab, current) >= cutoff) continue;
        await Utils.addArchivedTab({ url: tab.url, name: tab.title || tab.url });
        await chrome.tabs.remove(tab.id);
    }
}
