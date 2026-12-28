import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { loadIdentity } = require('../drop/identity.cjs');
const { createLink } = require('../drop/link.cjs');
const { createTransfer, safeName, hashFile, LIMITS } = require('../drop/transfer.cjs');
const store = { available: () => true, encrypt: (t) => Buffer.from(t).toString('base64'), decrypt: (d) => Buffer.from(d, 'base64').toString() };

async function device(t, name, extra = {}) {
  const dir = mkdtempSync(path.join(tmpdir(), 'vinylume-send-'));
  const folder = path.join(dir, 'drop');
  const events = { played: [], paused: 0 };
  const transfer = createTransfer({ folder, allowed: (n) => /\.(mp3|wav)$/i.test(n), findTrack: async () => extra.library || [], wait: 30, onChange() {},
    onPlay: (file, ms, playing, id) => { events.played.push({ file, ms }); transfer.playing(id); }, onPause: () => events.paused++, ...extra });
  const identity = await loadIdentity(path.join(dir, 'id.json'), store);
  const link = createLink({ identity, name, os: 'linux', peersFile: path.join(dir, 'peers.json'), port: 0, onChange() {}, transfer });
  transfer.attach(link);
  const port = await link.start();
  t.after(async () => { transfer.stop(); await link.stop(); rmSync(dir, { recursive: true, force: true }); });
  return { dir, folder, events, transfer, link, peer: { id: identity.id, name, address: '127.0.0.1', port } };
}
async function pair(a, b) {
  b.link.setOpen(true);
  await a.link.pair(b.peer);
  await a.link.confirm();
  await b.link.confirm();
}
// Answers whatever the receiver is asked, as its user would
function answer(t, device, yes = true) {
  const timer = setInterval(() => {
    const s = device.transfer.state();
    for (const item of [...s.asks, ...s.incoming.filter((o) => o.status === 'waiting')]) device.transfer.respond(item.id, yes);
  }, 20);
  t.after(() => clearInterval(timer));
}
const song = (dir, name = 'song.mp3', size = 300000) => { const f = path.join(dir, name); writeFileSync(f, randomBytes(size)); return f; };
const parts = (folder) => readdirSync(folder).filter((n) => n.endsWith('.part'));

test('names are made safe', () => {
  assert.equal(safeName('../../etc/passwd'), 'passwd');
  assert.equal(safeName('..\\..\\Windows\\a?.mp3'), 'a.mp3');
  assert.equal(safeName('CON.mp3'), '_CON.mp3');
  assert.equal(safeName('.hidden.mp3'), '_.hidden.mp3');
});
test('an accepted file arrives intact and never overwrites', async (t) => {
  const a = await device(t, 'a'); const b = await device(t, 'b');
  await pair(a, b); answer(t, b);
  const file = song(a.dir);
  mkdirSync(b.folder); writeFileSync(path.join(b.folder, 'song.mp3'), 'mine');
  assert.ok(await a.transfer.send(b.peer, file));
  assert.equal(readFileSync(path.join(b.folder, 'song.mp3'), 'utf8'), 'mine');
  assert.equal(await hashFile(path.join(b.folder, 'song (2).mp3')), await hashFile(file));
  assert.deepEqual(parts(b.folder), []);
});
test('nothing is written when declined, unpaired or the type is wrong', async (t) => {
  const a = await device(t, 'a'); const b = await device(t, 'b'); const c = await device(t, 'c');
  await pair(a, b); answer(t, b, false);
  assert.equal(await a.transfer.send(b.peer, song(a.dir)), false);
  assert.equal(await a.transfer.send(b.peer, song(a.dir, 'run.exe')), false);
  await assert.rejects(c.link.call(b.peer, '/offers', { files: [] }, b.peer.id), /not paired/);
  assert.deepEqual(readdirSync(b.folder), []);
});
test('limits are enforced', async (t) => {
  const a = await device(t, 'a'); const b = await device(t, 'b', { limits: { ...LIMITS, offer: 1000 } });
  await pair(a, b);
  const offer = (size, fileId = 'f1') => ({ files: [{ fileId, name: 'a.mp3', size, sha256: 'a'.repeat(64) }] });
  await assert.rejects(a.link.call(b.peer, '/offers', offer(2000), b.peer.id), /larger/);
  await a.link.call(b.peer, '/offers', offer(500), b.peer.id);
  await assert.rejects(a.link.call(b.peer, '/offers', offer(500), b.peer.id), /busy/);
});
test('a partly received file resumes, and damaged data is removed', async (t) => {
  const a = await device(t, 'a'); const b = await device(t, 'b');
  await pair(a, b); answer(t, b);
  const file = song(a.dir);
  mkdirSync(b.folder);
  const part = path.join(b.folder, `.${await hashFile(file)}-300000.part`);
  writeFileSync(part, readFileSync(file).subarray(0, 100000));
  assert.ok(await a.transfer.send(b.peer, file));
  assert.equal(await hashFile(path.join(b.folder, 'song.mp3')), await hashFile(file));
  const other = song(a.dir, 'bad.mp3');
  writeFileSync(path.join(b.folder, `.${await hashFile(other)}-300000.part`), Buffer.alloc(100000));
  assert.equal(await a.transfer.send(b.peer, other), false);
  assert.deepEqual(parts(b.folder), []);
});
test('handoff with the file already there plays at the position', async (t) => {
  const a = await device(t, 'a');
  const file = song(a.dir);
  const b = await device(t, 'b', { library: [file] });
  await pair(a, b); answer(t, b);
  await a.transfer.handoff(b.peer, file, 'id', 'Song', async () => ({ positionMs: 4200, playing: true }));
  assert.deepEqual(b.events.played, [{ file, ms: 4200 }]);
  assert.equal(a.events.paused, 1);
});
test('handoff sends a missing file first, then uses the latest position', async (t) => {
  const a = await device(t, 'a'); const b = await device(t, 'b');
  await pair(a, b); answer(t, b);
  let ms = 0;
  await a.transfer.handoff(b.peer, song(a.dir), 'id', 'Song', async () => ({ positionMs: (ms += 1000), playing: true }));
  assert.equal(b.events.played[0].ms, 2000);
  assert.equal(a.events.paused, 1);
});
test('a declined handoff keeps playing here', async (t) => {
  const a = await device(t, 'a'); const b = await device(t, 'b');
  await pair(a, b); answer(t, b, false);
  await a.transfer.handoff(b.peer, song(a.dir), 'id', 'Song', async () => ({ positionMs: 0 }));
  assert.equal(a.events.paused, 0);
  assert.match(a.transfer.state().sending[0].status, /declined/);
});
