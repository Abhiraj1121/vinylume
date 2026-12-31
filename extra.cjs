// Format conversion with FFmpeg, and backup files
const { app, ipcMain, dialog } = require('electron');
const fs = require('fs/promises');
const path = require('path');
const crypto = require('crypto');
const { execFile, spawn } = require('child_process');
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

// Keeps the picture as it is and re-encodes only the sound, for AC3 and DTS videos
let job;
const stop = () => { job?.kill(); job = null; };
ipcMain.on('cancelFix', stop);
ipcMain.handle('fixSound', async (e, url) => {
  stop();
  const input = fileURLToPath(url);
  const { size, mtimeMs } = await fs.stat(input);
  const name = crypto.createHash('md5').update(`${url}|${size}|${mtimeMs}`).digest('hex');
  const out = path.join(app.getPath('temp'), 'vinylume', `${name}.video.mkv`);
  try { await fs.access(out); return { url: pathToFileURL(out).href }; } catch {}
  await fs.mkdir(path.dirname(out), { recursive: true });
  const part = out + '.part';
  return new Promise((done) => {
    const child = spawn(ffmpeg, ['-y', '-v', 'error', '-progress', 'pipe:1', '-i', input, '-map', '0:v:0', '-map', '0:a:0?',
      '-c:v', 'copy', '-c:a', 'aac', '-ac', '2', '-f', 'matroska', part]);
    job = child;
    child.stdout.on('data', (data) => {
      const time = [...String(data).matchAll(/out_time_us=(\d+)/g)].pop();
      if (time && !e.sender.isDestroyed()) e.sender.send('progress', time[1] / 1e6);
    });
    child.stderr.resume();
    child.on('error', () => done({ error: `This sound format needs FFmpeg. ${process.platform === 'win32' ? 'Run "winget install ffmpeg"' : 'Install the ffmpeg package'}, then restart Vinylume.` }));
    child.on('close', async (code, signal) => {
      if (code === 0) { await fs.rename(part, out); return done({ url: pathToFileURL(out).href }); }
      await fs.rm(part, { force: true });
      done(signal || job !== child ? { cancelled: true } : { error: 'FFmpeg could not convert the sound of this video.' });
    });
  });
});
// Converted videos are large, so they are removed when the app closes
app.on('will-quit', () => {
  stop();
  const fsSync = require('fs');
  const dir = path.join(app.getPath('temp'), 'vinylume');
  try { for (const f of fsSync.readdirSync(dir)) if (f.includes('.video.')) fsSync.rmSync(path.join(dir, f), { force: true }); } catch {}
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
