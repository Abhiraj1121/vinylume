// Batch 3.1: which video formats can Vinylume's engine play on this PC?
// Run: npm run codec-test            (makes samples if FFmpeg is installed)
//      npm run codec-test -- <folder> (also tests your own videos)
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { pathToFileURL } = require('url');

const VIDEO = { 'H.264': ['libx264'], HEVC: ['libx265'], AV1: ['libsvtav1', 'libaom-av1'], VP9: ['libvpx-vp9'] };
const AUDIO = { AAC: 'aac', Opus: 'libopus', AC3: 'ac3', DTS: 'dca' };
const CASES = [['mp4', 'H.264', 'AAC'], ['mp4', 'HEVC', 'AAC'], ['mp4', 'AV1', 'AAC'], ['mp4', 'H.264', 'AC3'],
  ['mkv', 'H.264', 'AAC'], ['mkv', 'HEVC', 'AAC'], ['mkv', 'AV1', 'Opus'], ['mkv', 'H.264', 'AC3'], ['mkv', 'H.264', 'DTS'],
  ['webm', 'VP9', 'Opus'], ['webm', 'AV1', 'Opus']];

function makeSample(dir, [box, video, audio]) {
  const out = path.join(dir, `${box}-${video}-${audio}.${box}`);
  for (const encoder of VIDEO[video]) {
    try {
      execFileSync('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', 'testsrc=size=320x180:rate=24:duration=2',
        '-f', 'lavfi', '-i', 'sine=duration=2', '-c:v', encoder, '-pix_fmt', 'yuv420p', '-c:a', AUDIO[audio],
        '-strict', '-2', '-ac', '2', '-ar', '48000', out], { stdio: 'ignore' });
      return out;
    } catch {}
  }
  return null;
}

// Runs inside the page: play for a moment and count what was actually decoded
const probe = (url) => `new Promise((done) => {
  const v = document.createElement('video');
  document.body.append(v);
  v.muted = true;
  const finish = (note) => {
    const picture = v.getVideoPlaybackQuality().totalVideoFrames > 0 && v.videoWidth > 0;
    const sound = v.webkitAudioDecodedByteCount > 0;
    v.remove();
    done({ picture, sound, note });
  };
  v.onerror = () => finish(v.error?.message || 'cannot open');
  v.src = ${JSON.stringify(url)};
  v.play().catch(() => {});
  setTimeout(() => finish(''), 2500);
})`;

app.whenReady().then(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vinylume-codecs-'));
  const page = path.join(dir, 'page.html');
  fs.writeFileSync(page, '<body></body>');
  const win = new BrowserWindow({ width: 480, height: 320 });
  await win.loadFile(page);

  const tests = [];
  let ffmpeg = true;
  try { execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' }); } catch { ffmpeg = false; }
  if (ffmpeg) for (const c of CASES) tests.push([c.join(' / '), makeSample(dir, c)]);
  for (const folder of process.argv.slice(2).filter((a) => !a.startsWith('-') && !a.endsWith('.cjs'))) {
    if (!fs.existsSync(folder) || !fs.statSync(folder).isDirectory()) continue;
    for (const f of fs.readdirSync(folder)) if (/\.(mp4|mkv|webm|mov|m4v|avi)$/i.test(f)) tests.push([f, path.join(folder, f)]);
  }

  const rows = [];
  for (const [name, file] of tests) {
    if (!file) { rows.push(`${name}: sample could not be made`); continue; }
    const r = await win.webContents.executeJavaScript(probe(pathToFileURL(file).href), true);
    rows.push(`${name}: picture ${r.picture ? 'YES' : 'no'}, sound ${r.sound ? 'YES' : 'no'}${r.note ? ` (${r.note.slice(0, 60)})` : ''}`);
  }
  const report = [`Vinylume codec report`, `${os.type()} ${os.release()}, Electron ${process.versions.electron}`,
    ffmpeg ? '' : 'FFmpeg not found: run "winget install ffmpeg", open a new terminal and try again.', ...rows].filter(Boolean).join('\n');
  const out = path.join(process.cwd(), 'codec-report.txt');
  fs.writeFileSync(out, report + '\n');
  console.log(`${report}\n\nSaved to ${out}`);
  win.destroy();
  fs.rmSync(dir, { recursive: true, force: true });
  app.exit(0);
});
