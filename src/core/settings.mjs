export const defaults = { theme: 'dark', style: 'material', hue: null, palette: '', speed: 1, rate: 1, island: true, islandLyric: true, islandPeek: true, islandSize: 1, islandPos: 'center', islandXY: null, discSide: 'right', dropAnim: true, autoScan: true, eq: [0, 0, 0, 0, 0] };

// Saved values win over defaults; damaged data falls back to the defaults
export function loadSettings(raw) {
  try { return { ...defaults, ...JSON.parse(raw) }; } catch { return { ...defaults }; }
}
