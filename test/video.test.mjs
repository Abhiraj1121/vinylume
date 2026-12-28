import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { needsSound } from '../src/core/video.mjs';

const { isVideo, AUDIO } = createRequire(import.meta.url)('../library.cjs');

test('sound is converted only for a playing picture with nothing decoded', () => {
  const el = { videoWidth: 640, currentTime: 2, webkitAudioDecodedByteCount: 0 };
  assert.ok(needsSound(el));
  assert.ok(!needsSound({ ...el, videoWidth: 0 }));
  assert.ok(!needsSound({ ...el, currentTime: 0.5 }));
  assert.ok(!needsSound({ ...el, webkitAudioDecodedByteCount: 10 }));
});
test('MP4 is a video only when it has a picture track', async (t) => {
  const dir = mkdtempSync(path.join(tmpdir(), 'vinylume-video-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const make = (name, text) => { const f = path.join(dir, name); writeFileSync(f, text); return f; };
  assert.equal(await isVideo(make('a.mp4', '....hdlr\0\0\0\0\0\0\0\0vide....')), true);
  assert.equal(await isVideo(make('b.mp4', '....hdlr\0\0\0\0\0\0\0\0soun....')), false);
  assert.equal(await isVideo(make('c.mkv', 'x')), true);
  assert.ok(AUDIO.test('film.mkv'));
});
