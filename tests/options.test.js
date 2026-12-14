import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { setImmediate as tick } from 'node:timers/promises';
import { parseHTML } from 'linkedom';

test('settings save one field, validate idle time, reset the color and display actual shortcuts', async t => {
  const { window } = parseHTML(await readFile(new URL('../options.html', import.meta.url), 'utf8'));
  globalThis.window = window;
  globalThis.document = window.document;
  const byId = id => document.getElementById(id);
  // linkedom currently exposes a read-only select and no constraint validation.
  Object.defineProperty(byId('newTabPosition'), 'value', { writable: true });
  const interval = byId('autoArchiveIdleMinutes');
  interval.reportValidity = () => interval.valueAsNumber > 0;
  const writes = [];
  const removed = [];
  const opened = [];
  globalThis.chrome = {
    commands: { getAll: async () => [
      { name: 'copyCurrentUrl', description: 'Copy URL', shortcut: 'Ctrl+Shift+C' },
      { name: 'editCurrentUrl', description: 'Edit', shortcut: '' },
    ] },
    tabs: { create: async ({ url }) => opened.push(url) },
    storage: { sync: { get: async defaults => defaults, set: async v => writes.push(v),
      remove: async k => removed.push(k) } },
  };
  const timeout = globalThis.setTimeout;
  globalThis.setTimeout = (...args) => timeout(...args).unref();
  t.after(() => { globalThis.setTimeout = timeout; });
  await import('../options.js');
  document.dispatchEvent(new window.Event('DOMContentLoaded'));
  await tick();
  assert.equal(interval.disabled, true);
  assert.equal(byId('googleSuggestions').checked, false);
  const change = id => byId(id).dispatchEvent(new window.Event('change'));
  byId('autoArchiveEnabled').checked = true;
  change('autoArchiveEnabled');
  assert.equal(interval.disabled, false);
  interval.valueAsNumber = -1;
  change('autoArchiveIdleMinutes');
  interval.valueAsNumber = 15;
  change('autoArchiveIdleMinutes');
  byId('resetSidebarSurfaceColor').click();
  assert.deepEqual(writes, [{ autoArchiveEnabled: true }, { autoArchiveIdleMinutes: 15 }]);
  assert.deepEqual(removed, ['sidebarSurfaceColor']);
  assert.match(byId('shortcutList').textContent, /Ctrl\+Shift\+C/);
  assert.match(byId('shortcutList').textContent, /Unassigned/);
  byId('editShortcuts').click();
  assert.deepEqual(opened, ['chrome://extensions/shortcuts']);
});
