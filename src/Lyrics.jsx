import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';

export function parse(text) {
  const timed = [];
  for (const row of text.split('\n')) {
    const stamps = [...row.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)];
    const words = row.replace(/\[[^\]]*\]/g, '').trim();
    stamps.forEach((m) => timed.push({ t: +m[1] * 60 + +m[2], words }));
  }
  return timed.length ? timed.sort((a, b) => a.t - b.t) : text.split('\n').map((words) => ({ words }));
}

export default function Lyrics({ song, time, duration, seek }) {
  const [res, setRes] = useState(null);
  const [note, setNote] = useState('');
  const box = useRef(null);
  const latest = useRef();
  latest.current = song?.url;

  useEffect(() => {
    let stale = false;
    setRes(null); setNote('');
    if (song) window.api.lyrics(song).then((r) => !stale && setRes(r));
    return () => { stale = true; };
  }, [song?.url]);

  const lines = res?.text ? parse(res.text) : [];
  const active = lines.findLastIndex((l) => l.t <= time);
  useEffect(() => {
    const view = box.current?.closest('main');
    const line = box.current?.querySelector('.line.now');
    if (!view || !line) return;
    const offset = line.getBoundingClientRect().top - view.getBoundingClientRect().top;
    view.scrollTo({ top: view.scrollTop + offset - view.clientHeight / 2 + line.offsetHeight / 2, behavior: 'smooth' });
  }, [active, res]);

  // Lyrics without timestamps scroll in step with how far the song has played
  const untimed = lines.length > 0 && lines[0].t === undefined;
  useEffect(() => {
    const view = box.current?.closest('main');
    if (untimed && view && duration) view.scrollTo({ top: (time / duration) * (view.scrollHeight - view.clientHeight), behavior: 'smooth' });
  }, [untimed, Math.floor(time)]);

  const explain = async () => {
    const url = song.url;
    setNote('Thinking');
    const r = await window.api.explain({ title: song.title, artist: song.artist, lyrics: res.text });
    if (latest.current === url) setNote(r.text || r.error);
  };

  if (!song) return <p>Play a song to see its lyrics.</p>;
  if (!res) return <p>Looking for lyrics</p>;
  if (!lines.length) return <p>{res.error || 'No lyrics found for this song.'}</p>;
  return (
    <div className="lyrics" ref={box}>
      <button className="fill" onClick={explain}>Explain this song</button>
      {note && <p className="note">{note}</p>}
      {lines.map((l, i) => (
        <motion.div key={song.url + i} className={i === active ? 'line now' : 'line'}
          animate={{ scale: i === active ? 1.08 : 1, opacity: active < 0 || i === active ? 1 : i < active ? 0.18 : 0.6 }} onClick={() => l.t !== undefined && seek(l.t)}>
          {i === active
            ? l.words.split(' ').map((w, k) => (
                <motion.span key={k} initial={{ y: 0 }} animate={{ y: [0, -10, 0] }}
                  transition={{ delay: k * 0.12, duration: 0.4 }}>{w}&nbsp;</motion.span>
              ))
            : l.words}
        </motion.div>
      ))}
    </div>
  );
}
