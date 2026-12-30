// Loads the first playable file at once, so playback does not wait for the others to be read
export async function loadDropped(paths, read, start, more) {
  let first;
  let i = 0;
  while (i < paths.length && !(first = (await read([paths[i++]]))[0]));
  if (!first) return paths.length;
  // false means a newer drop has taken over
  if (start(first) === false) return 0;
  const rest = paths.slice(i);
  const songs = rest.length ? await read(rest) : [];
  if (songs.length) more(songs);
  return i - 1 + rest.length - songs.length;
}
