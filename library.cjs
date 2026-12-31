// Folder scanning and reading of opened files. No Electron code, so it can be tested alone.
const fs = require('fs/promises');
const path = require('path');
const crypto = require('crypto');
const { pathToFileURL, fileURLToPath } = require('url');

// Identifies a track by what is in the file, so it stays the same when the file is renamed or moved
async function trackId(file) {
  let handle;
  try {
    handle = await fs.open(file, 'r');
    const { size } = await handle.stat();
    const hash = crypto.createHash('sha256').update(String(size));
    const chunk = Buffer.alloc(65536);
    for (const start of [0, Math.floor(size / 2), Math.max(0, size - chunk.length)]) {
      const { bytesRead } = await handle.read(chunk, 0, chunk.length, start);
      hash.update(chunk.subarray(0, bytesRead));
    }
    return hash.digest('hex').slice(0, 32);
  } catch { return null; } finally { await handle?.close(); }
}

const exists = (url) => fs.stat(fileURLToPath(url)).then(() => true, () => false);

// Finds songs whose old file is gone but whose content is now somewhere else
async function findMoves(before, after) {
  const known = new Set(before.map((s) => s.url));
  const fresh = new Map(after.filter((s) => s.id && !known.has(s.url)).map((s) => [s.id, s.url]));
  const moves = {};
  for (const s of before) {
    if (fresh.has(s.id) && !(await exists(s.url))) moves[s.url] = fresh.get(s.id);
  }
  return moves;
}

// Adds new moves to earlier ones, so that each old URL points at the latest location
function mergeMoves(old = {}, found, songs) {
  const all = Object.fromEntries(Object.entries(old).map(([from, to]) => [from, found[to] || to]));
  Object.assign(all, found);
  for (const s of songs) delete all[s.url];
  return all;
}

const AUDIO = /\.(mp3|flac|m4a|m4b|mp4|aac|ogg|oga|opus|wav|webm|weba|mkv|mov|m4v|aiff|aif|wma|ape|wv|dsf|dff|mka|ac3|amr|tta|mpc)$/i;
const CONVERT = /\.(aiff|aif|wma|ape|wv|dsf|dff|mka|ac3|amr|tta|mpc)$/i;

// An MP4 file can hold only sound, so its track list is checked for a picture track
async function isVideo(file) {
  if (/\.(mkv|webm|mov|m4v)$/i.test(file)) return true;
  if (!/\.mp4$/i.test(file)) return false;
  const handle = await fs.open(file, 'r');
  try {
    const { size } = await handle.stat();
    const chunk = Buffer.alloc(Math.min(size, 4 * 1024 * 1024));
    for (const start of [0, size - chunk.length]) {
      await handle.read(chunk, 0, chunk.length, start);
      if (/hdlr[\s\S]{8}vide/.test(chunk.toString('latin1'))) return true;
    }
    return false;
  } finally { await handle.close(); }
}

// known: earlier entries by URL, reused while the file is unchanged. skip: removed folders. failed: unreadable ones
async function scan(dir, out, known = new Map(), skip = [], failed = []) {
  if (skip.includes(dir)) return out;
  const entries = await fs.readdir(dir, { withFileTypes: true }).catch(() => { failed.push(dir); return []; });
  const { parseFile } = await import('music-metadata');
  for (const e of entries) {
    const file = path.join(dir, e.name);
    if (e.isDirectory()) await scan(file, out, known, skip, failed);
    else if (AUDIO.test(e.name)) {
      const st = await fs.stat(file).catch(() => null);
      if (!st) continue;
      const stamp = `${st.size}:${st.mtimeMs}`;
      const old = known.get(pathToFileURL(file).href);
      if (old?.stamp === stamp) { out.push(old); continue; }
      const meta = await parseFile(file, { skipCovers: true }).catch(() => null);
      out.push({
        id: await trackId(file),
        video: await isVideo(file).catch(() => false),
        url: pathToFileURL(file).href,
        stamp,
        convert: CONVERT.test(e.name) || /alac/i.test(meta?.format.codec || ''),
        title: meta?.common.title || path.parse(e.name).name,
        artist: meta?.common.artist || 'Unknown artist',
        album: meta?.common.album || 'Unknown album',
        khz: meta?.format.sampleRate ? meta.format.sampleRate / 1000 : null,
        kbps: meta?.format.bitrate ? Math.round(meta.format.bitrate / 1000) : null
      });
    }
  }
  return out;
}

const under = (dir) => pathToFileURL(path.join(dir, path.sep)).href;

// Returns the song list after reading the folders, or null when nothing changed
async function refreshSongs(songs, roots, skip = []) {
  const known = new Map(songs.map((s) => [s.url, s]));
  const found = new Map();
  const read = [];
  const failed = [];
  for (const dir of roots) {
    // A folder that is missing, such as an unplugged drive, keeps its songs
    if (!(await fs.stat(dir).catch(() => null))) continue;
    for (const s of await scan(dir, [], known, skip, failed)) found.set(s.url, s);
    read.push(under(dir));
  }
  const kept = failed.map(under);
  const next = songs
    .filter((s) => found.has(s.url) || !read.some((p) => s.url.startsWith(p)) || kept.some((p) => s.url.startsWith(p)))
    .map((s) => found.get(s.url) || s);
  next.push(...[...found.values()].filter((s) => !known.has(s.url)));
  return next.length === songs.length && next.every((s, i) => s === songs[i]) ? null : next;
}

async function readSongs(args) {
  const { parseFile } = await import('music-metadata');
  const out = [];
  for (const file of args.map((a) => (a.startsWith('file:') ? fileURLToPath(a) : a)).filter((a) => AUDIO.test(a))) {
    const full = path.resolve(file);
    if (!(await fs.stat(full).catch(() => null))) continue;
    const meta = await parseFile(full, { skipCovers: true }).catch(() => null);
    out.push({
      id: await trackId(full),
      video: await isVideo(full).catch(() => false),
      url: pathToFileURL(full).href,
      title: meta?.common.title || path.parse(full).name,
      artist: meta?.common.artist || 'Unknown artist',
      album: meta?.common.album || 'Unknown album',
      convert: CONVERT.test(full) || /alac/i.test(meta?.format.codec || '')
    });
  }
  return out;
}

module.exports = { refreshSongs, AUDIO, CONVERT, scan, readSongs, trackId, findMoves, mergeMoves, isVideo };
