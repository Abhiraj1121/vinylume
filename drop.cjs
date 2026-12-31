// Connects Drop to the app. Nothing listens until the user turns Drop on.
const { app, ipcMain, safeStorage, BrowserWindow } = require('electron');
const fs = require('fs/promises');
const os = require('os');
const path = require('path');
const { loadIdentity } = require('./drop/identity.cjs');
const { createDiscovery, localAddresses } = require('./drop/discovery.cjs');
const { createLink } = require('./drop/link.cjs');
const { createTransfer } = require('./drop/transfer.cjs');
const { fileURLToPath } = require('url');
const { AUDIO, readSongs } = require('./library.cjs');

const file = () => path.join(app.getPath('userData'), 'drop-identity.json');
const store = {
  // On Linux without a keyring, Electron only obfuscates ("basic_text"), which is not accepted
  available: () => safeStorage.isEncryptionAvailable() &&
    !(process.platform === 'linux' && safeStorage.getSelectedStorageBackend() === 'basic_text'),
  encrypt: (text) => safeStorage.encryptString(text).toString('base64'),
  decrypt: (data) => safeStorage.decryptString(Buffer.from(data, 'base64'))
};

let discovery = null;
let identity = null;
let link = null;
let pairingOpen = false;
let transfer = null;
const dropFolder = () => path.join(app.getPath('music'), 'Vinylume Drop');
const library = () => fs.readFile(path.join(app.getPath('userData'), 'library.json'), 'utf8').then(JSON.parse).catch(() => ({ songs: [] }));
const mainWindow = () => BrowserWindow.getAllWindows().find((w) => w.isResizable());
let progressTimer;
// Progress arrives many times a second, so the screen is updated a few times a second
const changed = (progress) => {
  if (!progress) return publish();
  progressTimer ||= setTimeout(() => { progressTimer = null; publish(); }, 250);
};
const createTransfers = () => createTransfer({
  folder: dropFolder(),
  allowed: (name) => AUDIO.test(name) || /\.lrc$/i.test(name),
  findTrack: async (id) => (await library()).songs.filter((s) => s.id === id).map((s) => fileURLToPath(s.url)),
  onPlay: async (file, positionMs, playing, handoffId) => {
    const [song] = await readSongs([file]);
    if (song) mainWindow()?.webContents.send('dropPlay', { song, positionMs, playing, handoffId });
  },
  onPause: () => mainWindow()?.webContents.send('dropPause'),
  onChange: changed
});
const peersFile = () => path.join(app.getPath('userData'), 'drop-peers.json');
let error = '';

const state = () => ({
  enabled: !!discovery, name: os.hostname(), id: identity?.id || '', error,
  addresses: discovery ? localAddresses() : [], peers: discovery ? discovery.list() : [],
  ...(link ? link.state() : { paired: [], pairing: null, notice: '' }),
  ...(transfer ? transfer.state() : { incoming: [], asks: [], sending: [], received: [] })
});
const publish = () => BrowserWindow.getAllWindows().forEach((w) => !w.isDestroyed() && w.webContents.send('dropState', state()));

async function disable() {
  discovery?.stop();
  discovery = null;
  transfer?.stop();
  transfer = null;
  await link?.stop();
  link = null;
}

async function enable() {
  if (discovery) return;
  identity = await loadIdentity(file(), store);
  const system = process.platform === 'win32' ? 'windows' : process.platform === 'darwin' ? 'mac' : 'linux';
  const details = { name: os.hostname(), os: system, onChange: publish };
  try {
    transfer = createTransfers();
    link = createLink({ ...details, identity, peersFile: peersFile(), transfer });
    transfer.attach(link);
    const servicePort = await link.start();
    link.setOpen(pairingOpen);
    const next = createDiscovery({ ...details, id: identity.id, servicePort });
    await next.start().catch((e) => { next.stop(); throw e; });
    discovery = next;
  } catch {
    await disable();
    throw new Error('Drop could not open its network port. Another program may be using it.');
  }
}

// Requests are handled one at a time, so fast clicks cannot open two listeners
let queue = Promise.resolve();
const run = (work) => (queue = queue.then(async () => {
  error = '';
  try { await work(); } catch (e) { error = e.message; }
  publish();
  return state();
}));

ipcMain.handle('dropState', () => state());
ipcMain.handle('dropEnable', (_, on) => run(() => (on === true ? enable() : disable())));
ipcMain.handle('dropProbe', (_, address) => run(() => {
  if (typeof address !== 'string' || !discovery?.probe(address.trim())) throw new Error('Enter a local network address, such as 192.168.1.20.');
}));
ipcMain.handle('dropReset', () => run(async () => {
  await disable();
  identity = null;
  await fs.rm(file(), { force: true });
  await fs.rm(peersFile(), { force: true });
}));
// Pairing requests are accepted only while the Drop settings page is open
ipcMain.handle('dropPairingOpen', (_, on) => { pairingOpen = on === true; link?.setOpen(pairingOpen); });
// Pairing waits on the network, so it stays outside the queue and can be cancelled
const pairing = async (work) => {
  error = '';
  try { if (!link) throw new Error('Turn Drop on first.'); await work(); } catch (e) { error = e.message; }
  publish();
  return state();
};
ipcMain.handle('dropPair', (_, id) => pairing(async () => {
  const peer = discovery.list().find((p) => p.id === id);
  if (!peer) throw new Error('That device is no longer visible.');
  await link.pair(peer);
}));
ipcMain.handle('dropConfirm', () => pairing(() => link.confirm()));
ipcMain.handle('dropCancel', () => pairing(() => link.cancel()));
ipcMain.handle('dropUnpair', (_, id) => pairing(() => link.unpair(id)));
app.on('will-quit', disable);

// A paired device that is visible right now
function target(id) {
  const peer = discovery?.list().find((p) => p.id === id);
  if (!peer || !link.state().paired.some((p) => p.id === id)) throw new Error('Pair with that device first, and keep Drop on there.');
  return peer;
}
const localFile = (url) => {
  const file = typeof url === 'string' && url.startsWith('file:') ? fileURLToPath(url) : '';
  if (!AUDIO.test(file)) throw new Error('Only music and video files on this PC can be sent.');
  return file;
};
// Transfers run in the background; their progress is part of the state
ipcMain.handle('dropSend', (_, id, url) => pairing(async () => { transfer.send(target(id), localFile(url)).catch(() => {}); }));
ipcMain.handle('dropHandoff', (e, id, url, title, trackId) => pairing(async () => {
  const now = () => e.sender.executeJavaScript("(() => { const v = document.querySelector('video'); return { positionMs: Math.round(v.currentTime * 1000), playing: !v.paused }; })()");
  transfer.handoff(target(id), localFile(url), String(trackId || ''), String(title), now).catch(() => {});
}));
ipcMain.handle('dropRespond', (_, id, yes) => pairing(() => transfer.respond(id, yes === true)));
ipcMain.handle('dropStop', (_, id) => pairing(() => transfer.cancel(id)));
ipcMain.on('dropPlaying', (_, id) => transfer?.playing(id));
ipcMain.handle('dropReceived', (_, file) => (path.dirname(path.resolve(String(file))) === path.resolve(dropFolder()) ? readSongs([file]) : []));
