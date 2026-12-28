import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { wav } from './fixtures.mjs';

const { scan, readSongs } = createRequire(import.meta.url)('../library.cjs');
const dir = mkdtempSync(path.join(tmpdir(), 'vinylume scan #'));
mkdirSync(path.join(dir, 'sub'));
wav(path.join(dir, 'one.wav'), 1);
wav(path.join(dir, 'sub', 'two.WAV'), 1);
writeFileSync(path.join(dir, 'notes.txt'), 'x');
writeFileSync(path.join(dir, 'broken.mp3'), 'not audio');
test.after(() => rmSync(dir, { recursive: true, force: true }));

test('finds audio in subfolders and skips other files', async () => {
  const songs = await scan(dir, []);
  assert.deepEqual(songs.map((s) => s.title).sort(), ['broken', 'one', 'two']);
});
test('missing tags fall back, and special characters are encoded in the URL', async () => {
  const one = (await scan(dir, [])).find((s) => s.title === 'one');
  assert.equal(one.artist, 'Unknown artist');
  assert.equal(one.khz, 8);
  assert.ok(one.url.startsWith('file://') && one.url.includes('%23'));
});
test('a missing folder gives an empty list', async () => {
  assert.deepEqual(await scan(path.join(dir, 'nope'), []), []);
});
test('opened files: only existing audio files are returned', async () => {
  const songs = await readSongs([path.join(dir, 'one.wav'), path.join(dir, 'notes.txt'), path.join(dir, 'gone.mp3'), '--flag']);
  assert.equal(songs.length, 1);
});
