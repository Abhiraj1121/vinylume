import test from 'node:test';
import assert from 'node:assert/strict';
import { copyFileSync, mkdtempSync, renameSync, rmSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { wav } from './fixtures.mjs';
import { remapList, remapStats } from '../src/core/moves.mjs';

const { scan, findMoves, mergeMoves } = createRequire(import.meta.url)('../library.cjs');
const folder = (t) => {
  const dir = mkdtempSync(path.join(tmpdir(), 'vinylume-move-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
};

test('a moved and renamed file keeps its ID and is detected', async (t) => {
  const dir = folder(t);
  wav(path.join(dir, 'a.wav'), 2);
  const before = await scan(dir, []);
  mkdirSync(path.join(dir, 'new'));
  renameSync(path.join(dir, 'a.wav'), path.join(dir, 'new', 'b.wav'));
  const after = await scan(dir, []);
  assert.equal(after[0].id, before[0].id);
  assert.deepEqual(await findMoves(before, after), { [before[0].url]: after[0].url });
});
test('a copy is not treated as a move', async (t) => {
  const dir = folder(t);
  wav(path.join(dir, 'a.wav'), 2);
  const before = await scan(dir, []);
  copyFileSync(path.join(dir, 'a.wav'), path.join(dir, 'copy.wav'));
  assert.deepEqual(await findMoves(before, await scan(dir, [])), {});
});
test('different audio has a different ID', async (t) => {
  const dir = folder(t);
  wav(path.join(dir, 'a.wav'), 1);
  wav(path.join(dir, 'b.wav'), 2);
  const [a, b] = await scan(dir, []);
  assert.notEqual(a.id, b.id);
});
test('repeated moves point at the latest place, and a reused path is forgotten', () => {
  const first = mergeMoves({}, { x: 'y' }, []);
  assert.deepEqual(mergeMoves(first, { y: 'z' }, []), { x: 'z', y: 'z' });
  assert.deepEqual(mergeMoves(first, {}, [{ url: 'x' }]), {});
});
test('favorites and stats follow a move', () => {
  assert.deepEqual(remapList(['x', 'y', 'q'], { x: 'y' }), ['y', 'q']);
  assert.deepEqual(remapStats({ d: { sec: 5, plays: { x: 1, y: 2 } } }, { x: 'y' }), { d: { sec: 5, plays: { y: 3 } } });
});
