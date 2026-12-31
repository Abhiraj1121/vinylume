const { app, BrowserWindow, safeStorage } = require('electron');
app.setPath('userData', process.env.DROP_DIR);
app.setPath('music', process.env.DROP_DIR);
for (const n of ['videos', 'downloads']) app.setPath(n, require('path').join(process.env.DROP_DIR, n));
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.commandLine.appendSwitch('disable-audio-output');
// Test machines have no keyring, so a stand-in is used here only
if (process.platform === 'linux') {
  safeStorage.isEncryptionAvailable = () => true;
  safeStorage.getSelectedStorageBackend = () => 'test';
  safeStorage.encryptString = (t) => Buffer.from(t);
  safeStorage.decryptString = (b) => b.toString();
}
// DROP_LOOPBACK=1 keeps the test on this computer, for machines without a private network address
if (process.env.DROP_LOOPBACK) require('os').networkInterfaces = () => ({ lo: [{ family: 'IPv4', internal: false, address: '127.0.0.1' }] });
require('../main.cjs');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
app.whenReady().then(async () => {
  const win = BrowserWindow.getAllWindows().find((w) => w.isResizable());
  const js = (code) => win.webContents.executeJavaScript(code);
  await wait(2500);
  const before = await js('window.api.dropState()');
  await js(`document.querySelector('nav button[title="Settings"]').click()`);
  await wait(500);
  await js(`[...document.querySelectorAll('.menu button')].find((b) => b.textContent.includes('Vinylume Drop')).click()`);
  await wait(500);
  await js(`document.querySelector('.drop input[type=checkbox]').click()`);
  let seen = false;
  for (let i = 0; i < 40 && !seen; i++) { await wait(500); seen = await js("!!document.querySelector('.peer')"); }
  const on = await js('window.api.dropState()');
  // The copy with the lower ID starts pairing; both confirm the code they are shown
  const other = on.peers[0]?.id;
  await wait(1500);
  if (other && on.id < other) await js(`window.api.dropPair('${other}')`);
  let code = '';
  for (let i = 0; i < 30 && !code; i++) { await wait(500); code = await js("document.querySelector('.code strong')?.textContent || ''"); }
  if (code) await js("document.querySelector('.code .fill').click()");
  let paired = false;
  for (let i = 0; i < 30 && !paired; i++) { await wait(500); paired = await js("!!document.querySelector('.peer.paired')"); }
  console.log('CODE', code);
  // One copy sends a song, then hands playback over; the other accepts both
  const path = require('path');
  const fs = require('fs');
  let moved = false;
  if (paired && on.id < other) {
    const file = path.join(process.env.DROP_DIR, 'Throw Test.wav');
    require('./wav.cjs')(file);
    const url = require('url').pathToFileURL(file).href;
    await js(`window.api.dropSend('${other}', '${url}')`);
    for (let i = 0; i < 60 && !moved; i++) { await wait(500); moved = await js("window.api.dropState().then((s) => s.sending.some((j) => j.status === 'Sent'))"); }
    await js(`window.api.onDropPause(() => { window.handedOver = true; }); window.api.dropHandoff('${other}', '${url}', 'Throw Test', '')`);
    let handed = false;
    for (let i = 0; i < 60 && !handed; i++) { await wait(500); handed = await js('!!window.handedOver'); }
    moved = moved && handed;
  } else {
    for (let i = 0; i < 90 && !moved; i++) {
      await wait(500);
      await js("document.querySelector('.card-drop:not(.small-card) .fill')?.click()");
      moved = await js("document.querySelector('aside b').textContent === 'Throw Test'");
    }
    moved = moved && fs.existsSync(path.join(process.env.DROP_DIR, 'Vinylume Drop', 'Throw Test.wav'));
  }
  console.log('MOVED', moved);
  await wait(4000);
  if (process.env.SHOT) require('fs').writeFileSync(process.env.SHOT, (await win.webContents.capturePage()).toPNG());
  await wait(3000);
  const off = await js('window.api.dropEnable(false)');
  const ok = !before.enabled && seen && paired && moved && !off.enabled && off.peers.length === 0;
  console.log(ok ? 'DROP PASS' : `DROP FAIL ${JSON.stringify({ before, on })}`);
  app.exit(ok ? 0 : 1);
});
