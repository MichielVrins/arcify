import test from 'node:test';
import assert from 'node:assert/strict';
import { copyCurrentUrl } from '../clipboard.js';

const current = { id: 21, windowId: 7, url: 'https://work.test/article' };

test('copy waits for the page clipboard and only asks the same window for help on failure', async () => {
  const messages = [];
  let finish;
  globalThis.chrome = {
    runtime: { sendMessage: async message => messages.push(message) },
    scripting: {
      executeScript: async ({ target, func, args }) => {
        assert.equal(target.tabId, current.id);
        const write = Function('navigator', 'return (' + func + ')')({
          clipboard: {
            writeText: url => new Promise(resolve => {
              assert.equal(url, current.url);
              finish = resolve;
            }),
          },
        });
        return [{ result: await write(...args) }];
      },
    },
  };
  const pending = copyCurrentUrl(current);
  await Promise.resolve();
  assert.equal(messages.length, 0);
  finish();
  await pending;
  assert.deepEqual(messages.pop(), { action: 'urlCopy', windowId: 7, fallbackUrl: undefined });
  for (const result of [async () => [{ result: false }], async () => { throw Error('restricted'); }]) {
    chrome.scripting.executeScript = result;
    await copyCurrentUrl(current);
    assert.deepEqual(messages.pop(), { action: 'urlCopy', windowId: 7, fallbackUrl: current.url });
  }
});
