import { useLyrics } from './useLyrics.js';

// The synced lyric line for the island
export function useLyricLine(song, time, enabled) {
  return useLyrics(song, enabled).lines.findLast((l) => l.t <= time)?.words || '';
}
