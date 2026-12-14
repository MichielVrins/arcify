import test from 'node:test';
import assert from 'node:assert/strict';
import { parseHTML } from 'linkedom';
import { createServer } from 'vite';
import { act, createElement } from 'react';
import { pinnedPresentation } from '../tabPresentation.js';

const pin = { title: 'WhatsApp', url: 'https://web.whatsapp.com/', customTitle: false };

test('an unopened pin never borrows the provisional title or new-tab address', () => {
  for (const tab of [
    null, { url: 'chrome://newtab/', title: 'New Tab' }, { url: 'about:blank', title: 'Nieuwe tabblad' },
    { url: pin.url, title: '' }, { url: pin.url, title: 'New Tab', status: 'complete' },
    { url: pin.url, title: 'web.whatsapp.com', status: 'loading' },
    { url: pin.url, title: pin.url, status: 'complete' },
  ]) {
    assert.deepEqual(pinnedPresentation(pin, tab), { title: pin.title, url: pin.url });
  }
  const live = { title: '(4) WhatsApp', url: pin.url, status: 'complete' };
  assert.equal(pinnedPresentation(pin, live).title, live.title);
  assert.equal(pinnedPresentation({ ...pin, customTitle: true }, live).title, pin.title);
});

test('favicon swaps wait for a successful load and ignore cleared, stale, and broken replacements', async t => {
  const { window } = parseHTML('<html><body><main></main></body></html>');
  const images = [];
  const png = 'data:image/png;base64,';
  Object.assign(globalThis, {
    window, document: window.document, IS_REACT_ACT_ENVIRONMENT: true,
    Image: class { constructor() { images.push(this); } },
    chrome: {
      runtime: { getURL: path => 'chrome-extension://arcify/' + path },
      tabs: { sendMessage: async () => ({ icon: png + 'blob' }) },
    },
  });
  const vite = await createServer({
    configFile: false, server: { middlewareMode: true, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  });
  t.after(() => vite.close());
  const { Favicon } = await vite.ssrLoadModule('/src/sidebar/Favicon.tsx');
  const { createRoot } = await import('react-dom/client');
  const root = createRoot(document.querySelector('main'));
  t.after(() => act(() => root.unmount()));
  const render = (favIconUrl, tabId = 12, url = pin.url, status = 'complete') => act(async () => {
    root.render(createElement(Favicon, { row: { url, tabId, favIconUrl, status } }));
  });
  const src = () => document.querySelector('img').getAttribute('src');
  await render(undefined);
  assert.match(src(), /_favicon/);
  await render(png + 'one');
  act(() => images.at(-1).onload());
  assert.equal(src(), png + 'one');
  await render('');
  assert.equal(src(), png + 'one');
  await render(png + 'bad');
  act(() => images.at(-1).onerror());
  assert.equal(src(), png + 'one');
  await render(png + 'two');
  const lateLoad = images.at(-1).onload;
  await render(png + 'three');
  act(() => images.at(-1).onload());
  act(lateLoad);
  assert.equal(src(), png + 'three');
  await render('blob:https://web.whatsapp.com/temporary');
  act(() => images.at(-1).onload());
  assert.equal(src(), png + 'blob');
  await render('', 12, pin.url + 'chat/123');
  assert.equal(src(), png + 'blob');
  await render('', 12, 'https://other.test/');
  assert.match(src(), /_favicon/);
  const fail = () => act(() => { document.querySelector('img').dispatchEvent(new window.Event('error')); });
  fail();
  assert.match(src(), /size=16/);
  fail();
  assert.match(src(), /default_icon/);
  await render('', 12, 'https://other.test/', 'loading');
  assert.match(src(), /size=32/);
  await render(undefined, null);
  assert.match(src(), /_favicon/);
});
