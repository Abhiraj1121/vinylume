const { app, BrowserWindow, ipcMain, dialog, nativeTheme, screen } = require('electron');
const os = require('os');
const fs = require('fs/promises');
const path = require('path');
const { pathToFileURL, fileURLToPath } = require('url');

const { shape, isInside, clamp } = require('./island-geometry.cjs');
require('./ai.cjs');
require('./online.cjs');
require('./extra.cjs');
require('./drop.cjs');
const ICON = path.join(__dirname, 'assets', process.platform === 'win32' ? 'icon.ico' : 'icon.png');
const { refreshSongs, scan, readSongs, trackId, findMoves, mergeMoves } = require('./library.cjs');
const dbFile = () => path.join(app.getPath('userData'), 'library.json');
let db = { songs: [], playlists: {} };

// Written to a second file first, so a crash cannot leave a half-written library
// Writes and library changes each wait their turn
const inTurn = () => { let last = Promise.resolve(); return (job) => { const next = last.then(job); last = next.catch(() => {}); return next; }; };
const writing = inTurn();
const changing = inTurn();
const save = () => writing(async () => {
  await fs.writeFile(dbFile() + '.tmp', JSON.stringify(db));
  await fs.rename(dbFile() + '.tmp', dbFile());
});
// Folders that are scanned without being added
// Some Linux setups have no Downloads folder configured and report the home folder instead
const inDownloads = () => {
  const dir = app.getPath('downloads');
  return path.join(dir === app.getPath('home') ? path.join(dir, 'Downloads') : dir, 'Vinylume');
};
const defaultFolders = () => [app.getPath('music'), app.getPath('videos'), inDownloads()].filter((d) => d !== app.getPath('home'));
// Copies the library once, before the first change of a given kind
const backup = (name) => fs.copyFile(dbFile(), dbFile().replace('.json', `.${name}.json`), require('fs').constants.COPYFILE_EXCL).catch(() => {});

async function applyMoves(before) {
  const found = await findMoves(before, db.songs);
  if (!Object.keys(found).length) return;
  await backup('before-first-move');
  const to = (u) => found[u] || u;
  db.songs = db.songs.filter((s) => !found[s.url]);
  db.playlists = Object.fromEntries(Object.entries(db.playlists).map(([n, list]) => [n, [...new Set(list.map(to))]]));
  db.moves = mergeMoves(db.moves, found, db.songs);
}

ipcMain.handle('launchFiles', () => readSongs(process.argv.slice(1)));
ipcMain.handle('openDropped', (_, paths) => readSongs(paths.filter(Boolean)));
const load = async () => {
  let text;
  try { text = await fs.readFile(dbFile(), 'utf8'); } catch { return db; }
  try { db = JSON.parse(text); } catch { await backup('damaged'); return db; }
  // Libraries from 0.2 have no track IDs yet
  const missing = db.songs.filter((s) => !s.id);
  if (missing.length) {
    await backup('before-ids');
    let added = 0;
    for (const s of missing) if ((s.id = await trackId(fileURLToPath(s.url)))) added++;
    if (added) await save();
  }
  return db;
};
ipcMain.handle('load', () => changing(async () => {
  await load();
  db.auto = defaultFolders();
  await fs.mkdir(inDownloads(), { recursive: true }).catch(() => {});
  return db;
}));
ipcMain.handle('addFolder', async () => {
  const r = await dialog.showOpenDialog({ properties: ['openDirectory'] });
  if (r.canceled) return db;
  return changing(async () => {
    const dir = r.filePaths[0];
    const found = await scan(dir, []);
    const before = [...db.songs];
    const known = new Set(db.songs.map((s) => s.url));
    db.folders = [...new Set([...(db.folders || []), dir])];
    db.excluded = (db.excluded || []).filter((f) => f !== dir);
    db.songs.push(...found.filter((s) => !known.has(s.url)));
    await applyMoves(before);
    db.moves = mergeMoves(db.moves, {}, db.songs);
    await save();
    return db;
  });
});
ipcMain.handle('removeFolder', (_, dir) => changing(async () => {
  const prefix = pathToFileURL(path.join(dir, path.sep)).href;
  db.songs = db.songs.filter((s) => !s.url.startsWith(prefix));
  db.folders = (db.folders || []).filter((f) => f !== dir);
  // Remembered, so that scanning a parent folder does not bring it back
  db.excluded = [...new Set([...(db.excluded || []), dir])];
  await save();
  return db;
}));
// Returns null when nothing changed
ipcMain.handle('rescan', () => changing(async () => {
  const skip = db.excluded || [];
  const roots = [...new Set([...(db.folders || []), ...defaultFolders().filter((d) => !skip.includes(d))])];
  // All folders are read before anything changes, so a file moved between folders is found
  const before = [...db.songs];
  const songs = await refreshSongs(db.songs, roots, skip);
  if (!songs) return null;
  await backup('before-auto-scan');
  db.songs = songs;
  await applyMoves(before);
  db.moves = mergeMoves(db.moves, {}, db.songs);
  await save();
  return db;
}));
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
  const songs = await readSongs(argv.slice(1).filter((a) => !a.startsWith('-')).map((a) => (a.startsWith('file:') ? a : path.resolve(cwd, a))));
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
    width: shape.window[0], height: shape.window[1], show: false, frame: false, transparent: true, resizable: false,
    skipTaskbar: true, focusable: false, hasShadow: false,
    webPreferences: { preload: path.join(__dirname, 'preload.cjs') }
  });
  island.setAlwaysOnTop(true, 'screen-saver');
  island.loadFile(path.join(__dirname, 'dist', 'index.html'), { query: { island: '1' } });
  let last = {};
  let look = { size: 1, pos: 'center', on: true };
  const place = () => {
    const { x, y, width } = screen.getDisplayMatching(win.getNormalBounds()).workArea;
    const w = Math.round(shape.window[0] * look.size);
    const h = Math.round(shape.window[1] * look.size);
    const left = { left: x, center: x + (width - w) / 2, right: x + width - w }[look.pos];
    let at = { x: Math.round(left ?? x + (width - w) / 2), y };
    // A dragged position is pulled back on screen if the monitor layout has changed
    if (look.pos === 'custom' && look.xy) at = clamp(look.xy, w, h, screen.getDisplayNearestPoint(look.xy).workArea);
    island.setBounds({ ...at, width: w, height: h });
    island.webContents.setZoomFactor(look.size);
  };
  ipcMain.on('appearance', (_, a) => { look = a; nativeTheme.themeSource = a.theme; });
  let watch;
  let drag;
  const stopDrag = () => {
    if (!drag) return;
    clearInterval(drag.timer);
    const moved = drag.moved;
    drag = null;
    if (!moved || island.isDestroyed()) return;
    const { x, y } = island.getBounds();
    look = { ...look, pos: 'custom', xy: { x, y } };
    win.webContents.send('islandMoved', { x, y });
  };
  // The window follows the pointer while the button is held
  ipcMain.on('drag', (_, start) => {
    stopDrag();
    if (!start) return;
    const from = screen.getCursorScreenPoint();
    const home = island.getBounds();
    drag = { moved: false };
    drag.timer = setInterval(() => {
      if (island.isDestroyed()) return clearInterval(drag?.timer);
      const c = screen.getCursorScreenPoint();
      if (!drag.moved && Math.abs(c.x - from.x) + Math.abs(c.y - from.y) < 5) return;
      drag.moved = true;
      const area = screen.getDisplayNearestPoint(c).workArea;
      island.setBounds({ ...clamp({ x: home.x + c.x - from.x, y: home.y + c.y - from.y }, home.width, home.height, area), width: home.width, height: home.height });
    }, 16);
  });
  const passThrough = (on) => {
    island.setIgnoreMouseEvents(on, { forward: true });
    clearInterval(watch);
    if (on) return;
    watch = setInterval(() => {
      if (island.isDestroyed()) return clearInterval(watch);
      if (drag) return;
      const c = screen.getCursorScreenPoint();
      const b = island.getBounds();
      const inside = isInside(c, b, look.size);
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
    island.webContents.send('art', art);
  });
  win.on('restore', () => { stopDrag(); collapse(); island.hide(); });
  win.on('closed', () => island.destroy());
  ipcMain.on('state', (_, s) => { last = s; if (!island.isDestroyed()) island.webContents.send('state', s); });
  // Artwork is large, so it is sent only when it changes
  let art = null;
  ipcMain.on('art', (_, data) => { art = data; if (!island.isDestroyed()) island.webContents.send('art', data); });
  island.webContents.on('did-finish-load', () => { island.webContents.send('state', last); island.webContents.send('art', art); });
  ipcMain.on('command', (_, c) => (c === 'open' ? win.restore() : win.webContents.send('command', c)));
  ipcMain.on('passThrough', (_, on) => passThrough(on));
});
app.on('window-all-closed', () => app.quit());
