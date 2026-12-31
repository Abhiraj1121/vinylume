import { useState } from 'react';
import { motion } from 'motion/react';
import Pick from './Pick.jsx';
import DropSettings from './DropSettings.jsx';
import AiSetup from './AiSetup.jsx';
import { Icon } from './icons.jsx';
import { BANDS } from './settings.js';

const PRESETS = { Flat: [0, 0, 0, 0, 0], 'Bass boost': [7, 4, 0, 0, 0], Vocal: [-2, 0, 4, 3, 0], Treble: [0, 0, 0, 4, 7], Rock: [5, 2, -2, 2, 5] };
const COLORS = [['Violet', 260], ['Indigo', 232], ['Ocean', 205], ['Teal', 175], ['Forest', 130], ['Lime', 85], ['Amber', 40],
  ['Coral', 12], ['Crimson', 350], ['Rose', 325], ['AMOLED black', 260, 'amoled'], ['Monochrome', 250, 'mono']];
const PAGES = [
  ['General', 'Automatic folder scanning', 'file', 260],
  ['Music management', 'Folders and library refresh', 'folder', 205],
  ['Appearance', 'Style, theme, colors and motion', 'palette', 340],
  ['Playback', 'Speed, sleep timer and shortcuts', 'library', 320],
  ['Island', 'Visibility, size and position', 'home', 220],
  ['Vinylume Drop', 'Nearby devices and sharing', 'droplet', 195],
  ['Equalizer', 'Frequency bands and presets', 'eq', 40],
  ['AI integration', 'Provider, API key and model', 'ai', 185],
  ['Backup and restore', 'Save or recover your app data', 'file', 230],
  ['About', 'Version and formats', 'info', 210]
];

export default function Settings({ s, set, p, folders, library, drop, runDrop, playReceived }) {
  const [page, setPage] = useState(null);
  const [note, setNote] = useState('');
  const slider = (label, value, min, max, step, onChange) => (
    <label key={label}>{label}
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(+e.target.value)} />
    </label>
  );
  const choice = (label, value, options, onChange) => (
    <label>{label}
      <Pick value={value} options={options} onChange={onChange} />
    </label>
  );
  const check = (label, checked, onChange) => (
    <label className="check"><input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />{label}</label>
  );

  if (!page) return (
    <div className="menu">
      <h2>Settings</h2>
      {PAGES.map(([name, text, icon, hue], i) => (
        <motion.button key={name} onClick={() => { setNote(''); setPage(name); }}
          initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.96 }}
          transition={{ type: 'spring', stiffness: 320, damping: 16, delay: i * 0.03 }}>
          <i style={{ background: `hsl(${hue} 45% 32%)`, color: `hsl(${hue} 90% 86%)` }}><Icon name={icon} /></i>
          <span><b>{name}</b><span>{text}</span></span>
        </motion.button>
      ))}
    </div>
  );

  const pages = {
    General: <>
      {check('Scan folders automatically', s.autoScan, (autoScan) => set({ autoScan }))}
      <p>Every 4 minutes: Music, Videos, the Vinylume folder in Downloads, and the folders you added.</p>
      <button onClick={library.rescan} disabled={library.scanning}>{library.scanning ? 'Scanning' : 'Refresh now'}</button>
    </>,
    'Music management': <>
      <button className="fill" onClick={library.add}>Add folder</button>
      <button onClick={library.rescan}>Rescan folders</button>
      {folders.map((f) => <label key={f}>{f}<button onClick={() => library.remove(f)}>Remove from library</button></label>)}
    </>,
    Appearance: <>
      {choice('Style', s.style, [['material', 'Material'], ['glass', 'Liquid glass']], (style) => set({ style }))}
      {choice('Disc position', s.discSide, [['right', 'Right of lyrics'], ['left', 'Left of lyrics']], (discSide) => set({ discSide }))}
      {choice('Theme', s.theme, [['dark', 'Dark'], ['light', 'Light']], (theme) => set({ theme }))}
      {check('Take colors from album art', s.hue === null, (on) => set({ hue: on ? null : 260, palette: '' }))}
      <div className="presets">
        {COLORS.map(([n, hue, palette = '']) => (
          <button key={n} className={s.hue === hue && s.palette === palette ? 'fill' : ''} onClick={() => set({ hue, palette })}>
            <i className="dot" style={{ background: palette === 'amoled' ? '#000' : palette === 'mono' ? '#999' : `hsl(${hue} 70% 62%)` }} />{n}
          </button>
        ))}
      </div>
      {s.hue !== null && slider('Accent color', s.hue, 0, 359, 1, (hue) => set({ hue, palette: '' }))}
      {check('Drop animations', s.dropAnim, (dropAnim) => set({ dropAnim }))}
      {slider('Animation speed', s.speed, 0.5, 2, 0.1, (speed) => set({ speed }))}
    </>,
    Playback: <>
      {slider(`Playback speed: ${s.rate}x`, s.rate, 0.5, 2, 0.05, (rate) => set({ rate: Math.round(rate * 100) / 100 }))}
      {choice('Sleep timer', p.sleep, [[0, 'Off'], [15, '15 minutes'], [30, '30 minutes'], [60, '1 hour']], (m) => p.setSleep(+m))}
      <p>Shortcuts: Space plays or pauses. Ctrl with the left or right arrow changes song.</p>
    </>,
    Island: <>
      {check('Show island when minimized', s.island, (island) => set({ island }))}
      {check('Show live lyrics', s.islandLyric, (islandLyric) => set({ islandLyric }))}
      {check('Peek when the song changes', s.islandPeek, (islandPeek) => set({ islandPeek }))}
      <p>Scroll over the island to change the volume. Drag its title to move it.</p>
      {slider('Size', s.islandSize, 0.8, 1.4, 0.1, (islandSize) => set({ islandSize }))}
      {choice('Position', s.islandPos, [['left', 'Top left'], ['center', 'Top center'], ['right', 'Top right'], ...(s.islandXY ? [['custom', 'Where I dragged it']] : [])], (islandPos) => set({ islandPos }))}
    </>,
    Equalizer: <>
      <div className="presets">
        {Object.entries(PRESETS).map(([n, eq]) => (
          <button key={n} className={String(eq) === String(s.eq) ? 'fill' : ''} onClick={() => set({ eq })}>{n}</button>
        ))}
      </div>
      <div className="eq">
        {BANDS.map((f, i) => (
          <label key={f}>{s.eq[i]} dB
            <input type="range" min="-12" max="12" step="1" value={s.eq[i]} aria-label={`${f} Hz`}
              onChange={(e) => set({ eq: s.eq.map((g, k) => (k === i ? +e.target.value : g)) })} />
            {f < 1000 ? `${f} Hz` : `${f / 1000} kHz`}
          </label>
        ))}
      </div>
    </>,
    'Vinylume Drop': <DropSettings d={drop} run={runDrop} playFile={playReceived} />,
    'AI integration': <AiSetup />,
    'Backup and restore': <>
      <p>Saves settings, playlists and listening stats. API keys are not included.</p>
      <button className="fill" onClick={async () => setNote((await window.api.backup({ ...localStorage })) ? 'Backup saved' : '')}>Save backup</button>
      <button onClick={async () => {
        const data = await window.api.restore();
        if (!data) return setNote('No backup was restored.');
        Object.entries(data).forEach(([k, v]) => localStorage.setItem(k, v));
        location.reload();
      }}>Restore backup</button>
      <p>{note}</p>
    </>,
    About: <>
      <p>Vinylume 0.9.1 (beta)</p>
      <p>Plays MP3, FLAC, AAC, M4A, ALAC, OGG, Opus, WAV, WebM, AIFF, WMA, APE, WavPack, DSD, MKA, AC3, AMR, TTA and Musepack. Formats such as ALAC, AIFF, WMA, APE and DSD need FFmpeg installed on this PC.</p>
    </>
  };
  return (
    <motion.div key={page} className="setup" initial={{ x: 60, opacity: 0 }} animate={{ x: 0, opacity: 1 }}>
      <h2><button title="Back" onClick={() => setPage(null)}><Icon name="collapse" /></button>{page}</h2>
      {pages[page]}
    </motion.div>
  );
}
