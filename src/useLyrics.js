import { useEffect, useMemo, useState } from 'react';
import { createLyricsCache } from './core/lyricsCache.mjs';
import { parse } from './core/lyrics.mjs';

const load = createLyricsCache((song) => window.api.lyrics(song));

export function useLyrics(song, enabled = true) {
  const [state, setState] = useState({});
  useEffect(() => {
    let stale = false;
    if (song && enabled) load(song).then((r) => !stale && setState({ ...r, url: song.url }));
    return () => { stale = true; };
  }, [song?.url, enabled]);
  // A result belonging to the previous song counts as still loading
  const current = enabled && state.url === song?.url ? state : { status: song && enabled ? 'loading' : 'idle' };
  const lines = useMemo(() => (current.text ? parse(current.text) : []), [current.text]);
  return { ...current, lines };
}
