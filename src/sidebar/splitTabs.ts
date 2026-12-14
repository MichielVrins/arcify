import type { TabRowViewModel } from './types';

// Chrome can pair tabs that aren't adjacent in the user's sidebar order.
// Rendering and "Close Tabs Below" must agree on which tabs share a row.
export function groupSplitTabs<T>(tabs: T[], splitId: (tab: T) => number | null): T[][] {
  const groups: T[][] = [];
  const pairs = new Map<number, T[]>();
  for (const tab of tabs) {
    const id = splitId(tab);
    const pair = id == null ? undefined : pairs.get(id);
    if (pair?.length === 1) {
      pair.push(tab);
    } else {
      const group = [tab];
      groups.push(group);
      if (id != null) pairs.set(id, group);
    }
  }
  return groups;
}

export function tabsBelow(tabs: TabRowViewModel[], tabId: number): TabRowViewModel[] {
  const groups = groupSplitTabs(tabs, tab => tab.splitViewId);
  const index = groups.findIndex(group => group.some(tab => tab.tabId === tabId));
  return index < 0 ? [] : groups.slice(index + 1).flat();
}
