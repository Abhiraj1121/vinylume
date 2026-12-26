import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import Wave from './Wave.jsx';
import { spring } from './settings.js';
import { Icon } from './icons.jsx';

export default function Island() {
  const [s, setS] = useState({});
  const [open, setOpen] = useState(false);
  const [peek, setPeek] = useState(false);
  const [vol, setVol] = useState(null);
  const timer = useRef();
  useEffect(() => {
    if (!s.peek || !s.title) return;
    setPeek(true);
    const t = setTimeout(() => setPeek(false), 3000);
    return () => clearTimeout(t);
  }, [s.title]);
  const wheel = (e) => {
    const step = e.deltaY < 0 ? 0.05 : -0.05;
    window.api.command(`vol:${step}`);
    setVol((v) => Math.min(1, Math.max(0, (v ?? s.volume ?? 1) + step)));
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setVol(null), 1200);
  };
  useEffect(() => {
    window.api.onState((next) => {
      setS(next);
      Object.assign(document.documentElement.dataset, { theme: next.theme, style: next.style });
      if (next.hue) document.documentElement.style.setProperty('--hue', next.hue);
    });
  }, []);
  useEffect(() => { window.api.onCollapse(() => setOpen(false)); }, []);
  const hover = (on) => { setOpen(on); window.api.passThrough(!on); };

  return (
    <motion.div className="island" onWheel={wheel} onMouseEnter={() => hover(true)} onMouseLeave={() => hover(false)}
      initial={false} animate={{ width: open ? 400 : peek || s.lyric ? 320 : 220, height: open ? 176 : peek ? 58 : 40 }}
      transition={{ type: 'spring', stiffness: 380 * (s.speed || 1) ** 2, damping: 14 * (s.speed || 1) }}>
      <div className="head">
        <button className={'mini' + (s.playing ? ' spin' : '')} title="Open Vinylume" onClick={() => window.api.command('open')}>
          {s.cover && <img src={s.cover} alt="" />}
        </button>
        <div><b>{vol !== null ? `Volume ${Math.round(vol * 100)}%` : open || peek ? s.title || 'Nothing playing' : s.lyric || s.title || 'Nothing playing'}</b>{(open || peek) && <span>{s.artist}</span>}</div>
        <span className={'bars-live' + (s.playing ? ' on' : '')} aria-hidden="true">
          {[0, 1, 2, 3, 4].map((n) => <i key={n} style={{ animationDelay: `${n * -0.17}s` }} />)}
        </span>
      </div>
      {open && s.lyric && <motion.p key={s.lyric} className="live" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>{s.lyric}</motion.p>}
      {open && <Wave time={s.time || 0} duration={s.duration} playing={s.playing} seek={(t) => window.api.command(`seek:${t}`)} />}
      {open && (
        <motion.div className="controls" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          {['prev', 'toggle', 'next'].map((c) => (
            <button key={c} title={c} onClick={() => window.api.command(c)}>
              <Icon name={c === 'toggle' ? (s.playing ? 'pause' : 'play') : c} />
            </button>
          ))}
        </motion.div>
      )}
    </motion.div>
  );
}
