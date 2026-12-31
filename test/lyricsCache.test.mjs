import test from 'node:test';
import assert from 'node:assert/strict';
import { createLyricsCache } from '../src/core/lyricsCache.mjs';

test('views asking at the same time share one request', async () => {
  let calls = 0;
  const load = createLyricsCache(async () => { calls++; return { text: 'la' }; });
  const [a, b] = await Promise.all([load({ url: 'x' }), load({ url: 'x' })]);
  assert.equal(calls, 1);
  assert.deepEqual(a, { status: 'ready', text: 'la' });
  assert.equal(a, b);
});
test('no lyrics is remembered, errors are retried', async () => {
  let calls = 0;
  const load = createLyricsCache(async (s) => { calls++; if (s.url === 'bad') throw new Error(); return { text: '' }; });
  assert.equal((await load({ url: 'none' })).status, 'empty');
  await load({ url: 'none' });
  assert.equal((await load({ url: 'bad' })).status, 'error');
  await load({ url: 'bad' });
  assert.equal(calls, 3);
});
test('old entries are dropped at the limit', async () => {
  let calls = 0;
  const load = createLyricsCache(async () => { calls++; return { text: 'a' }; }, 1);
  await load({ url: '1' }); await load({ url: '2' }); await load({ url: '1' });
  assert.equal(calls, 3);
});
