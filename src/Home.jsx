import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Icon } from './icons.jsx';
import { dayKey } from './useStats.js';

const pop = (i) => ({ initial: { opacity: 0, scale: 0.5, y: 40 }, animate: { opacity: 1, scale: 1, y: 0 },
  transition: { type: 'spring', stiffness: 260, damping: 12, delay: i * 0.08 } });
const press = { whileHover: { scale: 1.08 }, whileTap: { scale: 0.88 } };
const length = (sec) => (sec >= 3600 ? `${Math.floor(sec / 3600)} h ` : '') + `${Math.floor((sec % 3600) / 60)} m`;

function Art({ song, className, i }) {
  const [src, setSrc] = useState(null);
  useEffect(() => { if (song) window.api.cover(song.url).then(setSrc); }, [song?.url]);
  return (
    <motion.div className={'art ' + className} {...pop(i)}>
      {src && <img src={src} alt={song.title} />}
    </motion.div>
  );
}

export default function Home({ songs, stats, play }) {
  const today = new Date();
  const passed = (today.getDay() + 6) % 7;
  const week = [...Array(7)].map((_, i) => {
    const d = new Date(today);
    d.setDate(today.getDate() - passed + i);
    return { name: d.toLocaleDateString('en', { weekday: 'short' }), ...(stats[dayKey(d)] || { sec: 0, plays: {} }) };
  });
  const count = (days) => days.reduce((all, d) => {
    Object.entries(d.plays).forEach(([u, n]) => (all[u] = (all[u] || 0) + n));
    return all;
  }, {});
  const ever = count(Object.values(stats));
  const mix = [...songs].sort((a, b) => (ever[b.url] || 0) - (ever[a.url] || 0)).slice(0, 20);
  const weekly = count(week);
  const top = [...songs].sort((a, b) => (weekly[b.url] || 0) - (weekly[a.url] || 0))[0];
  const total = week.reduce((n, d) => n + d.sec, 0);
  const most = Math.max(1, ...week.map((d) => d.sec));
  const shuffled = () => songs.length && play([...songs].sort(() => Math.random() - 0.5), 0);

  return (
    <div className="home">
      <section className="hero">
        <motion.div {...pop(0)}><h2>Your<br />Mix</h2><p>Today's mix for you</p></motion.div>
        <motion.button className="shuffle" title="Shuffle all songs" onClick={shuffled} {...pop(1)} {...press}>
          <Icon name="shuffle" />
        </motion.button>
      </section>
      <section className="shapes">
        <Art song={mix[1]} className="small" i={2} />
        <Art song={mix[0]} className="big" i={1} />
        <Art song={mix[2]} className="small low" i={3} />
      </section>
      <motion.section className="card" {...pop(3)}>
        <header className="mix"><h3>Daily Mix</h3><span>Based on history</span></header>
        {mix.slice(0, 3).map((s, i) => (
          <motion.button key={s.url} className="track" onClick={() => play(mix, i)} {...press}
            whileHover={{ scale: 1.02 }}><b>{s.title}</b><span>{s.artist}</span></motion.button>
        ))}
        <button onClick={() => mix.length && play(mix, 0)}>{mix.length ? 'Play all of Daily Mix' : 'Add a folder to get a mix'}</button>
      </motion.section>
      <motion.section className="card" {...pop(4)}>
        <header><h3>Listening stats</h3><span>Week to date</span></header>
        <div className="numbers">
          <strong>{length(total)}</strong>
          <div><span>Total plays</span><b>{Object.values(weekly).reduce((a, b) => a + b, 0)}</b></div>
          <div><span>Average per day</span><b>{length(total / (passed + 1))}</b></div>
          <div><span>Top track</span><b>{weekly[top?.url] ? top.title : 'None yet'}</b></div>
          <div className="bars">
            {week.map((d, i) => (
              <div key={d.name}>
                <motion.i initial={{ height: 12 }} animate={{ height: 12 + (d.sec / most) * 90 }}
                  transition={{ type: 'spring', stiffness: 200, damping: 9, delay: 0.3 + i * 0.05 }} />
                <span>{d.name}</span>
              </div>
            ))}
          </div>
        </div>
      </motion.section>
    </div>
  );
}
