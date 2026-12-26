// Format conversion with FFmpeg, and backup files
const { app, ipcMain, dialog } = require('electron');
const fs = require('fs/promises');
const path = require('path');
const crypto = require('crypto');
const { execFile } = require('child_process');
const { pathToFileURL, fileURLToPath } = require('url');
// FFmpeg is not bundled: the copy installed on the user's PC is used
const ffmpeg = 'ffmpeg';

ipcMain.handle('playable', async (_, url) => {
  const out = path.join(app.getPath('temp'), 'vinylume', crypto.createHash('md5').update(url).digest('hex') + '.flac');
  try { await fs.access(out); return pathToFileURL(out).href; } catch {}
  await fs.mkdir(path.dirname(out), { recursive: true });
  const part = out + '.part';
  return new Promise((done) => execFile(ffmpeg, ['-y', '-v', 'error', '-i', fileURLToPath(url), '-vn', '-ar', '48000', '-f', 'flac', part],
    async (err) => {
      if (err) return done(null);
      await fs.rename(part, out);
      done(pathToFileURL(out).href);
    }));
});

const filters = [{ name: 'Vinylume backup', extensions: ['json'] }];
ipcMain.handle('backup', async (_, data) => {
  const r = await dialog.showSaveDialog({ defaultPath: 'vinylume-backup.json', filters });
  if (r.canceled) return false;
  const lib = await fs.readFile(path.join(app.getPath('userData'), 'library.json'), 'utf8').then(JSON.parse).catch(() => ({}));
  const { jamendo, ...safe } = data;
  await fs.writeFile(r.filePath, JSON.stringify({ data: safe, playlists: lib.playlists || {} }));
  return true;
});
ipcMain.handle('readBackup', async () => {
  const r = await dialog.showOpenDialog({ properties: ['openFile'], filters });
  if (r.canceled) return null;
  return fs.readFile(r.filePaths[0], 'utf8').then(JSON.parse).catch(() => null);
});
