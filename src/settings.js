import { useEffect, useState } from 'react';

export const BANDS = [60, 230, 910, 3600, 14000];
const defaults = { theme: 'dark', style: 'material', hue: null, palette: '', speed: 1, rate: 1, island: true, islandLyric: true, islandPeek: true, islandSize: 1, islandPos: 'center', eq: [0, 0, 0, 0, 0] };

export function useSettings() {
  const [s, setS] = useState(() => {
    try { return { ...defaults, ...JSON.parse(localStorage.getItem('settings')) }; } catch { return defaults; }
  });
  useEffect(() => {
    localStorage.setItem('settings', JSON.stringify(s));
    document.documentElement.dataset.theme = s.theme;
    document.documentElement.dataset.palette = s.palette;
    document.documentElement.dataset.style = s.style;
    window.api.appearance({ theme: s.theme, size: s.islandSize, pos: s.islandPos, on: s.island });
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
