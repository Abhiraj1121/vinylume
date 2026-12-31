export const dayKey = (d) => d.toLocaleDateString('en-CA');

// Adds one listened second to a day, plus a play for the song when it has just counted
export function addSecond(stats, key, url, counted) {
  const day = stats[key] || { sec: 0, plays: {} };
  const plays = counted ? { ...day.plays, [url]: (day.plays[url] || 0) + 1 } : day.plays;
  return { ...stats, [key]: { sec: day.sec + 1, plays } };
}

export const countPlays = (days) => days.reduce((all, d) => {
  Object.entries(d.plays).forEach(([u, n]) => (all[u] = (all[u] || 0) + n));
  return all;
}, {});

// Monday to Sunday of the week that contains today
export function weekOf(stats, today) {
  const passed = (today.getDay() + 6) % 7;
  return [...Array(7)].map((_, i) => {
    const d = new Date(today);
    d.setDate(today.getDate() - passed + i);
    return { name: d.toLocaleDateString('en', { weekday: 'short' }), ...(stats[dayKey(d)] || { sec: 0, plays: {} }) };
  });
}
