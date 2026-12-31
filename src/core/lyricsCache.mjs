// One request per song, shared by every view. Failures are not kept, so they can be retried.
export function createLyricsCache(fetcher, limit = 50) {
  const cache = new Map();
  return (song) => {
    const key = song.url;
    if (!cache.has(key)) {
      const request = Promise.resolve()
        .then(() => fetcher(song))
        .then((r) => (r.error ? { status: 'error', error: r.error } : r.text ? { status: 'ready', text: r.text } : { status: 'empty' }))
        .catch(() => ({ status: 'error', error: 'Could not load lyrics.' }))
        .then((result) => {
          if (result.status === 'error') cache.delete(key);
          return result;
        });
      cache.set(key, request);
      if (cache.size > limit) cache.delete(cache.keys().next().value);
    }
    return cache.get(key);
  };
}
