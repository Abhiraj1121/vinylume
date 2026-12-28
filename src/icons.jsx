const paths = {
  droplet: 'M12 2C9 7 5 11 5 15a7 7 0 0 0 14 0c0-4-4-8-7-13zM8.500 15a3.500 3.500 0 0 0 3.500 3.500v1.500a5 5 0 0 1-5-5z',
  grow: 'M4 4h6v2H6v4H4zM14 4h6v6h-2V6h-4zM4 14h2v4h4v2H4zM18 14h2v6h-6v-2h4z',
  shrink: 'M8 4h2v6H4V8h4zM14 4h2v4h4v2h-6zM4 14h6v6H8v-4H4zM14 14h6v2h-4v4h-2z',
  swap: 'M7 4L3 8l4 4V9h11V7H7zM17 12v3H6v2h11v3l4-4z',
  heart: 'M12 21S3 15 3 8.5C3 5 8.500 2.500 12 7c3.500-4.500 9-2 9 1.500C21 15 12 21 12 21z',
  panel: 'M3 4h18v16H3zm2 2v12h9V6z',
  palette: 'M12 3a9 9 0 1 0 0 18c3 0 1-3 3-4s6 1 6-5-4-9-9-9zM7 11h2v2H7zM11 7h2v2h-2zM15 10h2v2h-2z',
  eq: 'M3 10h2v4H3zM7 7h2v10H7zM11 3h2v18h-2zM15 7h2v10h-2zM19 10h2v4h-2z',
  file: 'M6 2h9l4 4v16H6zM12 10l-4 4h3v4h2v-4h3z',
  info: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm-1 5h2v2h-2zm0 4h2v6h-2z',
  online: 'M7 19a5 5 0 0 1-.6-10A6 6 0 0 1 18 10a4.5 4.500 0 0 1-.500 9z',
  headphones: 'M12 3a9 9 0 0 0-9 9v7h6v-7H5a7 7 0 0 1 14 0h-4v7h6v-7a9 9 0 0 0-9-9z',
  home: 'M12 3l9 8h-3v9h-4v-6h-4v6H6v-9H3z',
  library: 'M12 3v10.5A4 4 0 1 0 14 17V7h4V3z',
  lyrics: 'M4 4h16v12H8l-4 4zM7 8v2h10V8zM7 11v2h7v-2z',
  settings: 'M3 6h10v2H3zM15 4h3v6h-3zM18 6h3v2h-3zM3 16h3v2H3zM8 14h3v6H8zM11 16h10v2H11z',
  ai: 'M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z',
  list: 'M3 6h2v2H3zM7 6h14v2H7zM3 11h2v2H3zM7 11h14v2H7zM3 16h2v2H3zM7 16h14v2H7z',
  folder: 'M3 5h7l2 2h9v12H3z',
  collapse: 'M15 5l-7 7 7 7 2-2-5-5 5-5z',
  expand: 'M9 5l7 7-7 7-2-2 5-5-5-5z',
  play: 'M8 5v14l11-7z',
  pause: 'M6 5h4v14H6zM14 5h4v14h-4z',
  next: 'M6 5l9 7-9 7zM16 5h2v14h-2z',
  prev: 'M18 5l-9 7 9 7zM6 5h2v14H6z',
  shuffle: 'M16 4h5v5l-2-2-12 13-2-1 13-13zM4 5l5 5-1 2-5-6zM15 14l4 3 2-2v5h-5l2-2-4-4z',
  repeat: 'M7 7h10v3l4-4-4-4v3H5v6h2zM17 17H7v-3l-4 4 4 4v-3h12v-6h-2z',
  queue: 'M4 6h12v2H4zM4 11h12v2H4zM4 16h8v2H4zM18 12v8l5-4z'
};
export const Icon = ({ name }) => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">
    <path d={paths[name]} />
  </svg>
);
