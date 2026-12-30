import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import library from '../library.cjs';

test('scanning finds new files, stays quiet when unchanged, skips removed folders and keeps missing ones', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'scan-'));
  const sub = path.join(root, 'sub');
  await fs.mkdir(sub);
  await fs.writeFile(path.join(root, 'a.mp3'), 'a');
  await fs.writeFile(path.join(sub, 'b.mp3'), 'b');
  const songs = await library.refreshSongs([], [root, sub]);
  assert.equal(songs.length, 2);
  assert.equal(await library.refreshSongs(songs, [root]), null);
  assert.equal((await library.refreshSongs([], [root], [sub])).length, 1);
  assert.equal(await library.refreshSongs(songs, [path.join(root, 'unplugged')]), null);
  await fs.rm(path.join(root, 'a.mp3'));
  assert.equal((await library.refreshSongs(songs, [root])).length, 1);
  await fs.rm(root, { recursive: true });
});
