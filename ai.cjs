// Lyrics and AI explanation. Runs in the main process so the API key stays out of the page.
const { app, ipcMain, safeStorage, net } = require('electron');
const fs = require('fs/promises');
const path = require('path');
const { fileURLToPath } = require('url');

const file = () => path.join(app.getPath('userData'), 'ai.json');
const read = async () => { try { return JSON.parse(await fs.readFile(file(), 'utf8')); } catch { return {}; } };

ipcMain.handle('lyrics', async (_, song) => {
  try {
    const local = fileURLToPath(song.url).replace(/\.[^.]+$/, '.lrc'); return { text: await fs.readFile(local, 'utf8') }; } catch {}
  try {
    const q = new URLSearchParams({ track_name: song.title, artist_name: song.artist });
    const r = await net.fetch(`https://lrclib.net/api/search?${q}`);
    if (!r.ok) throw new Error();
    const list = await r.json();
    const hit = list.find((x) => x.syncedLyrics) || list[0];
    return { text: hit?.syncedLyrics || hit?.plainLyrics || '' };
  } catch { return { error: 'Could not reach the lyrics service. Check your internet.' }; }
});

ipcMain.handle('aiInfo', async () => {
  const c = await read();
  return { provider: c.provider || 'openrouter', model: c.model || '', hasKey: !!c.key };
});
ipcMain.handle('aiSave', async (_, { provider, model, key }) => {
  const old = await read();
  if (key && !safeStorage.isEncryptionAvailable()) return false;
  const stored = key ? safeStorage.encryptString(key).toString('base64') : provider === old.provider ? old.key : '';
  await fs.writeFile(file(), JSON.stringify({ provider, model, key: stored }));
  return true;
});
ipcMain.handle('explain', async (_, { title, artist, lyrics }) => {
  const c = await read();
  if (!c.key) return { error: 'Add your API key in AI setup first.' };
  try {
    const key = safeStorage.decryptString(Buffer.from(c.key, 'base64'));
    const prompt = `Explain the meaning and mood of "${title}" by ${artist} in under 150 words, plain text, without quoting the lyrics.\n\n${lyrics}`;
    const google = c.provider === 'google';
    const url = google
      ? `https://generativelanguage.googleapis.com/v1beta/models/${c.model || 'gemini-flash-latest'}:generateContent`
      : 'https://openrouter.ai/api/v1/chat/completions';
    const r = await net.fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(google ? { 'x-goog-api-key': key } : { Authorization: `Bearer ${key}` }) },
      body: JSON.stringify(google
        ? { contents: [{ parts: [{ text: prompt }] }] }
        : { model: c.model || 'openrouter/free', messages: [{ role: 'user', content: prompt }] })
    });
    const data = await r.json();
    if (!r.ok) return { error: data.error?.message || `Request failed (${r.status}).` };
    const text = google ? data.candidates?.[0]?.content?.parts?.map((p) => p.text).join('') : data.choices?.[0]?.message?.content;
    return text ? { text } : { error: 'The model sent an empty answer. Try another model.' };
  } catch { return { error: 'Could not reach the AI service. Check your internet and key.' }; }
});
