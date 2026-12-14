import { isBlankPage } from '../../tabPresentation.js';
import { bindPin, pinKey, PIN_PREFIX } from '../../tabSession.js';
import type { PinnedLink, RuntimeMessageMap, TabSnapshot } from './types';

type SplitViewTab = chrome.tabs.Tab & { splitViewId?: number };

function toSnapshot(tab: chrome.tabs.Tab): TabSnapshot | null {
  if (
    tab.id == null ||
    tab.windowId == null ||
    tab.index == null
  ) {
    return null;
  }
  const url = isBlankPage(tab.url) && tab.pendingUrl
    ? tab.pendingUrl
    : tab.url || 'about:blank';
  const splitViewId = (tab as SplitViewTab).splitViewId;
  return {
    id: tab.id,
    windowId: tab.windowId,
    index: tab.index,
    title: tab.title || '',
    status: tab.status,
    url,
    favIconUrl: tab.favIconUrl,
    splitViewId: typeof splitViewId === 'number' && splitViewId >= 0 ? splitViewId : null,
    active: Boolean(tab.active),
    audible: Boolean(tab.audible),
    muted: Boolean(tab.mutedInfo?.muted),
    discarded: Boolean(tab.discarded),
    incognito: Boolean(tab.incognito),
  };
}

export async function queryCurrentWindowTabs(): Promise<TabSnapshot[]> {
  const tabs = await chrome.tabs.query({ currentWindow: true });
  return tabs.map(toSnapshot).filter((tab): tab is TabSnapshot => Boolean(tab));
}

export async function activateTab(tabId: number): Promise<void> {
  await chrome.tabs.update(tabId, { active: true });
}

export async function duplicateTab(tabId: number): Promise<number | undefined> {
  const copy = await chrome.tabs.duplicate(tabId);
  return copy?.id;
}

export async function resetPinnedTab(tabId: number, url: string): Promise<void> {
  await chrome.tabs.update(tabId, { url, active: true });
}

export async function setTabMuted(tabId: number, muted: boolean): Promise<void> {
  await chrome.tabs.update(tabId, { muted });
}

export async function createTab(url?: string): Promise<TabSnapshot> {
  const tab = await chrome.tabs.create({ url, active: true });
  const snapshot = toSnapshot(tab);
  if (!snapshot) throw new Error('Chrome created a tab without a usable ID or URL');
  return snapshot;
}

export async function closeTabsSafely(tabIds: number[], expectedUrl?: string): Promise<void> {
  if (!tabIds.length) return;
  const tabs = await chrome.tabs.query({ currentWindow: true });
  const requested = new Set(tabIds);
  // A tab can close or move to a different window during the exit animation.
  const closing = tabs.flatMap(tab =>
    tab.id != null && requested.has(tab.id) &&
    (!expectedUrl || (tab.url === expectedUrl && !tab.pendingUrl)) ? [tab.id] : [],
  );
  if (!closing.length) return;
  if (closing.length === tabs.length) {
    await chrome.tabs.create({ windowId: tabs[0].windowId, active: true });
  }
  await chrome.tabs.remove(closing);
}

export function faviconUrl(url: string, size = 32): string {
  const favicon = new URL(chrome.runtime.getURL('/_favicon/'));
  favicon.searchParams.set('pageUrl', url);
  favicon.searchParams.set('size', String(size));
  return favicon.toString();
}

export async function sendRuntimeMessage<K extends keyof RuntimeMessageMap>(
  message: RuntimeMessageMap[K],
): Promise<void> {
  await chrome.runtime.sendMessage(message);
}

export async function bindPinnedTab(tabId: number, item: PinnedLink): Promise<void> {
  await bindPin(tabId, item.id, item.url);
}

export async function unbindPinnedTab(tabId: number): Promise<void> {
  await chrome.storage.session.remove(pinKey(tabId));
}

export interface ChromeTabEventHandlers {
  windowId?: number;
  onChanged: () => void;
  onCreated?: (tab: chrome.tabs.Tab) => void;
}

export function subscribeToChromeTabs({
  windowId,
  onChanged,
  onCreated,
}: ChromeTabEventHandlers): () => void {
  const local = (id?: number) => windowId == null || id == null || id === windowId;
  const created = (tab: chrome.tabs.Tab) => {
    if (!local(tab.windowId)) return;
    onCreated?.(tab);
    onChanged();
  };
  const bindingsChanged = (changes: Record<string, chrome.storage.StorageChange>) => {
    if (Object.keys(changes).some(key => key.startsWith(PIN_PREFIX))) onChanged();
  };
  function listen<T extends unknown[]>(
    event: chrome.events.Event<(...args: T) => void>,
    listener: (...args: T) => void,
  ) {
    event.addListener(listener);
    return () => event.removeListener(listener);
  }
  const cleanups = [
    listen(chrome.storage.session.onChanged, bindingsChanged),
    listen(chrome.tabs.onCreated, created),
    listen(chrome.tabs.onUpdated, (_id, _changes, tab) => { if (local(tab?.windowId)) onChanged(); }),
    listen(chrome.tabs.onRemoved, (_id, info) => { if (local(info?.windowId)) onChanged(); }),
    listen(chrome.tabs.onMoved, (_id, info) => { if (local(info.windowId)) onChanged(); }),
    listen(chrome.tabs.onActivated, info => { if (local(info.windowId)) onChanged(); }),
    listen(chrome.tabs.onAttached, (_id, info) => { if (local(info.newWindowId)) onChanged(); }),
    listen(chrome.tabs.onDetached, (_id, info) => { if (local(info.oldWindowId)) onChanged(); }),
    listen(chrome.tabs.onReplaced, onChanged),
  ];
  return () => cleanups.forEach(unsubscribe => unsubscribe());
}
