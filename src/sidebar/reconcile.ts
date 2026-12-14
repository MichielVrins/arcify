import { Utils } from '../../utils.js';
import { flattenPinnedLinks } from './tree';
import type {
  DurableSidebarState,
  RuntimeSidebarState,
  TabSnapshot,
} from './types';

const urlKey = Utils.getPinnedUrlKey;

export function reconcileTabs(
  durable: DurableSidebarState,
  tabs: TabSnapshot[],
  bindings: Record<number, string>,
  allowUrlRecovery = true,
): Pick<RuntimeSidebarState, 'tabIdByItemId' | 'itemIdByTabId'> {
  const links = flattenPinnedLinks(durable.pinnedItems);
  const validItemIds = new Set(links.map(link => link.id));
  const claimedTabs = new Set<number>();
  const claimedItems = new Set<string>();
  const tabIdByItemId: Record<string, number> = {};
  const itemIdByTabId: Record<number, string> = {};

  for (const tab of tabs) {
    const itemId = bindings[tab.id];
    if (
      !itemId ||
      !validItemIds.has(itemId) ||
      claimedTabs.has(tab.id) ||
      claimedItems.has(itemId)
    ) {
      continue;
    }
    tabIdByItemId[itemId] = tab.id;
    itemIdByTabId[tab.id] = itemId;
    claimedTabs.add(tab.id);
    claimedItems.add(itemId);
  }

  if (!allowUrlRecovery) {
    return { tabIdByItemId, itemIdByTabId };
  }

  // Reserve exact matches before ignoring query/hash changes. A normalized
  // match must be unambiguous in both directions (e.g. two saved searches).
  for (const key of [(url: string) => url, urlKey]) {
    const unclaimed = links.filter(item => !claimedItems.has(item.id));
    const uniqueTabs = new Map<string, TabSnapshot | null>();
    for (const tab of tabs) {
      if (claimedTabs.has(tab.id)) continue;
      const url = key(tab.url);
      uniqueTabs.set(url, uniqueTabs.has(url) ? null : tab);
    }
    const counts = new Map<string, number>();
    for (const item of unclaimed) {
      const url = key(item.url);
      counts.set(url, (counts.get(url) || 0) + 1);
    }
    for (const item of unclaimed) {
      const url = key(item.url);
      const tab = uniqueTabs.get(url);
      if (!tab || counts.get(url) !== 1) continue;
      tabIdByItemId[item.id] = tab.id;
      itemIdByTabId[tab.id] = item.id;
      claimedTabs.add(tab.id);
      claimedItems.add(item.id);
    }
  }

  return { tabIdByItemId, itemIdByTabId };
}

export function isNavigatedAway(currentUrl: string, pinnedUrl: string): boolean {
  return urlKey(currentUrl) !== urlKey(pinnedUrl);
}
