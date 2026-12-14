import { embeddedIcon } from './tabPresentation.js';
import { recentTabs } from './tabSession.js';
import { Utils } from './utils.js';
import { Logger } from './logger.js';

const LIMIT = 7;
const RELEASE_TIMEOUT = 3000;
const PREVIEW_DELAY = 120;

function send(tabId, message) {
    // Switching must still work on browser pages and tabs with no content script.
    return chrome.tabs.sendMessage(tabId, message).catch(() => undefined);
}

// One frozen MRU order per held shortcut. Serialize just the Chrome tab changes,
// so fast repeats and release during the first query can't skip or undo a step.
export class RecentSwitcher {
    session = null;
    queue = Promise.resolve();
    previews = new Map();
    nextCapture = 0;

    cycle(step, windowId) {
        if (windowId != null && this.session?.windowId != null && this.session.windowId !== windowId) {
            this.release();
        }
        const session = this.session ??= { windowId, started: Date.now(), token: crypto.randomUUID() };
        clearTimeout(session.timeout);
        session.timeout = setTimeout(() => this.release(), RELEASE_TIMEOUT);
        this.queue = this.queue.then(() => this.advance(session, step)).catch(error => {
            if (this.session === session) this.release();
            Logger.log('Could not switch tab', error);
        });
        return this.queue;
    }

    async advance(session, step) {
        const scope = session.windowId != null ? { windowId: session.windowId } : { currentWindow: true };
        const tabs = await chrome.tabs.query(scope);
        const active = tabs.find(tab => tab.active);
        if (!active) return;
        session.windowId = active.windowId;
        if (!session.ids || !session.ids.includes(active.id)) {
            const recent = await recentTabs(tabs, active.id);
            session.ids = [active.id, ...recent.filter(tab => tab.id !== active.id).map(tab => tab.id)].slice(0, LIMIT);
            session.originalId = active.id;
            if (session.ids.length > 1 && this.session === session) {
                this.capture(active);
            }
        }
        const byId = new Map(tabs.map(tab => [tab.id, tab]));
        session.ids = session.ids.filter(id => byId.has(id));
        if (session.ids.length < 2) {
            if (this.session === session) this.release();
            return;
        }
        const index = session.ids.indexOf(active.id);
        const target = session.ids[(index + step + session.ids.length) % session.ids.length];
        this.hide(session);
        await chrome.tabs.update(target, { active: true });
        if (this.session !== session) return;

        session.target = target;
        session.showTimer = setTimeout(() => {
            if (this.session !== session || session.target !== target) return;
            const items = session.ids.map(id => {
                const tab = byId.get(id);
                const preview = this.previews.get(id);
                return {
                    id, title: tab.title || 'New Tab',
                    domain: host(tab.url),
                    icon: embeddedIcon(tab.favIconUrl) || Utils.getFaviconUrl(tab.url || 'about:blank', '32'),
                    preview: preview?.url === tab.url ? preview?.data : null,
                };
            });
            void send(target, { action: 'showRecentTabs', items, selected: target, token: session.token });
        }, Math.max(0, PREVIEW_DELAY - (Date.now() - session.started)));
    }

    hide(session) {
        clearTimeout(session.showTimer);
        if (session.target != null) {
            void send(session.target, { action: 'hideRecentTabs', token: session.token });
            session.target = null;
        }
    }

    release(windowId, cancel = false) {
        const session = this.session;
        if (!session || (windowId != null && session.windowId != null && windowId !== session.windowId)) return;
        this.session = null;
        clearTimeout(session.timeout);
        this.hide(session);
        if (cancel && session.originalId != null) {
            this.queue = this.queue.then(async () => {
                const tab = await chrome.tabs.get(session.originalId);
                if (tab.windowId === session.windowId) await chrome.tabs.update(tab.id, { active: true });
            }).catch(() => {});
        }
    }

    async capture(tab) {
        if (tab.incognito || !/^https?:/.test(tab.url) || Date.now() < this.nextCapture) return;
        this.nextCapture = Date.now() + 550;
        try {
            // Start the snapshot while the old tab is still selected. Conversion
            // and resizing never block switching. Do not retain full screenshots.
            const jpeg = await chrome.tabs.captureVisibleTab(tab.windowId, { format: 'jpeg', quality: 45 });
            const bitmap = await createImageBitmap(await (await fetch(jpeg)).blob(), { resizeWidth: 360 });
            const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
            canvas.getContext('2d').drawImage(bitmap, 0, 0);
            bitmap.close();
            const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.65 });
            const data = await new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => resolve(reader.result);
                reader.onerror = () => reject(reader.error);
                reader.readAsDataURL(blob);
            });
            const current = await chrome.tabs.get(tab.id);
            if (current.url !== tab.url || current.windowId !== tab.windowId) return;
            this.previews.delete(tab.id);
            this.previews.set(tab.id, { url: tab.url, data });
            if (this.previews.size > LIMIT) this.previews.delete(this.previews.keys().next().value);
        } catch (error) {
            Logger.log('Tab thumbnail unavailable', error);
        }
    }
}

function host(url) {
    try { return new URL(url).hostname; } catch { return ''; }
}
