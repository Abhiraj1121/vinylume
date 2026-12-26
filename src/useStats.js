import { useEffect, useState } from 'react';

export const dayKey = (d) => d.toLocaleDateString('en-CA');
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
        const k = dayKey(new Date());
        const day = old[k] || { sec: 0, plays: {} };
        const plays = counted ? { ...day.plays, [url]: (day.plays[url] || 0) + 1 } : day.plays;
        const next = { ...old, [k]: { sec: day.sec + 1, plays } };
        localStorage.setItem('stats', JSON.stringify(next));
        return next;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [url, playing]);
  return stats;
}
