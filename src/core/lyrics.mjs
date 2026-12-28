export function parse(text) {
  const timed = [];
  for (const row of text.split('\n')) {
    const stamps = [...row.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)];
    const words = row.replace(/\[[^\]]*\]/g, '').trim();
    stamps.forEach((m) => timed.push({ t: +m[1] * 60 + +m[2], words }));
  }
  return timed.length ? timed.sort((a, b) => a.t - b.t) : text.split('\n').map((words) => ({ words }));
}
