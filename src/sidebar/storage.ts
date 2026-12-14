import { sidebarKey } from '../../tabSession.js';
import type { DurableSidebarState, PinnedItem, SidebarSession } from './types';

const SIDEBAR_KEY = 'sidebarState';

function normalizeItem(raw: unknown): PinnedItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;
  const id = typeof item.id === 'string' ? item.id : crypto.randomUUID();
  const title = typeof item.title === 'string' && item.title ? item.title : 'Untitled';
  if (item.type === 'folder') {
    return {
      id,
      type: 'folder',
      title,
      children: Array.isArray(item.children)
        ? item.children.map(normalizeItem).filter((child): child is PinnedItem => Boolean(child))
        : [],
    };
  }
  return {
    id,
    type: 'link',
    title,
    url: typeof item.url === 'string' ? item.url : '',
    customTitle:
      typeof item.customTitle === 'boolean' ? item.customTitle : true,
    placement: item.placement === 'favorite' ? 'favorite' : 'sidebar',
  };
}

export function defaultDurableState(): DurableSidebarState {
  return { version: 2, pinnedItems: [] };
}

export async function loadDurableState(): Promise<DurableSidebarState> {
  const stored = await chrome.storage.local.get(SIDEBAR_KEY);
  return normalizeDurableState(stored[SIDEBAR_KEY]);
}

export function normalizeDurableState(raw: unknown): DurableSidebarState {
  if (!raw || typeof raw !== 'object' || !('pinnedItems' in raw)) return defaultDurableState();
  return {
    version: 2,
    pinnedItems: Array.isArray(raw.pinnedItems)
      ? raw.pinnedItems.map(normalizeItem).filter((item): item is PinnedItem => Boolean(item))
      : [],
  };
}

// Every sidebar shares the same pin tree. Apply each edit to the latest tree
// under an extension-origin lock, including edits delayed by close animations.
export async function editPinnedItems(edit: (items: PinnedItem[]) => PinnedItem[]): Promise<void> {
  await navigator.locks.request(SIDEBAR_KEY, async () => {
    const current = await loadDurableState();
    const pinnedItems = edit(current.pinnedItems);
    if (pinnedItems === current.pinnedItems) return;
    await chrome.storage.local.set({ [SIDEBAR_KEY]: { ...current, pinnedItems } });
  });
}

export async function loadSession(windowId: number): Promise<SidebarSession | undefined> {
  const key = sidebarKey(windowId);
  return (await chrome.storage.session.get(key))[key] as SidebarSession | undefined;
}

export async function saveSession(windowId: number, session: SidebarSession): Promise<void> {
  await chrome.storage.session.set({ [sidebarKey(windowId)]: session });
}
