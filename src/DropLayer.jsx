import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Icon } from './icons.jsx';
import { pickTarget } from './core/throw.mjs';

const spring = { type: 'spring', stiffness: 380, damping: 20 };

// The droplet button, the floating devices and the grab-and-throw gesture
export default function DropLayer({ d, run, songs, current }) {
  const [open, setOpen] = useState(false);
  const [drop, setDrop] = useState(null);
  const [hit, setHit] = useState(null);
  const [note, setNote] = useState('');
  const bubbles = useRef(new Map());
  const latest = useRef();
  latest.current = { songs, current };
  const ready = d.peers.filter((p) => d.paired?.some((q) => q.id === p.id));
  const targets = ready.length ? ready : [{ id: 'practice', name: 'Practice target' }];
  const live = useRef();
  live.current = targets;
  const find = (url) => latest.current.songs.find((s) => s.url === url) || (latest.current.current?.url === url ? latest.current.current : null);

  const land = (target, song) => {
    setHit({ id: target.id, at: Date.now() });
    if (target.id === 'practice') return setNote(`Practice only: "${song.title}" was not sent. Pair a device in Settings.`);
    setNote('');
    run(window.api.dropSend(target.id, song.url));
  };
  const centres = () => [...bubbles.current].filter(([, el]) => el).map(([id, el]) => {
    const r = el.getBoundingClientRect();
    return { id, x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });

  useEffect(() => {
    if (!open) return;
    document.body.classList.add('dropping');
    let grab = null;
    const down = (e) => {
      const el = e.target.closest('[data-drop]');
      const song = el && find(el.dataset.drop);
      if (e.button !== 0 || !song) return;
      grab = { song, start: { x: e.clientX, y: e.clientY }, trail: [], moved: false };
    };
    const move = (e) => {
      if (!grab) return;
      const point = { x: e.clientX, y: e.clientY, t: performance.now() };
      if (!grab.moved && Math.hypot(point.x - grab.start.x, point.y - grab.start.y) < 8) return;
      grab.moved = true;
      grab.trail = [...grab.trail.filter((p) => point.t - p.t < 120), point];
      setNote('');
      setDrop({ x: point.x, y: point.y, song: grab.song, held: true });
    };
    const up = (e) => {
      if (!grab?.moved) { grab = null; return; }
      const { song, trail } = grab;
      grab = null;
      // Releasing after a drag must not also count as a click on the song
      const stop = (c) => c.stopPropagation();
      window.addEventListener('click', stop, { capture: true, once: true });
      setTimeout(() => window.removeEventListener('click', stop, { capture: true }), 50);
      const first = trail[0];
      const last = trail[trail.length - 1];
      const seconds = Math.max(0.016, (last.t - first.t) / 1000);
      const velocity = performance.now() - last.t > 100 ? { x: 0, y: 0 } : { x: (last.x - first.x) / seconds, y: (last.y - first.y) / seconds };
      const all = centres();
      const chosen = pickTarget({ x: e.clientX, y: e.clientY }, velocity, all);
      if (!chosen) return setDrop(null);
      setDrop({ x: chosen.x, y: chosen.y, song, held: false, target: chosen.id });
    };
    const key = (e) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('keydown', key);
    return () => {
      document.body.classList.remove('dropping');
      window.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('keydown', key);
      setDrop(null);
      setNote('');
    };
  }, [open]);

  const arrived = () => {
    if (drop.held) return;
    const target = live.current.find((t) => t.id === drop.target);
    if (target) land(target, drop.song);
    setDrop(null);
  };

  return (
    <>
      <motion.button className={'droplet-button' + (open ? ' fill' : '')} title="Vinylume Drop" aria-expanded={open}
        onClick={() => setOpen(!open)} whileHover={{ scale: 1.12 }} whileTap={{ scale: 0.85 }}><Icon name="droplet" /></motion.button>
      <AnimatePresence>
        {open && (
          <motion.div className="bubbles" initial={{ opacity: 0, y: -40 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -40 }} transition={spring}>
            {!d.enabled ? (
              <button className="fill" onClick={() => run(window.api.dropEnable(true))}>Turn Drop on</button>
            ) : (
              <>
                <p>{ready.length ? 'Grab a song or the disc and throw it at a device.' : 'No paired device nearby. Practice your throw, or pair one in Settings.'}</p>
                <div>
                  {targets.map((t, i) => (
                    <div key={t.id} className="target">
                    <motion.button key={t.id} className="bubble" initial={{ scale: 0 }} animate={{ scale: 1, y: [0, -7, 0] }}
                      transition={{ scale: spring, y: { repeat: Infinity, duration: 2.6, delay: i * 0.4 } }}
                      onClick={() => latest.current.current && land(t, latest.current.current)}>
                      <i ref={(el) => bubbles.current.set(t.id, el)}><Icon name="droplet" /></i>
                      <span>{t.name}</span>
                      {hit?.id === t.id && <b key={hit.at} className="ripple" />}
                    </motion.button>
                    {t.id !== 'practice' && current && (
                      <button className="move" onClick={() => run(window.api.dropHandoff(t.id, current.url, current.title, current.id))}>Continue there</button>
                    )}
                    </div>
                  ))}
                </div>
              </>
            )}
            {d.error && <p role="alert">{d.error}</p>}
            {note && <p className="note" role="status">{note}</p>}
          </motion.div>
        )}
      </AnimatePresence>
      {drop && (
        <motion.div className="flying" aria-hidden="true" initial={{ x: drop.x - 28, y: drop.y - 28, scale: 0 }}
          animate={{ x: drop.x - 28, y: drop.y - 28, scale: drop.held ? 1 : 0.3 }}
          transition={drop.held ? { type: 'spring', stiffness: 700, damping: 40 } : { type: 'spring', stiffness: 220, damping: 22 }}
          onAnimationComplete={arrived}>
          <Icon name="droplet" /><span>{drop.song.title}</span>
        </motion.div>
      )}
    </>
  );
}
