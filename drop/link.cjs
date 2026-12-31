// Encrypted connections and pairing (docs/drop-protocol.md, sections 3 and 4). Plain Node, no Electron.
const crypto = require('crypto');
const fs = require('fs/promises');
const https = require('https');
const { isPrivate } = require('./discovery.cjs');

const sha = (data) => crypto.createHash('sha256').update(data).digest('hex');
const fingerprint = (cert) => (cert?.raw ? sha(cert.raw) : '');
const pairCode = (idA, idB, nonceA, nonceB) =>
  String(crypto.createHash('sha256').update(`${idA}|${idB}|${nonceA}|${nonceB}`).digest().readUInt32BE(0) % 1e6).padStart(6, '0');
const isHex = (v) => typeof v === 'string' && /^[0-9a-f]{64}$/.test(v);
const clean = (v) => String(v || '').replace(/[\p{Cc}\p{Cf}]/gu, '').trim().slice(0, 64) || 'Unnamed device';

function createLink({ identity, name, os, peersFile, onChange, port = 47801, ttl = 60000, transfer }) {
  let server;
  let listening = 0;
  let open = false;
  let session = null;
  let attempts = [];
  let paired = [];
  let notice = '';

  const save = async () => {
    await fs.writeFile(peersFile + '.tmp', JSON.stringify(paired));
    await fs.rename(peersFile + '.tmp', peersFile);
  };
  const end = (message = '') => {
    clearTimeout(session?.timer);
    session = null;
    notice = message;
    onChange();
  };
  const begin = (values) => {
    session = { ...values, timer: setTimeout(() => end('Pairing timed out.'), ttl) };
    notice = '';
  };

  // Gives a request only after the other side's certificate matched `expect`; nothing is sent before that
  function open_(peer, method, route, headers, expect) {
    return new Promise((done, fail) => {
      if (!isPrivate(peer.address)) return fail(new Error('Not a local network address.'));
      const req = https.request({
        host: peer.address, port: peer.port, path: `/v1${route}`, method, headers, agent: false,
        cert: identity.cert, key: identity.key, minVersion: 'TLSv1.3',
        // Self-signed certificates have no authority to check, so the fingerprint is verified below, for this connection only
        rejectUnauthorized: false
      });
      req.setTimeout(30000, () => req.destroy(new Error('The other device did not answer.')));
      req.on('error', fail);
      req.on('socket', (socket) => socket.once('secureConnect', () => {
        const id = fingerprint(socket.getPeerCertificate());
        if (!id || (expect && id !== expect)) return req.destroy(new Error('The device certificate does not match.'));
        req.peerId = id;
        done(req);
      }));
    });
  }

  async function request(peer, method, route, body, expect = peer.id) {
    const data = body ? JSON.stringify(body) : '';
    const req = await open_(peer, method, route, body ? { 'content-type': 'application/json', 'content-length': Buffer.byteLength(data) } : {}, expect);
    return new Promise((done, fail) => {
      req.on('error', fail);
      req.on('response', (res) => {
        let text = '';
        res.on('data', (d) => { text += d; if (text.length > 65536) req.destroy(new Error('Reply too large.')); });
        res.on('end', () => {
          let json = {};
          try { json = JSON.parse(text); } catch {}
          if (res.statusCode === 200) done({ ...json, id: req.peerId });
          else fail(new Error(json.error || 'The other device refused.'));
        });
      });
      req.end(data);
    });
  }
  const call = (peer, route, body, expect) => request(peer, body ? 'POST' : 'GET', route, body, expect);

  // Stores the other device only when both users have confirmed
  async function finish() {
    if (!session?.localOk || !session.remoteOk) return onChange();
    const { peer } = session;
    paired = [...paired.filter((p) => p.id !== peer.id), { id: peer.id, name: peer.name, os: peer.os }];
    await save();
    end(`Paired with ${peer.name}.`);
  }

  const routes = {
    'POST /v1/pair/start': (id, body, address) => {
      if (!open) return [403, { error: 'Open Settings, Vinylume Drop on the other device first.' }];
      attempts = attempts.filter((t) => Date.now() - t < 600000);
      if (session || attempts.length >= 5) return [429, { error: 'The other device is busy. Try again later.' }];
      if (!isHex(body.commit) || !Number.isInteger(body.port) || body.port < 1 || body.port > 65535) return [400, { error: 'Bad request.' }];
      attempts.push(Date.now());
      const nonce = crypto.randomBytes(32).toString('hex');
      begin({ peer: { id, name: clean(body.name), os: clean(body.os), address, port: body.port }, commit: body.commit, nonce });
      return [200, { nonce, name, os }];
    },
    'POST /v1/pair/reveal': (id, body) => {
      if (session?.peer.id !== id || !session.commit || session.code) return [403, { error: 'No pairing in progress.' }];
      if (!isHex(body.nonce) || sha(body.nonce) !== session.commit) { end('Pairing failed a safety check.'); return [400, { error: 'Pairing failed a safety check.' }]; }
      session.code = pairCode(id, identity.id, body.nonce, session.nonce);
      onChange();
      return [200, {}];
    },
    'POST /v1/pair/confirm': async (id) => {
      if (session?.peer.id !== id || !session.code) return [403, { error: 'No pairing in progress.' }];
      session.remoteOk = true;
      await finish();
      return [200, {}];
    },
    'POST /v1/pair/cancel': (id) => {
      if (session?.peer.id !== id) return [403, { error: 'No pairing in progress.' }];
      end('Pairing was cancelled on the other device.');
      return [200, {}];
    },
    'GET /v1/info': (id) => (paired.some((p) => p.id === id)
      ? [200, { name, os, versions: [1], capabilities: [] }] : [403, { error: 'This device is not paired.' }])
  };

  async function handle(req, res) {
    const reply = (status, body) => res.writeHead(status, { 'content-type': 'application/json', connection: 'close' }).end(JSON.stringify(body));
    const address = String(req.socket.remoteAddress).replace(/^::ffff:/, '');
    const id = fingerprint(req.socket.getPeerCertificate());
    if (!isPrivate(address) || !id) return reply(403, { error: 'Refused.' });
    const readBody = async (limit) => {
      if (req.headers['content-type'] !== 'application/json') throw Object.assign(new Error('Bad request.'), { status: 415 });
      const parts = [];
      let size = 0;
      for await (const part of req) {
        size += part.length;
        if (size > limit) throw Object.assign(new Error('Request too large.'), { status: 413 });
        parts.push(part);
      }
      try { return JSON.parse(Buffer.concat(parts).toString()) || {}; } catch { throw Object.assign(new Error('Bad request.'), { status: 400 }); }
    };
    try {
      if (transfer && /^\/v1\/(offers|handoff)(\/[0-9a-f]{32}(\/files\/[a-z0-9]{1,40})?)?$/i.test(req.url)) {
        const peer = paired.find((p) => p.id === id);
        if (!peer) return reply(403, { error: 'This device is not paired.' });
        return reply(...(await transfer.handle(peer, req, readBody)));
      }
      const route = routes[`${req.method} ${req.url}`];
      if (!route) return reply(404, { error: 'Unknown request.' });
      reply(...(await route(id, req.method === 'POST' ? await readBody(4096) : {}, address)));
    } catch (e) {
      if (!e.status) throw e;
      reply(e.status, { error: e.message });
    }
  }

  return {
    state: () => ({
      paired: paired.map((p) => ({ ...p })), notice,
      pairing: session?.code ? { id: session.peer.id, name: session.peer.name, code: session.code, confirmed: !!session.localOk } : null
    }),
    async start() {
      try {
        const list = JSON.parse(await fs.readFile(peersFile, 'utf8'));
        paired = list.filter((p) => isHex(p.id));
      } catch { paired = []; }
      // requestCert asks every caller for a certificate; each request then checks its fingerprint
      server = https.createServer({ cert: identity.cert, key: identity.key, minVersion: 'TLSv1.3', requestCert: true, rejectUnauthorized: false },
        (req, res) => handle(req, res).catch(() => res.destroy()));
      server.maxConnections = 20;
      // Large uploads may take long, so silence is limited instead of total time
      server.requestTimeout = 0;
      server.timeout = 30000;
      server.headersTimeout = 10000;
      const listen = (p) => new Promise((done, fail) => {
        server.once('error', fail);
        server.listen(p, '0.0.0.0', () => { server.removeListener('error', fail); done(server.address().port); });
      });
      listening = await listen(port).catch(() => listen(0));
      return listening;
    },
    async stop() {
      end();
      open = false;
      server?.closeAllConnections();
      await new Promise((done) => (server ? server.close(done) : done()));
      server = null;
    },
    setOpen(value) {
      open = value;
      if (!value && session) this.cancel();
    },
    async pair(peer) {
      if (session) throw new Error('A pairing is already in progress.');
      const nonce = crypto.randomBytes(32).toString('hex');
      const first = await call(peer, '/pair/start', { commit: sha(nonce), name, os, port: listening }, peer.id);
      if (!isHex(first.nonce)) throw new Error('The other device sent a bad reply.');
      begin({ peer: { ...peer, name: clean(first.name), os: clean(first.os) } });
      await call(peer, '/pair/reveal', { nonce }, peer.id);
      if (session) session.code = pairCode(identity.id, peer.id, nonce, first.nonce);
      onChange();
    },
    async confirm() {
      if (!session?.code || session.localOk) return;
      const { peer } = session;
      session.localOk = true;
      try { await call(peer, '/pair/confirm', {}, peer.id); } catch (e) { end(e.message); throw e; }
      await finish();
    },
    async cancel() {
      if (!session) return;
      const { peer } = session;
      end('Pairing cancelled.');
      await call(peer, '/pair/cancel', {}, peer.id).catch(() => {});
    },
    async unpair(id) {
      paired = paired.filter((p) => p.id !== id);
      await save();
      onChange();
    },
    // Reaches a paired device; fails if its certificate has changed
    async info(peer) {
      if (!paired.some((p) => p.id === peer.id)) throw new Error('This device is not paired.');
      return call(peer, '/info', null, peer.id);
    },
    call,
    request,
    open: (peer, method, route, headers) => open_(peer, method, route, headers, peer.id)
  };
}

module.exports = { createLink, pairCode };
