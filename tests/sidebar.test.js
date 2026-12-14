import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createServer } from 'vite';

// Use the project's TS/JSX transform on Node 20 as well as newer versions.
const vite = await createServer({
  configFile: false,
  server: { middlewareMode: true, ws: false, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
});
const { initialState, reducer } = await vite.ssrLoadModule('/src/sidebar/state.tsx');
const { reconcileTabs, isNavigatedAway } = await vite.ssrLoadModule('/src/sidebar/reconcile.ts');
const gateway = await vite.ssrLoadModule('/src/sidebar/chromeGateway.ts');
const { tabsBelow } = await vite.ssrLoadModule('/src/sidebar/splitTabs.ts');
const { editPinnedItems } = await vite.ssrLoadModule('/src/sidebar/storage.ts');
const { movePinnedItem, removePinnedItem, updatePinnedItem } = await vite.ssrLoadModule('/src/sidebar/tree.ts');
await vite.close();

const link = (id, url) => ({ id, url, type: 'link' });
const durable = {
  pinnedItems: [link('a', 'https://work.test/?id=a'), link('b', 'https://work.test/?id=b')],
};

test('a live binding follows its tab through navigation, even with an exact duplicate', () => {
  const tabs = [{ id: 8, url: durable.pinnedItems[0].url }, { id: 9, url: 'https://work.test/mail' }];
  const result = reconcileTabs(durable, tabs, { 9: 'a' }, false);
  assert.deepEqual(result.itemIdByTabId, { 9: 'a' });
  assert.deepEqual(result.tabIdByItemId, { a: 9 });
  assert.deepEqual(reconcileTabs(durable, tabs.slice(0, 1), {}, false).itemIdByTabId, {});
});

test('URL recovery reserves exact matches and skips ambiguous pins and tabs', () => {
  const b = { id: 2, url: durable.pinnedItems[1].url };
  assert.deepEqual(reconcileTabs(durable, [b], {}).tabIdByItemId, { b: 2 });
  assert.deepEqual(reconcileTabs(durable, [b, { ...b, id: 3 }], {}).itemIdByTabId, {});
  assert.deepEqual(reconcileTabs(durable, [{ id: 3, url: 'https://work.test/' }], {}).itemIdByTabId, {});
  assert.equal(isNavigatedAway('https://work.test/#section', 'https://work.test/?x=1'), false);
  assert.equal(isNavigatedAway('chrome://settings/', 'chrome://history/'), true);
});

function initialize(ids, session) {
  return reducer(initialState, {
    type: 'initialized', tabs: ids.map(id => ({ id })), session, durable,
    itemIdByTabId: {}, tabIdByItemId: {}, newTabPosition: 'top',
  });
}

test('reopening a window restores order, folders and live names and respects new-tab position', () => {
  const state = initialize([6, 1, 5, 2], {
    temporaryTabOrder: [2, 4, 1], temporaryTitles: { 4: 'gone', 1: 'work' },
    expandedFolderIds: ['folder'],
  });
  assert.deepEqual(state.runtime.temporaryTabOrder, [5, 6, 2, 1]);
  assert.deepEqual(state.runtime.temporaryTitles, { 1: 'work' });
  assert.deepEqual(state.runtime.expandedFolderIds, ['folder']);
  assert.deepEqual(initialize([4, 2, 3]).runtime.temporaryTabOrder, [4, 2, 3]);
});

test('a duplicate goes immediately after its source regardless of onCreated timing', () => {
  for (const ids of [[1, 2], [3, 1, 2]]) {
    const next = reducer(initialize(ids), { type: 'placeDuplicate', tabId: 3, sourceId: 1 });
    assert.deepEqual(next.runtime.temporaryTabOrder, [1, 3, 2]);
  }
  const gone = reducer(initialize([3, 2]), { type: 'placeDuplicate', tabId: 3, sourceId: 1 });
  assert.deepEqual(gone.runtime.temporaryTabOrder, [3, 2]);
});

test('native actions target stable tab IDs and muting does not activate the tab', async () => {
  const calls = [];
  globalThis.chrome = { tabs: {
    update: async (...args) => calls.push(args),
    duplicate: async id => ({ id: id + 1 }),
  } };
  await gateway.activateTab(9);
  await gateway.setTabMuted(7, true);
  await gateway.resetPinnedTab(3, 'https://work.test/');
  assert.equal(await gateway.duplicateTab(9), 10);
  assert.deepEqual(calls, [
    [9, { active: true }], [7, { muted: true }], [3, { active: true, url: 'https://work.test/' }],
  ]);
});

test('bulk close leaves moved tabs alone and creates a replacement before the final close', async () => {
  const calls = [];
  globalThis.chrome = { tabs: {
    query: async () => [{ id: 2, windowId: 8 }],
    create: async options => calls.push(options),
    remove: async ids => calls.push(ids),
  } };
  await gateway.closeTabsSafely([1]);
  assert.deepEqual(calls, []);
  await gateway.closeTabsSafely([1, 2]);
  assert.deepEqual(calls, [{ windowId: 8, active: true }, [2]]);
});

test('Close Tabs Below uses visible rows and never closes the other half of a split', () => {
  const tabs = [6, null, 6, null].map((splitViewId, tabId) => ({ tabId, splitViewId }));
  for (const id of [0, 2]) {
    assert.deepEqual(tabsBelow(tabs, id).map(row => row.tabId), [1, 3]);
  }
  assert.deepEqual(tabsBelow(tabs, 1).map(row => row.tabId), [3]);
  assert.deepEqual(tabsBelow(tabs, 99), []);
});

test('overlapping pin edits from two panels compose against the latest saved tree', async t => {
  let stored = structuredClone(durable);
  let queue = Promise.resolve();
  const locks = { request: (key, operation) => {
    assert.equal(key, 'sidebarState');
    queue = queue.catch(() => {}).then(operation);
    return queue;
  } };
  const nav = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', { value: { locks }, configurable: true });
  t.after(() => {
    if (nav) Object.defineProperty(globalThis, 'navigator', nav);
    else delete globalThis.navigator;
  });
  globalThis.chrome = { storage: { local: {
    get: async () => ({ sidebarState: structuredClone(stored) }),
    set: async ({ sidebarState }) => { stored = sidebarState; },
  } } };
  await Promise.all([
    editPinnedItems(items => removePinnedItem(items, 'a').items),
    editPinnedItems(items => updatePinnedItem(items, 'b', item => ({ ...item, title: 'Edited' }))),
  ]);
  assert.deepEqual(stored.pinnedItems.map(item => item.title), ['Edited']);
  await assert.rejects(editPinnedItems(items => movePinnedItem(items, 'b', 'gone', 0, 'sidebar')));
  assert.equal(stored.pinnedItems[0].id, 'b');
  stored = structuredClone(durable);
  await Promise.all(['a', 'b'].map(id => editPinnedItems(items => removePinnedItem(items, id).items)));
  assert.deepEqual(stored.pinnedItems, []);
});

test('tab listeners ignore bursts from other windows and clean up on unmount', () => {
  const handlers = {};
  const event = name => ({
    addListener: fn => { handlers[name] = fn; },
    removeListener: fn => { assert.equal(handlers[name], fn); delete handlers[name]; },
  });
  globalThis.chrome = {
    storage: { session: { onChanged: event('bindings') } },
    tabs: Object.fromEntries(['Created', 'Updated', 'Removed', 'Moved', 'Activated', 'Attached', 'Detached', 'Replaced']
      .map(name => ['on' + name, event(name)])),
  };
  let refreshes = 0;
  const created = [];
  const unsubscribe = gateway.subscribeToChromeTabs({
    windowId: 7, onChanged: () => refreshes++, onCreated: tab => created.push(tab.id),
  });
  for (const windowId of [5, 7]) {
    const tab = { id: windowId + 1, windowId };
    handlers.Created(tab);
    handlers.Updated(tab.id, { favIconUrl: '' }, tab);
    handlers.Activated(tab);
    handlers.Attached(tab.id, { newWindowId: windowId });
    handlers.Detached(tab.id, { oldWindowId: windowId });
  }
  assert.equal(refreshes, 5);
  assert.deepEqual(created, [8]);
  unsubscribe();
  assert.deepEqual(handlers, {});
});
