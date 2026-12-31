// Which song follows. Shuffle never repeats the current one.
export function nextIndex(index, length, shuffle, random = Math.random) {
  if (!length) return -1;
  if (shuffle && length > 1) return (index + 1 + Math.floor(random() * (length - 1))) % length;
  return (index + 1) % length;
}
