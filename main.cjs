const { app, BrowserWindow, ipcMain, dialog, nativeTheme, screen } = require('electron');
const os = require('os');
const fs = require('fs/promises');
const path = require('path');
const { pathToFileURL, fileURLToPath } = require('url');

require('./ai.cjs');
require('./online.cjs');
require('./extra.cjs');
const ICON = path.join(__dirname, 'assets', process.platform === 'win32' ? 'icon.ico' : 'icon.png');
const AUDIO = /\.(mp3|flac|m4a|m4b|mp4|aac|ogg|oga|opus|wav|webm|weba|aiff|aif|wma|ape|wv|dsf|dff|mka|ac3|amr|tta|mpc)$/i;
const CONVERT = /\.(aiff|aif|wma|ape|wv|dsf|dff|mka|ac3|amr|tta|mpc)$/i;
const dbFile = () => path.join(app.getPath('userData'), 'library.json');
let db = { songs: [], playlists: {} };

const save = () => fs.writeFile(dbFile(), JSON.stringify(db));

async function scan(dir, out) {
  const entries = await fs.readdir(dir, { withFileTypes: true }).catch(() => []);
  const { parseFile } = await import('music-metadata');
  for (const e of entries) {
    const file = path.join(dir, e.name);
    if (e.isDirectory()) await scan(file, out);
    else if (AUDIO.test(e.name)) {
      const meta = await parseFile(file, { skipCovers: true }).catch(() => null);
      out.push({
        url: pathToFileURL(file).href,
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

async function readSongs(args) {
  const { parseFile } = await import('music-metadata');
  const out = [];
  for (const file of args.filter((a) => AUDIO.test(a))) {
    const full = path.resolve(file);
    if (!(await fs.stat(full).catch(() => null))) continue;
    const meta = await parseFile(full, { skipCovers: true }).catch(() => null);
    out.push({
      url: pathToFileURL(full).href,
      title: meta?.common.title || path.parse(full).name,
      artist: meta?.common.artist || 'Unknown artist',
      album: meta?.common.album || 'Unknown album',
      convert: CONVERT.test(full) || /alac/i.test(meta?.format.codec || '')
    });
  }
  return out;
}
ipcMain.handle('launchFiles', () => readSongs(process.argv.slice(1)));
ipcMain.handle('load', async () => {
  try { db = JSON.parse(await fs.readFile(dbFile(), 'utf8')); } catch {}
  return db;
});
ipcMain.handle('addFolder', async () => {
  const r = await dialog.showOpenDialog({ properties: ['openDirectory'] });
  if (r.canceled) return db;
  const found = await scan(r.filePaths[0], []);
  const known = new Set(db.songs.map((s) => s.url));
  db.folders = [...new Set([...(db.folders || []), r.filePaths[0]])];
  db.songs.push(...found.filter((s) => !known.has(s.url)));
  await save();
  return db;
});
ipcMain.handle('removeFolder', async (_, dir) => {
  const prefix = pathToFileURL(path.join(dir, path.sep)).href;
  db.songs = db.songs.filter((s) => !s.url.startsWith(prefix));
  db.folders = (db.folders || []).filter((f) => f !== dir);
  await save();
  return db;
});
ipcMain.handle('rescan', async () => {
  for (const dir of db.folders || []) {
    if (!(await fs.stat(dir).catch(() => null))) continue;
    const prefix = pathToFileURL(path.join(dir, path.sep)).href;
    const found = await scan(dir, []);
    db.songs = [...db.songs.filter((s) => !s.url.startsWith(prefix)), ...found];
  }
  await save();
  return db;
});
ipcMain.handle('savePlaylists', (_, p) => { db.playlists = p; return save(); });

ipcMain.handle('cover', async (_, url) => {
  try {
    const { parseFile, selectCover } = await import('music-metadata');
    const pic = selectCover((await parseFile(fileURLToPath(url))).common.picture);
    return pic ? `data:${pic.format};base64,${Buffer.from(pic.data).toString('base64')}` : null;
  } catch { return null; }
});

app.setAppUserModelId('io.github.vinylume');
if (!app.requestSingleInstanceLock()) app.exit();
app.on('second-instance', async (_, argv, cwd) => {
  const win = BrowserWindow.getAllWindows().find((w) => w.isMinimizable() && w.isResizable());
  if (!win) return;
  win.restore(); win.focus();
  const songs = await readSongs(argv.slice(1).filter((a) => !a.startsWith('-')).map((a) => path.resolve(cwd, a)));
  if (songs.length) win.webContents.send('openFiles', songs);
});

app.whenReady().then(() => {
  nativeTheme.themeSource = 'dark';
  const mica = process.platform === 'win32' && Number(os.release().split('.')[2]) >= 22621;
  const win = new BrowserWindow({
    icon: ICON,
    width: 1100, height: 720, minWidth: 760, minHeight: 500,
    autoHideMenuBar: true, backgroundColor: mica ? '#00000000' : '#17131f',
    ...(mica && { backgroundMaterial: 'mica' }),
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), backgroundThrottling: false }
  });
  win.loadFile(path.join(__dirname, 'dist', 'index.html'), { query: { mica: mica ? '1' : '' } });

  const island = new BrowserWindow({
    icon: ICON,
    width: 440, height: 200, show: false, frame: false, transparent: true, resizable: false,
    skipTaskbar: true, focusable: false, hasShadow: false,
    webPreferences: { preload: path.join(__dirname, 'preload.cjs') }
  });
  island.setAlwaysOnTop(true, 'screen-saver');
  island.loadFile(path.join(__dirname, 'dist', 'index.html'), { query: { island: '1' } });
  let last = {};
  let look = { size: 1, pos: 'center', on: true };
  const place = () => {
    const { x, y, width } = screen.getDisplayMatching(win.getNormalBounds()).workArea;
    const w = Math.round(440 * look.size);
    const left = { left: x, center: x + (width - w) / 2, right: x + width - w }[look.pos];
    island.setBounds({ x: Math.round(left), y, width: w, height: Math.round(200 * look.size) });
    island.webContents.setZoomFactor(look.size);
  };
  ipcMain.on('appearance', (_, a) => { look = a; nativeTheme.themeSource = a.theme; });
  let watch;
  const passThrough = (on) => {
    island.setIgnoreMouseEvents(on, { forward: true });
    clearInterval(watch);
    if (on) return;
    watch = setInterval(() => {
      if (island.isDestroyed()) return clearInterval(watch);
      const c = screen.getCursorScreenPoint();
      const b = island.getBounds();
      const z = look.size;
      const inside = Math.abs(c.x - (b.x + b.width / 2)) <= 205 * z && c.y >= b.y && c.y <= b.y + 198 * z;
      if (!inside || !island.isVisible()) collapse();
    }, 200);
  };
  const collapse = () => { passThrough(true); island.webContents.send('collapse'); };
  win.on('minimize', () => {
    if (!look.on) return;
    place();
    passThrough(true);
    island.showInactive();
    island.webContents.send('state', last);
  });
  win.on('restore', () => { collapse(); island.hide(); });
  win.on('closed', () => island.destroy());
  ipcMain.on('state', (_, s) => { last = s; if (!island.isDestroyed()) island.webContents.send('state', s); });
  ipcMain.on('command', (_, c) => (c === 'open' ? win.restore() : win.webContents.send('command', c)));
  ipcMain.on('passThrough', (_, on) => passThrough(on));
});
app.on('window-all-closed', () => app.quit());
