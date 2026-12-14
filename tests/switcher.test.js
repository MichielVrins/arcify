import test from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { RecentSwitcher } from '../recentSwitcher.js';

function setup(t) {
  const tabs = [1, 2, 3, 4].map(id => ({
    id, title: 'Tab ' + id, url: 'https://work.test/' + id, windowId: 7,
    active: id === 1, lastAccessed: 100 - id,
  }));
  const switches = [];
  const overlays = [];
  globalThis.chrome = {
    runtime: { getURL: path => 'chrome-extension://arcify/' + path },
    tabs: {
      query: async () => structuredClone(tabs),
      get: async id => tabs.find(tab => tab.id === id),
      captureVisibleTab: async () => { throw new Error('restricted'); },
      update: async id => {
        for (const tab of tabs) tab.active = tab.id === id;
        tabs.find(tab => tab.active).lastAccessed = 101 + switches.length;
        switches.push(id);
      },
      sendMessage: async (id, message) => {
        if (message.action === 'showRecentTabs') overlays.push([id, message]);
        throw new Error('Cannot reach a restricted tab');
      },
    },
  };
  const switcher = new RecentSwitcher();
  t.after(() => switcher.release());
  return { switcher, switches, overlays, tabs };
}

test('repeating and reversing use the original order even if release happens mid-query', async t => {
  const { switcher, switches, overlays } = setup(t);
  const steps = [1, 1, 1, -1].map(step => switcher.cycle(step, 7));
  switcher.release(7);
  await Promise.all(steps);
  assert.deepEqual(switches, [2, 3, 4, 3]);
  assert.equal(switcher.session, null);
  assert.deepEqual(overlays, []);
  await switcher.cycle(1, 7);
  assert.equal(switches.at(-1), 4);
});

test('removed tabs are skipped, reverse wraps, Escape returns to the original tab', async t => {
  const { switcher, switches, tabs } = setup(t);
  await switcher.cycle(-1, 7);
  tabs.splice(2, 1);
  switcher.release(8);
  await switcher.cycle(-1, 7);
  switcher.release(7, true);
  await switcher.queue;
  assert.deepEqual(switches, [4, 2, 1]);
});

test('an unavailable overlay cannot block activation or expose full navigation paths', async t => {
  const { switcher, switches, overlays } = setup(t);
  await switcher.cycle(1, 7);
  await wait(150);
  assert.equal(overlays.length, 1);
  assert.equal(overlays[0][0], 2);
  assert.equal(overlays[0][1].items[0].domain, 'work.test');
  assert.equal(overlays[0][1].items[0].url, undefined);
  assert.match(overlays[0][1].items[0].icon, /^chrome-extension:/);
  await switcher.cycle(1, 7);
  assert.deepEqual(switches, [2, 3]);
});
