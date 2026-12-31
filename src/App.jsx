import { useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { useCover } from './useCover.js';
import { usePlayer } from './usePlayer.js';
import Lyrics from './Lyrics.jsx';
import Settings from './Settings.jsx';
import { spring, useEqualizer, useSettings } from './settings.js';
import Home from './Home.jsx';
import { useStats } from './useStats.js';
import Online from './Online.jsx';
import Devices from './Devices.jsx';
import Pick from './Pick.jsx';
import Controls from './Controls.jsx';
import { useLyricLine } from './useLyricLine.js';
import { remapList } from './core/moves.mjs';
import Video from './Video.jsx';
import { useVideo } from './useVideo.js';
import DropInbox from './DropInbox.jsx';
import DropLayer from './DropLayer.jsx';
import { useDrop } from './useDrop.js';
import Wave from './Wave.jsx';
import DropIntro from './DropIntro.jsx';
import { useFileDrop } from './useFileDrop.js';
import { Icon } from './icons.jsx';

const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export default function App() {
  const p = usePlayer();
  const [s, set] = useSettings();
  const { cover, loading: coverLoading } = useCover(p.song?.url, s.hue);
  useEqualizer(p.audio, s.eq);
  const lyric = useLyricLine(p.song, p.time, s.islandLyric);
  useEffect(() => { p.audio.defaultPlaybackRate = p.audio.playbackRate = s.rate; }, [s.rate]);
  useEffect(() => {
    const key = (e) => {
      if (/INPUT|SELECT|BUTTON/.test(e.target.tagName)) return;
      if (e.code === 'Space') { e.preventDefault(); p.toggle(); }
      if (e.ctrlKey && e.key === 'ArrowRight') p.step(1);
      if (e.ctrlKey && e.key === 'ArrowLeft') p.step(-1);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });
  const [db, setDb] = useState({ songs: [], playlists: {} });
  const [view, setView] = useState('Home');
  const [query, setQuery] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [devices, setDevices] = useState(false);
  const [noSide, setNoSide] = useState(false);
  const [favs, setFavs] = useState(() => { try { return JSON.parse(localStorage.getItem('favorites')) || []; } catch { return []; } });
  const [slim, setSlim] = useState(false);
  const icons = { Home: 'home', Library: 'library', Queue: 'queue', Favorites: 'heart', Online: 'online', Lyrics: 'lyrics', Settings: 'settings' };
  const [stats, remapStats] = useStats(p.song?.url, p.playing);
  const panel = view === 'Online' || view === 'Home' || view === 'Lyrics' || view === 'Settings';
  useEffect(() => {
    window.api.onCommand((c) => c.startsWith('vol:') ? (p.audio.volume = Math.min(1, Math.max(0, p.audio.volume + +c.slice(4)))) : c.startsWith('seek:') ? p.seek(+c.slice(5)) : ({ like, shuffle: p.flipShuffle, repeat: p.flipRepeat, toggle: p.toggle, next: () => p.step(1), prev: () => p.step(-1) })[c]?.());
  });
  useEffect(() => {
    window.api.sendState({ title: p.song?.title, artist: p.song?.artist, playing: p.playing, shuffle: p.shuffle, repeat: p.repeat, liked: favs.includes(p.song?.url),
      canLike: !!p.song && !p.song.url.startsWith('http'), upNext: p.upNext?.title, speed: s.speed, theme: s.theme, style: s.style, time: p.time, duration: p.duration, lyric, peek: s.islandPeek, volume: p.audio.volume,
      hue: document.documentElement.style.getPropertyValue('--hue') });
  });
  useEffect(() => { window.api.sendArt(cover); }, [cover]);
  useEffect(() => { window.api.onIslandMoved((islandXY) => set({ islandPos: 'custom', islandXY })); }, []);
  useEffect(() => {
    const start = (songs) => songs.length && p.play(songs, 0);
    window.api.onOpenFiles(start);
    window.api.launchFiles().then(start);
  }, []);
  // 2. album art for the Windows media controls
  useEffect(() => {
    if (!p.song) return;
    const { title, artist, album } = p.song;
    navigator.mediaSession.metadata = new MediaMetadata({ title, artist, album,
      artwork: cover ? [{ src: cover, sizes: '512x512', type: cover.slice(5, cover.indexOf(';')) }] : [] });
  }, [p.song?.url, cover]);
  // Carries favorites and stats over when the library reports moved files
  const applyLibrary = (next) => {
    if (next.moves && Object.keys(next.moves).length) {
      for (const k of ['favorites', 'stats']) {
        if (!localStorage.getItem(`${k}.bak`)) localStorage.setItem(`${k}.bak`, localStorage.getItem(k) || '');
      }
      setFavs((old) => {
        const list = remapList(old, next.moves);
        localStorage.setItem('favorites', JSON.stringify(list));
        return list;
      });
      remapStats(next.moves);
    }
    setDb(next);
  };
  useEffect(() => { window.api.load().then(applyLibrary); }, []);
  const [scanning, setScanning] = useState(false);
  const refresh = async () => {
    setScanning(true);
    try { const next = await window.api.rescan(); if (next) applyLibrary(next); } finally { setScanning(false); }
  };
  useEffect(() => {
    if (!s.autoScan) return;
    refresh();
    const timer = setInterval(refresh, 4 * 60 * 1000);
    return () => clearInterval(timer);
  }, [s.autoScan]);

  const lists = db.playlists;
  const saveLists = (playlists) => { setDb({ ...db, playlists }); window.api.savePlaylists(playlists); };
  const source = view === 'Library' ? db.songs
    : view === 'Queue' ? p.queue
    : view === 'Favorites' ? db.songs.filter((s) => favs.includes(s.url))
    : (lists[view] || []).map((u) => db.songs.find((s) => s.url === u)).filter(Boolean);
  const shown = source.filter((s) =>
    `${s.title} ${s.artist} ${s.album}`.toLowerCase().includes(query.toLowerCase()));

  const like = () => {
    if (!p.song || p.song.url.startsWith('http')) return;
    const next = favs.includes(p.song.url) ? favs.filter((u) => u !== p.song.url) : [...favs, p.song.url];
    setFavs(next);
    localStorage.setItem('favorites', JSON.stringify(next));
  };
  const video = useVideo(p);
  const [drop, runDrop] = useDrop();
  const files = useFileDrop(p, s.dropAnim);
  useEffect(() => {
    window.api.onDropPause(() => p.audio.pause());
    window.api.onDropPlay(({ song, positionMs, playing, handoffId }) => {
      p.audio.addEventListener('playing', () => {
        p.audio.currentTime = positionMs / 1000;
        if (!playing) p.audio.pause();
        window.api.dropPlaying(handoffId);
      }, { once: true });
      p.play([song], 0);
    });
  }, []);
  const playReceived = async (file) => { const songs = await window.api.dropReceived(file); if (songs.length) p.play(songs, 0); };
  const addFolder = async () => {
    setBusy(true);
    try { applyLibrary(await window.api.addFolder()); } finally { setBusy(false); }
  };
  const create = (e) => {
    e.preventDefault();
    const n = name.trim();
    if (n && !Object.keys(icons).includes(n) && !lists[n]) saveLists({ ...lists, [n]: [] });
    setName('');
  };
  const addTo = (n, url) => {
    if (n && !lists[n].includes(url)) saveLists({ ...lists, [n]: [...lists[n], url] });
  };

  return (
    <MotionConfig reducedMotion="user" transition={spring(s.speed)}>
    <div className={`app${slim ? ' slim' : ''}${view === 'Home' ? ' wide' : ''}${noSide ? ' noside' : ''}${s.discSide === 'left' ? ' disc-left' : ''}`}>
      <nav>
        <button onClick={() => setSlim(!slim)} title={slim ? 'Expand menu' : 'Collapse menu'}><Icon name={slim ? 'expand' : 'collapse'} /><em>Vinylume</em></button>
        {[...Object.keys(icons), ...Object.keys(lists)].map((v) => (
          <button key={v} className={v === view ? 'on' : ''} title={v} onClick={() => setView(v)}>
            {v === view && <motion.i layoutId="pill" className="pill" />}<Icon name={icons[v] || 'list'} /><em>{v}</em>
          </button>
        ))}
        <form onSubmit={create}>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="New playlist" />
        </form>
        <button className="fill" onClick={addFolder} disabled={busy}><Icon name="folder" /><em>{busy ? 'Scanning' : 'Add folder'}</em></button>
      </nav>

      <main>
        {view === 'Home' && <Home songs={db.songs} stats={stats} play={p.play} />}
        {view === 'Online' && <Online play={p.play} current={p.song?.url} />}
        {view === 'Lyrics' && <button className="swap" onClick={() => set({ discSide: s.discSide === 'left' ? 'right' : 'left' })}><Icon name="swap" />Swap disc and lyrics</button>}
        {view === 'Lyrics' && <Lyrics song={p.song} time={p.time} duration={p.duration} seek={p.seek} />}
        {view === 'Settings' && <Settings s={s} set={set} p={p} drop={drop} runDrop={runDrop} playReceived={playReceived} folders={[...new Set([...(db.folders || []), ...(db.auto || []).filter((f) => !db.excluded?.includes(f))])]}
          library={{ add: addFolder, rescan: refresh, scanning,
            remove: async (f) => setDb(await window.api.removeFolder(f)) }} />}
        {!panel && <>
        {lists[view] && <button onClick={() => { const { [view]: _, ...rest } = lists; saveLists(rest); setView('Library'); }}>Delete playlist</button>}
        {view === 'Library' && <button onClick={refresh} disabled={scanning}>{scanning ? 'Scanning' : 'Refresh'}</button>}
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search songs, artists, albums" />
        {!shown.length && <p>No songs here. Add a music folder or change your search.</p>}
        <motion.ul key={view} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }}>
          {shown.map((s, i) => (
            <li key={s.url + i} className={p.song?.url === s.url ? 'on' : ''}>
              <button className="row" data-drop={s.url} onClick={() => p.play(shown, i)}>
                <b>{s.title}{s.video && <small className="chip">Video</small>}</b><span>{s.artist}</span><span>{s.album}</span>
              </button>
              <button title="Add to queue" onClick={() => p.enqueue(s)}><Icon name="queue" /></button>
              <Pick placeholder="Add to" options={Object.keys(lists).map((n) => [n, n])} onChange={(n) => addTo(n, s.url)} />
            </li>
          ))}
        </motion.ul>
        </>}
      </main>

      <aside>
        <AnimatePresence mode="popLayout">
          <motion.div key={p.song?.url || 'none'} initial={{ scale: 0.6, opacity: 0, x: 60 }}
            animate={{ scale: p.playing ? 1.05 : 0.92, opacity: 1, x: 0 }} exit={{ scale: 0.6, opacity: 0, x: -60 }}>
            <div className={'disc' + (p.playing ? ' spin' : '')} data-drop={p.song?.url}>
              {cover && <img className="fade-in" draggable="false" src={cover} alt="Album art" />}
              {coverLoading && <span className="skeleton" aria-hidden="true" />}
            </div>
          </motion.div>
        </AnimatePresence>
        <AnimatePresence>
          {video.isVideo && (
            <motion.button className="expand fill" title="Fullscreen" onClick={video.expand} initial={{ scale: 0 }} animate={{ scale: 1 }}
              exit={{ scale: 0 }} whileHover={{ scale: 1.12 }} whileTap={{ scale: 0.9 }}><Icon name="grow" /> Fullscreen</motion.button>
          )}
        </AnimatePresence>
        <b>{p.song?.title || 'Nothing playing'}</b>
        <span>{p.song?.artist}</span>
        {p.song && <small className="chip">{[p.song.khz && `${p.song.khz} kHz`, p.song.kbps && `${p.song.kbps} kbps`,
          p.song.url.startsWith('http') ? 'Online' : p.song.url.split('.').pop().toUpperCase()].filter(Boolean).join(' | ')}</small>}
      </aside>

      <footer>
        <Controls p={p} liked={favs.includes(p.song?.url)} like={like} />
        <span>{clock(p.time)}</span>
        <Wave time={p.time} duration={p.duration} playing={p.playing} seek={p.seek} />
        <span>{clock(p.duration)}</span>
        <button title={noSide ? 'Show side panel' : 'Hide side panel'} onClick={() => setNoSide(!noSide)}><Icon name="panel" /></button>
        <button title="Connect device" onClick={() => setDevices(!devices)}><Icon name="headphones" /></button>
      </footer>
      <Video p={p} open={video.open && !files.intro?.video} close={video.close} fix={video.fix} cancel={video.cancel}
        liked={favs.includes(p.song?.url)} like={like} />
      <DropIntro {...files} cover={cover} />
      <DropInbox d={drop} run={runDrop} />
      <DropLayer d={drop} run={runDrop} songs={db.songs} current={p.song} />
      <AnimatePresence>
        {devices && <Devices audio={p.audio} playing={p.playing} close={() => setDevices(false)} />}
      </AnimatePresence>
    </div>
    </MotionConfig>
  );
}
