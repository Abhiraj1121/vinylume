const { app, BrowserWindow, dialog } = require('electron');
const assert = require('assert/strict');
const path = require('path');

const root = process.env.SMOKE_DIR;
app.setPath('userData', path.join(root, 'profile'));
// Keeps automatic scanning away from the real folders
for (const n of ['music', 'videos', 'downloads']) app.setPath(n, path.join(root, 'default', n));
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [root] });

// Test machines have no keyring, so a stand-in is used here only
if (process.platform === 'linux') {
  const { safeStorage } = require('electron');
  safeStorage.isEncryptionAvailable = () => true;
  safeStorage.getSelectedStorageBackend = () => 'test';
  safeStorage.encryptString = (t) => Buffer.from(t);
  safeStorage.decryptString = (b) => b.toString();
}

const errors = [];
app.on('web-contents-created', (_, wc) => {
  wc.on('console-message', (e) => e.level === 'error' && errors.push(e.message));
  wc.on('render-process-gone', () => errors.push('renderer crashed'));
});
require('../main.cjs');

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const js = (w, code) => w.webContents.executeJavaScript(code);
async function until(w, code, what) {
  for (let i = 0; i < 60; i++) {
    if (await js(w, code)) return;
    await wait(250);
  }
  throw new Error('Timed out: ' + what);
}
const click = (w, selector) => js(w, `document.querySelector('${selector}').click()`);

app.whenReady().then(async () => {
  try {
    const all = BrowserWindow.getAllWindows();
    const win = all.find((w) => w.isResizable());
    const island = all.find((w) => !w.isResizable());
    await until(win, "!!document.querySelector('nav .fill')", 'app window loads');
    await click(win, 'nav .fill');
    await until(win, "!!document.querySelector('.track')", 'scanned song appears');
    await click(win, '.track');
    await until(win, "document.querySelector('aside b').textContent === 'Smoke Test'", 'song starts');
    await until(win, "JSON.parse(localStorage.getItem('settings')).theme === 'dark'", 'settings are saved');
    await until(win, "Object.values(JSON.parse(localStorage.getItem('stats') || '{}')).some((d) => d.sec > 0)", 'stats are recorded');
    await js(win, "localStorage.setItem('settings', JSON.stringify({ theme: 'light' })); location.reload()");
    await wait(500);
    await until(win, "document.documentElement.dataset.theme === 'light'", 'settings are restored after reload');
    // Upgrade path: a library without IDs gets them, with a backup, and data follows a moved file
    const fs = require('fs');
    const lib = path.join(root, 'profile', 'library.json');
    const old = JSON.parse(fs.readFileSync(lib, 'utf8'));
    old.songs.forEach((s) => delete s.id);
    old.playlists = { Mine: [old.songs[0].url] };
    fs.writeFileSync(lib, JSON.stringify(old));
    await js(win, `localStorage.setItem('favorites', JSON.stringify([${JSON.stringify(old.songs[0].url)}])); location.reload()`);
    await wait(500);
    await until(win, "!!document.querySelector('.track')", 'old library loads');
    assert.ok(fs.existsSync(path.join(root, 'profile', 'library.before-ids.json')), 'backup before adding IDs');
    assert.ok(JSON.parse(fs.readFileSync(lib, 'utf8')).songs.every((s) => s.id), 'IDs added');
    fs.renameSync(path.join(root, 'Smoke Test.wav'), path.join(root, 'Moved.wav'));
    await js(win, 'window.api.rescan()');
    await js(win, 'location.reload()');
    await wait(500);
    await until(win, "(localStorage.getItem('favorites') || '').includes('Moved.wav')", 'favorite follows the file');
    assert.ok(JSON.parse(fs.readFileSync(lib, 'utf8')).playlists.Mine[0].endsWith('Moved.wav'), 'playlist follows the file');

    await js(win, "localStorage.setItem('settings', JSON.stringify({ discSide: 'left' })); location.reload()");
    await wait(500);
    await until(win, "!!document.querySelector('.app.disc-left')", 'disc side is restored');

    // Grab the song that is playing and throw it at the practice bubble
    await until(win, "!!document.querySelector('.track')", 'home shows songs');
    await click(win, '.track');
    await until(win, "!!document.querySelector('.disc[data-drop]')", 'a song is playing');
    await click(win, '.droplet-button');
    await until(win, "!!document.querySelector('.bubbles button')", 'drop opens');
    await click(win, '.bubbles > button');
    await until(win, "!!document.querySelector('.bubble i')", 'drop turns on');
    await wait(700);
    await js(win, `(async () => {
      const fire = (el, type, x, y) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, button: 0, clientX: x, clientY: y }));
      const from = document.querySelector('[data-drop]');
      const a = from.getBoundingClientRect();
      const b = document.querySelector('.bubble i').getBoundingClientRect();
      fire(from, 'pointerdown', a.x + 5, a.y + 5);
      fire(window, 'pointermove', a.x + 40, a.y + 40);
      await new Promise((r) => setTimeout(r, 150));
      fire(window, 'pointermove', b.x + 32, b.y + 32);
      fire(window, 'pointerup', b.x + 32, b.y + 32);
    })()`);
    await until(win, "(document.querySelector('.bubbles .note')?.textContent || '').includes('was not sent')", 'thrown song lands, marked as preview');
    await js(win, 'window.api.dropEnable(false)');

    const fs2 = require('fs');
    const dropped = [path.join(root, 'Drop One.wav'), path.join(root, 'notes.txt'), path.join(root, 'Drop Two.wav')];
    fs2.copyFileSync(path.join(root, 'Moved.wav'), dropped[0]);
    fs2.copyFileSync(path.join(root, 'Moved.wav'), dropped[2]);
    fs2.writeFileSync(dropped[1], 'x');
    win.webContents.debugger.attach();
    const dragIn = async () => {
      for (const type of ['dragEnter', 'dragOver', 'drop']) {
        await win.webContents.debugger.sendCommand('Input.dispatchDragEvent', { type, x: 300, y: 200, data: { items: [], files: dropped, dragOperationsMask: 1 } });
      }
    };
    await dragIn();
    await until(win, "!!document.querySelector('.intro-vinyl')", 'sleeve animation shows');
    await until(win, "document.querySelector('aside b').textContent === 'Drop One'", 'dropped file plays');
    await until(win, "(document.querySelector('.drop-note')?.textContent || '').startsWith('1 file')", 'unsupported file is reported');
    await until(win, "!document.querySelector('.intro')", 'animation ends');
    await js(win, "localStorage.setItem('settings', JSON.stringify({ dropAnim: false })); location.reload()");
    await wait(500);
    await until(win, "!!document.querySelector('.track')", 'reload');
    await js(win, "window.sawIntro = false; new MutationObserver(() => { if (document.querySelector('.intro')) window.sawIntro = true; }).observe(document.body, { childList: true, subtree: true })");
    await dragIn();
    await until(win, "document.querySelector('aside b').textContent === 'Drop One'", 'plays with animations off');
    assert.equal(await js(win, 'window.sawIntro'), false, 'no animation when off');
    win.webContents.debugger.detach();

    await until(island, "!!document.querySelector('.island')", 'island loads');
    await until(island, "document.querySelector('.island b').textContent.length > 0", 'island gets state');
    await js(island, "window.api.command('shuffle')");
    await until(win, "document.querySelector('.toggles button[title=Shuffle]').getAttribute('aria-pressed') === 'true'", 'island toggles shuffle');
    win.emit('minimize');
    const { screen } = require('electron');
    const real = screen.getCursorScreenPoint;
    const start = island.getBounds();
    screen.getCursorScreenPoint = () => ({ x: 500, y: 20 });
    await js(island, 'window.api.drag(true)');
    await wait(100);
    screen.getCursorScreenPoint = () => ({ x: 440, y: 120 });
    await wait(150);
    await js(island, 'window.api.drag(false)');
    await until(win, "JSON.parse(localStorage.getItem('settings')).islandPos === 'custom'", 'dragged position is saved');
    assert.equal(island.getBounds().y, start.y + 100, 'island moved');
    screen.getCursorScreenPoint = real;
    assert.deepEqual(errors, [], 'console errors');
    console.log('SMOKE PASS');
    app.exit(0);
  } catch (error) {
    console.error('SMOKE FAIL:', error.message, errors);
    app.exit(1);
  }
});
