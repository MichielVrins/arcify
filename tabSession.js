// Tab IDs are only unique within a browser session. Separate keys let windows
// update their own bindings without overwriting one another's changes.
export const PIN_PREFIX = 'arcify:pin:';
export const pinKey = id => PIN_PREFIX + id;
export const activityKey = id => 'arcify:activity:' + id;
export const sidebarKey = windowId => 'arcify:sidebar:' + windowId;

export async function readPins(tabs) {
    const keys = tabs.map(tab => pinKey(tab.id));
    const stored = await chrome.storage.session.get(keys);
    return Object.fromEntries(tabs.flatMap(({ id }) =>
        stored[pinKey(id)] ? [[id, stored[pinKey(id)]]] : []
    ));
}

export function bindPin(tabId, pinnedItemId, pinnedUrl) {
    return chrome.storage.session.set({ [pinKey(tabId)]: { pinnedItemId, pinnedUrl } });
}

export async function recentTabs(tabs, activeTabId) {
    const visible = tabs.filter(tab => tab.id != null && tab.url && tab.title);
    // Chrome 121+ supplies recency even for tabs opened before the extension.
    const missing = visible.filter(tab => !tab.lastAccessed);
    const fallback = missing.length
        ? await chrome.storage.session.get(missing.map(tab => activityKey(tab.id)))
        : {};
    return visible
        .map(tab => ({ ...tab, lastActivity: tab.lastAccessed || fallback[activityKey(tab.id)] || 0 }))
        .sort((a, b) => Number(b.id === activeTabId) - Number(a.id === activeTabId)
            || b.lastActivity - a.lastActivity);
}

// A folder deletion or URL replacement also affects pins in other windows,
// including windows whose sidebar is currently closed.
export async function syncChangedPins(previous, next) {
    const changed = new Set([...previous.keys()].filter(id => previous.get(id) !== next.get(id)));
    if (!changed.size) return;
    const pins = await readPins(await chrome.tabs.query({}));
    const remove = [];
    const update = {};
    for (const [tabId, pin] of Object.entries(pins)) {
        if (!changed.has(pin.pinnedItemId)) continue;
        const url = next.get(pin.pinnedItemId);
        if (!url) remove.push(pinKey(tabId));
        else if (url !== pin.pinnedUrl) update[pinKey(tabId)] = { ...pin, pinnedUrl: url };
    }
    if (remove.length) await chrome.storage.session.remove(remove);
    if (Object.keys(update).length) await chrome.storage.session.set(update);
}
