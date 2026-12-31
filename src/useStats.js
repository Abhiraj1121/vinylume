import { useEffect, useState } from 'react';

import { remapStats } from './core/moves.mjs';
import { addSecond, dayKey } from './core/stats.mjs';
const load = () => { try { return JSON.parse(localStorage.getItem('stats')) || {}; } catch { return {}; } };

// Stored per day: seconds listened and plays per song. A play counts after 10 seconds.
export function useStats(url, playing) {
  const [stats, setStats] = useState(load);
  const [run] = useState({ url: null, sec: 0 });
  useEffect(() => {
    if (!playing || !url) return;
    if (run.url !== url) Object.assign(run, { url, sec: 0 });
    const timer = setInterval(() => {
      const counted = ++run.sec === 10;
      setStats((old) => {
        const next = addSecond(old, dayKey(new Date()), url, counted);
        localStorage.setItem('stats', JSON.stringify(next));
        return next;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [url, playing]);
  const remap = (moves) => setStats((old) => {
    const next = remapStats(old, moves);
    localStorage.setItem('stats', JSON.stringify(next));
    return next;
  });
  return [stats, remap];
}
