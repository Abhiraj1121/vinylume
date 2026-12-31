import test from 'node:test';
import assert from 'node:assert/strict';
import { loadDropped } from '../src/core/dropfiles.mjs';

const read = async (list) => list.filter((p) => p.endsWith('.mp3'));
const run = async (paths, start = () => {}) => {
  const log = [];
  const skipped = await loadDropped(paths, read, (s) => { log.push(['play', s]); return start(); }, (s) => log.push(['more', ...s]));
  return { log, skipped };
};

test('the first supported file plays before the rest, and others are counted', async () => {
  assert.deepEqual(await run(['a.txt', 'b.mp3', 'c.pdf', 'd.mp3']), { log: [['play', 'b.mp3'], ['more', 'd.mp3']], skipped: 2 });
});
test('only unsupported files play nothing', async () => assert.deepEqual(await run(['a.txt', '']), { log: [], skipped: 2 }));
test('a replaced drop adds nothing', async () => assert.deepEqual(await run(['a.mp3', 'b.mp3'], () => false), { log: [['play', 'a.mp3']], skipped: 0 }));
