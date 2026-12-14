import assert from 'node:assert/strict';
import { test } from 'node:test';
import { archiveIdleTabs } from '../autoArchive.js';
import { activityKey, bindPin, pinKey, recentTabs, sidebarKey, syncChangedPins } from '../tabSession.js';
import { BackgroundDataProvider } from '../spotlight/shared/data-providers/background-data-provider.js';
import { Utils } from '../utils.js';

function storage(data = {}) {
  return {
    data,
    async get(keys) {
      return Object.fromEntries([keys].flat().map(key => [key, structuredClone(data[key])]));
    },
    async set(values) { Object.assign(data, structuredClone(values)); },
    async remove(keys) { for (const key of [keys].flat()) delete data[key]; },
  };
}

function mockChrome(tabs) {
  const removed = [];
  globalThis.chrome = {
    storage: {
      local: storage(), session: storage(), sync: { get: async defaults => defaults },
      onChanged: { addListener() {} },
    },
    tabs: {
      query: async () => structuredClone(tabs),
      get: async id => tabs.find(tab => tab.id === id),
      remove: async id => removed.push(id),
    },
  };
  return removed;
}

// Node 20 doesn't expose the browser's Web Locks API.
if (!globalThis.navigator?.locks) {
  if (!globalThis.navigator) globalThis.navigator = {};
  globalThis.navigator.locks = { request: (_key, callback) => callback() };
}

test('native recency outranks activity bookkeeping, with a fallback on older browsers', async () => {
  mockChrome([]);
  await chrome.storage.session.set({ [activityKey(1)]: 100, [activityKey(3)]: 8 });
  const tabs = [1, 2, 3].map(id => ({
    id, url: 'https://work.test/', title: 'work', lastAccessed: [0, 1, 10, undefined][id],
  }));
  assert.deepEqual((await recentTabs(tabs)).map(tab => tab.id), [2, 3, 1]);
  assert.deepEqual((await recentTabs(tabs, 1)).map(tab => tab.id), [1, 2, 3]);
});

test('removing a folder releases its bindings across windows and updates changed URLs only', async () => {
  mockChrome([{ id: 1 }, { id: 2 }, { id: 3 }]);
  await Promise.all([bindPin(1, 'a', 'one'), bindPin(2, 'b', 'two'), bindPin(3, 'c', 'three')]);
  await syncChangedPins(new Map([['a', 'one'], ['b', 'two']]), new Map([['b', 'new']]));
  assert.deepEqual(chrome.storage.session.data, {
    [pinKey(2)]: { pinnedItemId: 'b', pinnedUrl: 'new' },
    [pinKey(3)]: { pinnedItemId: 'c', pinnedUrl: 'three' },
  });
});

test('auto-archive protects live and restored pins, active, audible, split, private and new tabs', async () => {
  const old = Date.now() - 3_600_000;
  const tabs = [
    { active: true }, { audible: true }, { incognito: true }, { splitViewId: 0 },
    { lastAccessed: 0 }, { pinned: true }, { pendingUrl: 'https://new.test/' },
    { url: 'https://pin.test/?fragment=2' }, { url: 'https://away.test/' },
    { lastAccessed: Date.now() }, {}, {},
  ].map((props, id) => ({ id, url: 'https://test.test/' + id, lastAccessed: old, ...props }));
  const removed = mockChrome(tabs);
  await chrome.storage.local.set({ sidebarState: { pinnedItems: [
    { type: 'folder', children: [{ id: 'a', type: 'link', url: 'https://pin.test/' }] },
  ] } });
  await bindPin(8, 'b', 'https://original.test/');
  await chrome.storage.session.set({ [activityKey(10)]: Date.now() });
  await archiveIdleTabs(10);
  assert.deepEqual(removed, [11]);
  assert.ok(chrome.storage.session.data[activityKey(4)] > old);
  assert.deepEqual((await Utils.getArchivedTabs()).map(tab => tab.url), [tabs[11].url]);
});

test('auto-archive rechecks a tab that became active or changed URL during the scan', async () => {
  const removed = mockChrome([1, 2].map(id => ({ id, lastAccessed: 1, url: 'https://test.test/' })));
  chrome.tabs.get = async id => id === 1
    ? { id, active: true, url: 'https://test.test/' }
    : { id, url: 'https://different.test/' };
  await archiveIdleTabs(5);
  assert.deepEqual(removed, []);
  assert.deepEqual(await Utils.getArchivedTabs(), []);
});

test('Spotlight and auto-archive keep an ordinary duplicate separate from its pin', async () => {
  const url = 'https://work.test/';
  const removed = mockChrome([{ id: 1, windowId: 7, lastAccessed: 1, url }]);
  await chrome.storage.local.set({ sidebarState: { pinnedItems: [
    { type: 'link', title: 'work', id: 'a', url },
  ] } });
  await chrome.storage.session.set({ [sidebarKey(7)]: { temporaryTabOrder: [1] } });
  const provider = new BackgroundDataProvider();
  const [pin] = await provider.getPinnedTabsData();
  assert.equal(pin.isActive, false);
  await archiveIdleTabs(10);
  assert.deepEqual(removed, [1]);
});

test('restoring an archive entry retains newer entries and only removes it after creation', async () => {
  mockChrome([]);
  const entry = { name: 'A', url: 'https://a.test/' };
  await Utils.addArchivedTab(entry);
  await Utils.addArchivedTab({ name: 'B', url: 'https://b.test/' });
  chrome.tabs.create = async () => { throw new Error('Failed to open'); };
  await assert.rejects(Utils.restoreArchivedTab(entry), /Failed to open/);
  assert.equal((await Utils.getArchivedTabs()).length, 2);
  chrome.tabs.create = async props => props;
  await Utils.restoreArchivedTab(entry);
  assert.deepEqual((await Utils.getArchivedTabs()).map(tab => tab.name), ['B']);
});

test('a stale archive popup cannot reopen a consumed or replaced entry', async () => {
  mockChrome([]);
  const entry = { name: 'Docs', url: 'https://work.test/', archivedAt: 1 };
  const created = [];
  chrome.tabs.create = async tab => created.push(tab);
  await Utils.saveArchivedTabs([entry]);
  await Utils.restoreArchivedTab(entry);
  await assert.rejects(Utils.restoreArchivedTab(entry), /changed/);
  await Utils.addArchivedTab(entry);
  await assert.rejects(Utils.restoreArchivedTab(entry), /changed/);
  assert.equal(created.length, 1);
  assert.equal((await Utils.getArchivedTabs()).length, 1);
});
