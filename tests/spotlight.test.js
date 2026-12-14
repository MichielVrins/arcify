import assert from 'node:assert/strict';
import test from 'node:test';
import { setImmediate as tick } from 'node:timers/promises';
import { parseHTML } from 'linkedom';
import { SpotlightUtils } from '../spotlight/shared/ui-utilities.js';
import { SearchEngine } from '../spotlight/shared/search-engine.js';
import { autocomplete } from '../spotlight/shared/data-providers/autocomplete-provider.js';
import { BackgroundDataProvider } from '../spotlight/shared/data-providers/background-data-provider.js';
import { combineResults } from '../spotlight/shared/shared-component-logic.js';
import { mountSpotlightController } from '../spotlight/shared/spotlight-controller.js';
import { sidebarKey } from '../tabSession.js';

test('URL input handles ports, paths, local services, and international domains', () => {
  for (const [input, url] of [
    ['localhost:3000/dashboard', 'http://localhost:3000/dashboard'],
    ['localhost:443', 'http://localhost:443/'],
    ['127.0.0.1:3100', 'http://127.0.0.1:3100/'],
    ['[::1]:8080', 'http://[::1]:8080/'],
    ['chrome://settings', 'chrome://settings'],
    ['my.site.nl/a?x=Y#item', 'https://my.site.nl/a?x=Y#item'],
    ['https://localhost:9000', 'https://localhost:9000/'],
    ['bücher.de', 'https://xn--bcher-kva.de/'],
    ['what time is it?', null], ['in:work', null], ['42', null], ['127.0.0.999', null],
    ['name@example.com', null], ['localhost:65536', null],
  ]) assert.equal(SpotlightUtils.address(input), url, input);
});

test('remote suggestions require opt-in and skip private windows, addresses and emails', async t => {
  const calls = [];
  let enabled = false;
  globalThis.chrome = { storage: { sync: { get: async () => ({ googleSuggestions: enabled }) } } };
  t.mock.method(globalThis, 'fetch', async url => {
    calls.push(url);
    return { ok: true, json: async () => ['', ['work week']] };
  });
  await autocomplete('private meeting');
  enabled = true;
  await autocomplete('private meeting', true);
  await autocomplete('work.test/a');
  await autocomplete('name@example.com');
  await autocomplete('localhost:8080');
  assert.equal(calls.length, 0);
  const [result] = await autocomplete('work');
  assert.equal(calls.length, 1);
  assert.equal(result.metadata.query, 'work week');
  assert.equal(result.url, '');
});

test('Spotlight shows recent tabs, distinct duplicates, local renames and no incognito leaks', async () => {
  const tabs = [1, 2, 3, 4].map(id => ({
    id, windowId: 7, incognito: id === 4, title: 'Docs', url: 'https://work.test/', lastAccessed: id,
  }));
  tabs[1].favIconUrl = 'data:image/png;base64,live';
  tabs[2].favIconUrl = 'https://work.test/icon.png';
  const sessions = { [sidebarKey(7)]: { temporaryTitles: { 2: 'Team' } } };
  globalThis.chrome = {
    storage: { local: { get: async () => ({}) }, session: { get: async () => sessions } },
    tabs: { query: async () => tabs }, bookmarks: { search: async () => [] },
    history: { search: async () => [] }, topSites: { get: async () => [] },
  };
  const provider = new BackgroundDataProvider();
  const results = await provider.getSpotlightSuggestions('', { id: 1, windowId: 7 });
  assert.deepEqual(results.map(r => [r.title, r.metadata.tabId]), [['Docs', 3], ['Team', 2]]);
  const [alias] = await provider.getSpotlightSuggestions('team', { id: 1 });
  assert.equal(alias.metadata.tabId, 2);
  assert.equal(alias.favicon, tabs[1].favIconUrl);
  assert.equal(results[0].favicon, null);
  const url = SpotlightUtils.generateInstantSuggestion('work.test');
  assert.equal(combineResults(url, results).length, 2);
  const sub = SpotlightUtils.generateInstantSuggestion('work.test/Other');
  assert.equal(combineResults(sub, results)[0], sub);
});

test('search uses the sender tab and browser provider, including a Google completion', async () => {
  const calls = [];
  globalThis.chrome = { search: { query: async params => calls.push(params) } };
  const engine = new SearchEngine({});
  await engine.handleResultAction({ type: 'autocomplete-suggestion', metadata: { query: 'example' } },
    'current-tab', { id: 7 });
  await engine.handleResultAction({ type: 'search-query', metadata: { query: 'more' } },
    'new-tab', { id: 7 });
  assert.deepEqual(calls, [{ text: 'example', tabId: 7 }, { text: 'more', disposition: 'NEW_TAB' }]);
});

test('switching from an untouched new tab closes only the empty originating tab', async () => {
  const closed = [];
  const source = { id: 1, windowId: 8, disposable: true, newTab: true };
  const target = { type: 'open-tab', metadata: { tabId: 2 } };
  const current = { ...source, url: 'chrome://newtab/' };
  globalThis.chrome = {
    runtime: { getURL: path => 'chrome-extension://example/' + path },
    tabs: {
      update: async () => ({ id: 2, windowId: 8 }), get: async () => current,
      remove: async id => closed.push(id),
    },
  };
  const engine = new SearchEngine({});
  await engine.handleResultAction(target, 'current-tab', source);
  await engine.handleResultAction(target, 'new-tab', source);
  await engine.handleResultAction(target, 'current-tab', { ...source, disposable: false });
  current.url = 'https://work.test/';
  await engine.handleResultAction(target, 'current-tab', source);
  assert.deepEqual(closed, [1]);
});

test('rapid typing drops stale results, preserves IME Enter and supports reverse Tab', async () => {
  const { window } = parseHTML('<html><body><main></main></body></html>');
  globalThis.document = window.document;
  globalThis.window = window;
  window.history = { length: 1 };
  window.HTMLElement.prototype.scrollIntoView = () => {};
  window.HTMLInputElement.prototype.select = () => {};
  const requests = new Map();
  const actions = [];
  globalThis.chrome = { runtime: {
    getURL: path => 'chrome-extension://example/' + path,
    async sendMessage(message) {
      if (message.action === 'getSpotlightSuggestions') {
        return new Promise(resolve => requests.set(message.query, results => resolve({ success: true, results })));
      }
      if (message.action === 'spotlightHandleResult') actions.push(message.result);
      return { success: true };
    },
  } };
  const root = document.querySelector('main');
  const controller = mountSpotlightController({ root, mode: 'new-tab' });
  const input = root.querySelector('input');
  const type = value => { input.value = value; input.dispatchEvent(new window.Event('input')); };
  const press = (key, props) => input.dispatchEvent(Object.assign(new window.Event('keydown'), { key, ...props }));
  type('one');
  requests.get('one')([{ type: 'open-tab', title: 'Old', score: 120 }]);
  await tick();
  assert.match(root.textContent, /Old/);
  type('two');
  assert.doesNotMatch(root.textContent, /Old/);
  type('three');
  requests.get('three')([{ type: 'open-tab', title: 'Current', score: 120 }]);
  requests.get('two')([{ type: 'open-tab', title: 'Stale', score: 120 }]);
  await tick();
  assert.match(root.textContent, /Current/);
  assert.doesNotMatch(root.textContent, /Stale/);
  press('Enter', { isComposing: true });
  assert.equal(actions.length, 0);
  press('Tab', { shiftKey: true });
  assert.equal(input.getAttribute('aria-activedescendant'), 'arcify-result-1');
  press('Enter');
  press('Enter');
  assert.deepEqual(actions.map(action => action.metadata.query), ['three']);
  controller.dispose();
});
