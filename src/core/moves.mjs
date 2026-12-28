// Re-points saved data after files move. `moves` maps an old song URL to its current one.
const at = (moves, url) => moves[url] || url;

export const remapList = (list, moves) => [...new Set(list.map((u) => at(moves, u)))];

export function remapStats(stats, moves) {
  return Object.fromEntries(Object.entries(stats).map(([day, d]) => {
    const plays = {};
    for (const [u, n] of Object.entries(d.plays)) plays[at(moves, u)] = (plays[at(moves, u)] || 0) + n;
    return [day, { ...d, plays }];
  }));
}
