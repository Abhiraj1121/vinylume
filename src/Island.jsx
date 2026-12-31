import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import Wave from './Wave.jsx';
import { spring } from './settings.js';
import { Icon } from './icons.jsx';
import shape from '../island-shape.json';

export default function Island() {
  const [s, setS] = useState({});
  const [open, setOpen] = useState(false);
  const [peek, setPeek] = useState(false);
  const [vol, setVol] = useState(null);
  const timer = useRef();
  const dragging = useRef(false);
  const [art, setArt] = useState(null);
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
    window.api.onArt(setArt);
    window.api.onState((next) => {
      setS(next);
      Object.assign(document.documentElement.dataset, { theme: next.theme, style: next.style });
      if (next.hue) document.documentElement.style.setProperty('--hue', next.hue);
    });
  }, []);
  useEffect(() => { window.api.onCollapse(() => setOpen(false)); }, []);
  const hover = (on) => { if (dragging.current) return; setOpen(on); window.api.passThrough(!on); };
  const grab = (e) => {
    if (e.button !== 0 || e.target.closest('button')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragging.current = true;
    window.api.drag(true);
  };
  const drop = () => {
    if (!dragging.current) return;
    dragging.current = false;
    window.api.drag(false);
  };

  return (
    <motion.div className="island" onWheel={wheel} onMouseEnter={() => hover(true)} onMouseLeave={() => hover(false)}
      initial={false} animate={{ width: open ? shape.open[0] : peek || s.lyric ? shape.wide : shape.closed[0], height: open ? shape.open[1] : peek ? shape.peek : shape.closed[1] }}
      transition={{ type: 'spring', stiffness: 380 * (s.speed || 1) ** 2, damping: 14 * (s.speed || 1) }}>
      <div className="head" onPointerDown={grab} onPointerUp={drop} onPointerCancel={drop} onLostPointerCapture={drop}>
        <button className={'mini' + (s.playing ? ' spin' : '')} title="Open Vinylume" onClick={() => window.api.command('open')}>
          {art && <img src={art} alt="" />}
        </button>
        <div><b>{vol !== null ? `Volume ${Math.round(vol * 100)}%` : open || peek ? s.title || 'Nothing playing' : s.lyric || s.title || 'Nothing playing'}</b>{(open || peek) && <span>{s.artist}</span>}</div>
        <span className={'bars-live' + (s.playing ? ' on' : '')} aria-hidden="true">
          {[0, 1, 2, 3, 4].map((n) => <i key={n} style={{ animationDelay: `${n * -0.17}s` }} />)}
        </span>
      </div>
      {open && s.lyric && <motion.p key={s.lyric} className="live" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>{s.lyric}</motion.p>}
      {open && <p className="next">{s.upNext ? `Up next: ${s.upNext}` : 'End of queue'}</p>}
      {open && <Wave time={s.time || 0} duration={s.duration} playing={s.playing} seek={(t) => window.api.command(`seek:${t}`)} />}
      {open && (
        <motion.div className="controls" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          {[['shuffle', 'shuffle', 'Shuffle', s.shuffle], ['prev', 'prev', 'Previous'], ['toggle', s.playing ? 'pause' : 'play', 'Play or pause'],
            ['next', 'next', 'Next'], ['repeat', 'repeat', 'Repeat one', s.repeat], ['like', 'heart', 'Favorite', s.liked]].map(([c, icon, title, on]) => (
            <motion.button key={c} title={title} aria-pressed={on} className={on ? 'on' : ''} disabled={c === 'like' && !s.canLike}
              whileTap={{ scale: 0.75 }} onClick={() => window.api.command(c)}><Icon name={icon} /></motion.button>
          ))}
        </motion.div>
      )}
    </motion.div>
  );
}
