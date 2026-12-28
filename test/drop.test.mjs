import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { loadIdentity } = require('../drop/identity.cjs');
const { createDiscovery, readMessage, isPrivate } = require('../drop/discovery.cjs');

// Stands in for the operating system's secure storage
const store = {
  available: () => true,
  encrypt: (t) => Buffer.from(t).map((b) => b ^ 90).toString('base64'),
  decrypt: (d) => Buffer.from(d, 'base64').map((b) => b ^ 90).toString()
};
const temp = (t) => {
  const dir = mkdtempSync(path.join(tmpdir(), 'vinylume-drop-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return path.join(dir, 'identity.json');
};

test('identity is created once, reloaded, and the key is not stored in plain text', async (t) => {
  const file = temp(t);
  const first = await loadIdentity(file, store);
  assert.match(first.id, /^[0-9a-f]{64}$/);
  assert.equal((await loadIdentity(file, store)).id, first.id);
  assert.ok(!readFileSync(file, 'utf8').includes('PRIVATE KEY'));
});
test('without secure storage nothing is written', async (t) => {
  const file = temp(t);
  await assert.rejects(loadIdentity(file, { ...store, available: () => false }), /not available/);
  assert.ok(!existsSync(file));
});
test('a damaged identity is reported and left alone', async (t) => {
  const file = temp(t);
  writeFileSync(file, '{broken');
  await assert.rejects(loadIdentity(file, store), /damaged/);
  assert.equal(readFileSync(file, 'utf8'), '{broken');
});

const good = { app: 'vinylume', v: 1, type: 'beacon', id: 'a'.repeat(64), name: 'PC', os: 'windows', port: 47801 };
const read = (change) => readMessage(Buffer.from(JSON.stringify({ ...good, ...change })));

test('messages are validated', () => {
  assert.equal(read({}).name, 'PC');
  assert.equal(read({ name: 'A\u0000B\u202e' }).name, 'AB');
  for (const bad of [{ app: 'x' }, { v: 2 }, { id: '../x' }, { port: 70000 }, { os: 'toaster' }, { type: 'run' }, { name: 'x'.repeat(2000) }]) assert.equal(read(bad), null);
  assert.equal(readMessage(Buffer.from('null')), null);
});
test('only local addresses are accepted', () => {
  for (const ip of ['192.168.1.5', '10.0.0.2', '172.20.1.1', '127.0.0.1']) assert.ok(isPrivate(ip));
  for (const ip of ['8.8.8.8', '172.32.0.1', 'example.com', '::1']) assert.ok(!isPrivate(ip));
});
test('two devices find each other by address, and stopping clears the list', async () => {
  const make = (letter) => createDiscovery({ id: letter.repeat(64), name: letter, os: 'linux', port: 0, onChange() {} });
  const a = make('a');
  const b = make('b');
  await a.start();
  const port = await b.start();
  assert.equal(a.probe('8.8.8.8', port), false);
  assert.equal(a.probe('127.0.0.1', port), true);
  await new Promise((r) => setTimeout(r, 300));
  assert.ok(a.list().some((p) => p.name === 'b'));
  assert.ok(b.list().some((p) => p.name === 'a'));
  a.stop();
  b.stop();
  assert.deepEqual(a.list(), []);
  assert.equal(a.probe('127.0.0.1', port), false);
});
