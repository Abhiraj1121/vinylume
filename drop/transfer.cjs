// File transfer and playback handoff (docs/drop-protocol.md, sections 6 and 7). Plain Node, no Electron.
const crypto = require('crypto');
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const { pipeline } = require('stream/promises');

const GB = 1024 ** 3;
const LIMITS = { files: 500, file: 20 * GB, offer: 50 * GB, active: 2, spare: GB };
const token = () => crypto.randomBytes(16).toString('hex');

// A plain file name, safe on Windows: no folders, reserved names or control characters
function safeName(name) {
  let base = String(name || '').split(/[\\/]/).pop().replace(/[\p{Cc}\p{Cf}<>:"|?*]/gu, '').replace(/[. ]+$/, '').trim();
  if (/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(base) || base.startsWith('.')) base = `_${base}`;
  const ext = path.extname(base);
  return base.slice(0, base.length - ext.length).slice(0, 150) + ext;
}

async function hashFile(file) {
  const hash = crypto.createHash('sha256');
  for await (const chunk of fs.createReadStream(file)) hash.update(chunk);
  return hash.digest('hex');
}
const sizeOf = (file) => fsp.stat(file).then((s) => s.size, () => 0);

function createTransfer({ folder, allowed, findTrack, onPlay, onPause, onChange, limits = LIMITS, wait = 500 }) {
  const offers = new Map(); // incoming
  const handoffs = new Map(); // incoming
  const sending = new Map(); // outgoing
  const busy = new Set();
  const received = [];
  let link;

  const sleep = () => new Promise((r) => setTimeout(r, wait));
  const partOf = (f) => path.join(folder, `.${f.sha256}-${f.size}.part`);
  const open = (o) => o.status === 'waiting' || o.status === 'accepted';

  // Renames without ever replacing an existing file
  async function keep(part, name) {
    const ext = path.extname(name);
    for (let n = 1; n < 1000; n++) {
      const target = path.join(folder, n === 1 ? name : `${name.slice(0, name.length - ext.length)} (${n})${ext}`);
      try {
        await fsp.copyFile(part, target, fs.constants.COPYFILE_EXCL);
        await fsp.rm(part);
        return target;
      } catch (e) { if (e.code !== 'EEXIST') throw e; }
    }
    throw new Error('Too many files with the same name.');
  }

  async function freeSpace() {
    await fsp.mkdir(folder, { recursive: true });
    const s = await fsp.statfs(folder);
    return s.bavail * s.bsize;
  }

  async function newOffer(peer, body) {
    const files = Array.isArray(body.files) ? body.files : [];
    const ids = new Set();
    const valid = files.length > 0 && files.length <= limits.files && files.every((f) => {
      if (!f || !/^[a-z0-9]{1,40}$/i.test(f.fileId) || ids.has(f.fileId) || !/^[0-9a-f]{64}$/.test(f.sha256)) return false;
      ids.add(f.fileId);
      return Number.isInteger(f.size) && f.size > 0 && f.size <= limits.file && allowed(safeName(f.name));
    });
    if (!valid) return [400, { error: 'These files are not accepted.' }];
    const total = files.reduce((n, f) => n + f.size, 0);
    if (total > limits.offer) return [413, { error: 'The transfer is larger than 50 GB.' }];
    const current = [...offers.values()].filter(open);
    if (current.some((o) => o.peer.id === peer.id) || current.length >= limits.active) return [429, { error: 'The other device is busy.' }];
    if ((await freeSpace()) < total + limits.spare) return [507, { error: 'Not enough disk space on the other device.' }];
    const offer = { id: token(), peer, total, status: 'waiting', files: files.map((f) => ({ fileId: f.fileId, name: safeName(f.name), size: f.size, sha256: f.sha256 })) };
    // A handoff the user already agreed to covers its own file
    const agreed = [...handoffs.values()].find((h) => h.status === 'missing' && h.peer.id === peer.id && files.length === 1 && h.sha256 === files[0].sha256);
    if (agreed) Object.assign(offer, { status: 'accepted', handoff: agreed.id });
    offer.timer = setTimeout(() => { if (offer.status === 'waiting') { offer.status = 'declined'; onChange(); } }, 120000);
    offer.timer.unref?.();
    offers.set(offer.id, offer);
    onChange();
    return [200, { offerId: offer.id }];
  }

  async function receive(offer, file, req) {
    const part = partOf(file);
    if (file.done) return [200, { done: true }];
    if (busy.has(part)) return [409, { error: 'Already receiving.' }];
    busy.add(part);
    try {
      const have = await sizeOf(part);
      const range = /^bytes (\d+)-\d+\/(\d+)$/.exec(req.headers['content-range'] || '');
      if (!range || Number(range[1]) !== have || Number(range[2]) !== file.size) return [409, { error: 'Wrong position.', received: have }];
      let count = have;
      await pipeline(req, async function* (source) {
        for await (const chunk of source) {
          count += chunk.length;
          if (count > file.size || offer.status !== 'accepted') throw new Error('Transfer stopped.');
          file.received = count;
          onChange(true);
          yield chunk;
        }
      }, fs.createWriteStream(part, { flags: 'a' }));
      if (count < file.size) return [409, { error: 'Incomplete.', received: count }];
      if ((await hashFile(part)) !== file.sha256) {
        await fsp.rm(part, { force: true });
        return [422, { error: 'The file arrived damaged.' }];
      }
      file.path = await keep(part, file.name);
      file.done = true;
      received.unshift({ name: path.basename(file.path), path: file.path, sha256: file.sha256, from: offer.peer.name });
      received.length = Math.min(received.length, 20);
      if (offer.files.every((f) => f.done)) offer.status = 'done';
      onChange();
      return [200, { done: true }];
    } finally { busy.delete(part); }
  }

  async function findFile(h) {
    for (const r of received) if (r.sha256 === h.sha256 && (await sizeOf(r.path))) return r.path;
    for (const file of await findTrack(h.trackId)) if ((await hashFile(file).catch(() => '')) === h.sha256) return file;
    return null;
  }

  async function play(h) {
    const file = await findFile(h);
    if (!file) { h.status = 'missing'; return onChange(); }
    h.status = 'starting';
    onPlay(file, h.positionMs, h.playing, h.id);
    onChange();
  }

  // Incoming requests from a paired device
  async function handle(peer, req, readBody) {
    const [, kind, id, , fileId] = req.url.split('/').slice(1);
    const route = `${req.method} ${kind}${id ? '/:id' : ''}${fileId ? '/files' : ''}`;
    if (route === 'POST offers') return newOffer(peer, await readBody(262144));
    if (route === 'POST handoff') {
      const b = await readBody(4096);
      if (!/^[0-9a-f]{64}$/.test(b.sha256) || !Number.isFinite(b.positionMs)) return [400, { error: 'Bad request.' }];
      if ([...handoffs.values()].some((h) => h.status === 'waiting')) return [429, { error: 'The other device is busy.' }];
      const h = { id: token(), peer, sha256: b.sha256, trackId: String(b.trackId || ''), title: safeName(b.title) || 'a song', positionMs: Math.max(0, b.positionMs), playing: b.playing !== false, status: 'waiting' };
      handoffs.set(h.id, h);
      onChange();
      return [200, { handoffId: h.id }];
    }
    const item = (kind === 'offers' ? offers : handoffs).get(id);
    if (!item || item.peer.id !== peer.id) return [404, { error: 'Unknown request.' }];
    if (route === 'GET offers/:id') {
      const got = {};
      for (const f of item.files) got[f.fileId] = f.done ? f.size : await sizeOf(partOf(f));
      return [200, { status: item.status, received: got }];
    }
    if (route === 'DELETE offers/:id') { item.status = 'cancelled'; onChange(); return [200, {}]; }
    if (route === 'PUT offers/:id/files') {
      const file = item.files.find((f) => f.fileId === fileId);
      if (!file || (item.status !== 'accepted' && !file.done)) return [403, { error: 'Not accepted.' }];
      const result = await receive(item, file, req);
      const h = item.handoff && handoffs.get(item.handoff);
      if (h) h.file = file.path;
      return result;
    }
    if (route === 'GET handoff/:id') return [200, { status: item.status }];
    if (route === 'POST handoff/:id') {
      const b = await readBody(4096);
      if (item.status !== 'missing' || !item.file) return [409, { error: 'Not ready.' }];
      if (Number.isFinite(b.positionMs)) item.positionMs = Math.max(0, b.positionMs);
      await play(item);
      return [200, {}];
    }
    return [404, { error: 'Unknown request.' }];
  }

  // ---- Sending ----
  async function upload(peer, offerId, f, from, job) {
    const req = await link.open(peer, 'PUT', `/offers/${offerId}/files/${f.fileId}`, {
      'content-type': 'application/octet-stream', 'content-length': f.size - from, 'content-range': `bytes ${from}-${f.size - 1}/${f.size}`
    });
    job.req = req;
    const reply = new Promise((done, fail) => {
      req.on('error', fail);
      req.on('response', (res) => { res.resume(); res.on('end', () => done(res.statusCode)); });
    });
    let sent = from;
    const source = fs.createReadStream(f.path, { start: from });
    source.on('data', (c) => { sent += c.length; job.percent = Math.round((sent / f.size) * 100); onChange(true); });
    pipeline(source, req).catch(() => {});
    return reply;
  }

  async function send(peer, filePath, job = {}) {
    const stat = await fsp.stat(filePath);
    const f = { fileId: 'f1', name: path.basename(filePath), path: filePath, size: stat.size, sha256: await hashFile(filePath) };
    Object.assign(job, { id: job.id || token(), name: f.name, to: peer.name, percent: 0, status: 'Waiting for Accept' });
    sending.set(job.id, job);
    onChange();
    try {
      const { offerId } = await link.call(peer, '/offers', { files: [{ fileId: f.fileId, name: f.name, size: f.size, sha256: f.sha256 }] }, peer.id);
      job.cancel = async () => { job.stopped = true; job.req?.destroy(); await link.request(peer, 'DELETE', `/offers/${offerId}`).catch(() => {}); };
      let failures = 0;
      for (;;) {
        if (job.stopped) throw new Error('Cancelled.');
        const s = await link.call(peer, `/offers/${offerId}`, null, peer.id);
        if (s.status === 'done') break;
        if (s.status === 'declined' || s.status === 'cancelled') throw new Error(`The other device ${s.status} the file.`);
        if (s.status === 'accepted') {
          job.status = 'Sending';
          // Continues from what already arrived, so an interrupted transfer resumes
          const code = await upload(peer, offerId, f, s.received[f.fileId] || 0, job).catch(() => 0);
          if (code === 422 || (code !== 200 && ++failures > 3)) throw new Error('The transfer failed.');
          if (code === 200) continue;
        }
        await sleep();
      }
      job.status = 'Sent';
      job.percent = 100;
    } catch (e) {
      job.status = job.stopped ? 'Cancelled' : e.message;
      job.failed = true;
    }
    onChange();
    return !job.failed;
  }

  // `now` returns the current position, so the other device starts where this one has got to
  async function handoff(peer, filePath, trackId, title, now) {
    const sha256 = await hashFile(filePath);
    const job = { id: token(), name: title, to: peer.name, percent: 0, status: 'Asking' };
    sending.set(job.id, job);
    job.cancel = async () => { job.stopped = true; };
    onChange();
    try {
      const { handoffId } = await link.call(peer, '/handoff', { sha256, trackId, title, ...(await now()) }, peer.id);
      let sent = false;
      for (let i = 0; i < 240; i++) {
        if (job.stopped) throw new Error('Cancelled.');
        const { status } = await link.call(peer, `/handoff/${handoffId}`, null, peer.id);
        if (status === 'declined') throw new Error('The other device declined.');
        if (status === 'playing') {
          onPause();
          job.status = 'Now playing there';
          return onChange();
        }
        if (status === 'missing' && !sent) {
          if (!(await send(peer, filePath, job))) throw new Error(job.status);
          sent = true;
          await link.call(peer, `/handoff/${handoffId}`, await now(), peer.id);
        }
        await sleep();
      }
      throw new Error('The other device did not answer.');
    } catch (e) {
      job.status = e.message;
      job.failed = true;
      onChange();
    }
  }

  return {
    attach: (l) => { link = l; },
    handle, send, handoff, safeName,
    respond(id, yes) {
      const o = offers.get(id);
      if (o?.status === 'waiting') o.status = yes ? 'accepted' : 'declined';
      const h = handoffs.get(id);
      if (h?.status === 'waiting') { if (yes) play(h); else h.status = 'declined'; }
      onChange();
    },
    playing(id) { const h = handoffs.get(id); if (h?.status === 'starting') h.status = 'playing'; onChange(); },
    async cancel(id) {
      const job = sending.get(id);
      if (job) { await job.cancel?.(); sending.delete(id); }
      const o = offers.get(id);
      if (o) o.status = 'cancelled';
      onChange();
    },
    stop() {
      for (const job of sending.values()) job.cancel?.();
      for (const o of offers.values()) { clearTimeout(o.timer); o.status = 'cancelled'; }
      sending.clear(); offers.clear(); handoffs.clear();
    },
    state: () => ({
      incoming: [...offers.values()].filter((o) => open(o) && !o.handoff).map((o) => ({
        id: o.id, from: o.peer.name, name: o.files[0].name, total: o.total, status: o.status,
        percent: Math.round((o.files.reduce((n, f) => n + (f.received || 0), 0) / o.total) * 100) })),
      asks: [...handoffs.values()].filter((h) => h.status === 'waiting').map((h) => ({ id: h.id, from: h.peer.name, title: h.title })),
      sending: [...sending.values()].map(({ id, name, to, percent, status, failed }) => ({ id, name, to, percent, status, failed })),
      received: received.map(({ name, path: p, from }) => ({ name, path: p, from }))
    })
  };
}

module.exports = { createTransfer, safeName, hashFile, LIMITS };
