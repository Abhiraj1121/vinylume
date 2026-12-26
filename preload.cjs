const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('api', {
  cover: (url) => ipcRenderer.invoke(url.startsWith('http') ? 'onlineCover' : 'cover', url),
  sendState: (s) => ipcRenderer.send('state', s),
  command: (c) => ipcRenderer.send('command', c),
  passThrough: (on) => ipcRenderer.send('passThrough', on),
  onState: (fn) => { ipcRenderer.removeAllListeners('state'); ipcRenderer.on('state', (_, s) => fn(s)); },
  onCommand: (fn) => { ipcRenderer.removeAllListeners('command'); ipcRenderer.on('command', (_, c) => fn(c)); },
  lyrics: (s) => ipcRenderer.invoke('lyrics', s),
  explain: (s) => ipcRenderer.invoke('explain', s),
  aiInfo: () => ipcRenderer.invoke('aiInfo'),
  aiSave: (c) => ipcRenderer.invoke('aiSave', c),
  appearance: (a) => ipcRenderer.send('appearance', a),
  removeFolder: (d) => ipcRenderer.invoke('removeFolder', d),
  search: (q) => ipcRenderer.invoke('search', q),
  openSettings: (p) => ipcRenderer.send('openSettings', p),
  playable: (u) => ipcRenderer.invoke('playable', u),
  rescan: () => ipcRenderer.invoke('rescan'),
  backup: (d) => ipcRenderer.invoke('backup', d),
  restore: async () => {
    const b = await ipcRenderer.invoke('readBackup');
    if (!b?.data) return null;
    await ipcRenderer.invoke('savePlaylists', b.playlists || {});
    return b.data;
  },
  launchFiles: () => ipcRenderer.invoke('launchFiles'),
  onOpenFiles: (fn) => { ipcRenderer.removeAllListeners('openFiles'); ipcRenderer.on('openFiles', (_, s) => fn(s)); },
  onCollapse: (fn) => { ipcRenderer.removeAllListeners('collapse'); ipcRenderer.on('collapse', () => fn()); },
  load: () => ipcRenderer.invoke('load'),
  addFolder: () => ipcRenderer.invoke('addFolder'),
  savePlaylists: (p) => ipcRenderer.invoke('savePlaylists', p)
});
