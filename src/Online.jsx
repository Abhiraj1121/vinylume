import { useState } from 'react';

export default function Online({ play, current }) {
  const [id, setId] = useState(localStorage.getItem('jamendo') || '');
  const [query, setQuery] = useState('');
  const [res, setRes] = useState({ songs: [] });
  const [busy, setBusy] = useState(false);
  const search = async (e) => {
    e.preventDefault();
    if (!id.trim()) return setRes({ songs: [], error: 'Paste your Jamendo client ID first.' });
    localStorage.setItem('jamendo', id.trim());
    setBusy(true);
    setRes({ songs: [], ...(await window.api.search({ id: id.trim(), query })) });
    setBusy(false);
  };
  return (
    <div>
      <form className="online" onSubmit={search}>
        <input type="password" value={id} onChange={(e) => setId(e.target.value)} placeholder="Jamendo client ID" aria-label="Jamendo client ID" />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search online, or leave empty for popular" aria-label="Search online" />
        <button className="fill">{busy ? 'Searching' : 'Search'}</button>
      </form>
      {res.error && <p>{res.error}</p>}
      <ul>
        {res.songs.map((s, i) => (
          <li key={s.url} className={current === s.url ? 'on' : ''}>
            <button className="row" onClick={() => play(res.songs, i)}><b>{s.title}</b><span>{s.artist}</span><span>{s.album}</span></button>
          </li>
        ))}
      </ul>
      <p>Music from Jamendo, under each artist’s Creative Commons license.</p>
    </div>
  );
}
