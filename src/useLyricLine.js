import { useEffect, useState } from 'react';
import { parse } from './Lyrics.jsx';

// The synced lyric line for the island
export function useLyricLine(song, time, enabled) {
  const [lines, setLines] = useState([]);
  useEffect(() => {
    let stale = false;
    setLines([]);
    if (song && enabled) window.api.lyrics(song).then((r) => !stale && r.text && setLines(parse(r.text)));
    return () => { stale = true; };
  }, [song?.url, enabled]);
  return lines.findLast((l) => l.t <= time)?.words || '';
}
