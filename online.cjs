// Jamendo search, online cover art, and links to Windows settings
const { app, ipcMain, net, shell, session } = require('electron');
const art = new Map();

app.whenReady().then(() => {
  // Lets the equalizer read streamed audio
  session.defaultSession.webRequest.onHeadersReceived({ urls: ['https://*.jamendo.com/*'] }, (d, done) => {
    const headers = Object.fromEntries(Object.entries(d.responseHeaders).filter(([k]) => k.toLowerCase() !== 'access-control-allow-origin'));
    done({ responseHeaders: { ...headers, 'Access-Control-Allow-Origin': ['*'] } });
  });
});

ipcMain.handle('search', async (_, { id, query }) => {
  try {
    const q = new URLSearchParams({ client_id: id, format: 'json', limit: '40', ...(query ? { search: query } : { order: 'popularity_week' }) });
    const data = await (await net.fetch(`https://api.jamendo.com/v3.0/tracks/?${q}`)).json();
    if (data.headers?.status !== 'success') return { error: data.headers?.error_message || 'Jamendo refused the request.' };
    return { songs: data.results.map((t) => {
      art.set(t.audio, t.image);
      return { url: t.audio, title: t.name, artist: t.artist_name, album: t.album_name || 'Single', license: t.license_ccurl };
    }) };
  } catch { return { error: 'Could not reach Jamendo. Check your internet.' }; }
});

ipcMain.handle('onlineCover', async (_, url) => {
  try {
    const r = await net.fetch(art.get(url));
    return `data:${r.headers.get('content-type')};base64,${Buffer.from(await r.arrayBuffer()).toString('base64')}`;
  } catch { return null; }
});
ipcMain.on('openSettings', (_, page) => {
  if (['bluetooth', 'network-wifi', 'sound'].includes(page)) shell.openExternal(`ms-settings:${page}`);
});
