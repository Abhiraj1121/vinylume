import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { loadIdentity } = require('../drop/identity.cjs');
const { createLink } = require('../drop/link.cjs');
const store = { available: () => true, encrypt: (t) => Buffer.from(t).toString('base64'), decrypt: (d) => Buffer.from(d, 'base64').toString() };

async function device(t, name, options = {}) {
  const dir = mkdtempSync(path.join(tmpdir(), 'vinylume-link-'));
  const identity = await loadIdentity(path.join(dir, 'id.json'), store);
  const link = createLink({ identity, name, os: 'linux', peersFile: path.join(dir, 'peers.json'), port: 0, onChange() {}, ...options });
  const port = await link.start();
  t.after(async () => { await link.stop(); rmSync(dir, { recursive: true, force: true }); });
  return { link, dir, peer: { id: identity.id, name, os: 'linux', address: '127.0.0.1', port } };
}

test('pairing shows the same code and saves only after both confirm', async (t) => {
  const a = await device(t, 'a');
  const b = await device(t, 'b');
  b.link.setOpen(true);
  await a.link.pair(b.peer);
  assert.match(a.link.state().pairing.code, /^\d{6}$/);
  assert.equal(a.link.state().pairing.code, b.link.state().pairing.code);
  await a.link.confirm();
  assert.ok(!existsSync(path.join(a.dir, 'peers.json')) && !existsSync(path.join(b.dir, 'peers.json')));
  await b.link.confirm();
  assert.equal(a.link.state().paired[0].id, b.peer.id);
  assert.equal(b.link.state().paired[0].id, a.peer.id);
  assert.equal((await a.link.info(b.peer)).name, 'b');
  // Unpaired on one side: that side refuses from then on
  await b.link.unpair(a.peer.id);
  await assert.rejects(a.link.info(b.peer), /not paired/);
});
test('pairing is refused unless the other device has the page open', async (t) => {
  const a = await device(t, 'a');
  const b = await device(t, 'b');
  await assert.rejects(a.link.pair(b.peer), /Open Settings/);
});
test('unpaired devices and changed certificates are refused', async (t) => {
  const a = await device(t, 'a');
  const b = await device(t, 'b');
  const c = await device(t, 'c');
  await assert.rejects(a.link.call(b.peer, '/info', null, b.peer.id), /not paired/);
  await assert.rejects(a.link.call({ ...b.peer, port: c.peer.port }, '/info', null, b.peer.id), /does not match/);
  await assert.rejects(a.link.pair({ ...b.peer, id: c.peer.id }), /does not match/);
});
test('oversized and unknown requests are rejected', async (t) => {
  const a = await device(t, 'a');
  const b = await device(t, 'b');
  b.link.setOpen(true);
  await assert.rejects(a.link.call(b.peer, '/pair/start', { commit: 'x'.repeat(9000) }, b.peer.id));
  await assert.rejects(a.link.call(b.peer, '/offers', {}, b.peer.id), /Unknown/);
  await assert.rejects(a.link.call(b.peer, '/pair/start', { commit: 'nope' }, b.peer.id), /Bad request/);
});
test('a pairing expires, and nothing listens after stop', async (t) => {
  const a = await device(t, 'a');
  const b = await device(t, 'b', { ttl: 200 });
  b.link.setOpen(true);
  await a.link.pair(b.peer);
  await new Promise((r) => setTimeout(r, 400));
  assert.equal(b.link.state().pairing, null);
  await assert.rejects(a.link.confirm());
  await b.link.stop();
  await assert.rejects(a.link.call(b.peer, '/info', null, b.peer.id), /ECONNREFUSED/);
});
