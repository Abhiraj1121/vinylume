import { useEffect, useState } from 'react';
import { loadSettings } from './core/settings.mjs';

export const BANDS = [60, 230, 910, 3600, 14000];
export function useSettings() {
  const [s, setS] = useState(() => loadSettings(localStorage.getItem('settings')));
  useEffect(() => {
    localStorage.setItem('settings', JSON.stringify(s));
    document.documentElement.dataset.theme = s.theme;
    document.documentElement.dataset.palette = s.palette;
    document.documentElement.dataset.style = s.style;
    window.api.appearance({ theme: s.theme, size: s.islandSize, pos: s.islandPos, xy: s.islandXY, on: s.island });
  }, [s]);
  return [s, (patch) => setS((old) => ({ ...old, ...patch }))];
}

export const spring = (speed) => ({ type: 'spring', stiffness: 340 * speed * speed, damping: 15 * speed });

// The audio graph is only built once a band is changed, so a flat equalizer leaves playback untouched
export function useEqualizer(audio, gains) {
  const [nodes, setNodes] = useState(null);
  useEffect(() => {
    if (!nodes) {
      if (!gains.some(Boolean)) return;
      const ctx = new AudioContext();
      audio.eqContext = ctx;
      if (audio.sinkId) ctx.setSinkId(audio.sinkId);
      const filters = BANDS.map((f) => new BiquadFilterNode(ctx, { type: 'peaking', frequency: f, Q: 1, gain: 0 }));
      filters.reduce((from, to) => (from.connect(to), to), ctx.createMediaElementSource(audio)).connect(ctx.destination);
      setNodes(filters);
      return;
    }
    nodes.forEach((n, i) => { n.gain.value = gains[i]; });
  }, [gains, nodes]);
}
