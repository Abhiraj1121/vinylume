import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Icon } from './icons.jsx';
import Wave from './Wave.jsx';
import Controls from './Controls.jsx';

// The player element stays in the page for the whole session: removing it would pause playback
export default function Video({ p, open, close, liked, like, fix, cancel }) {
  const holder = useRef(null);
  const stage = useRef(null);
  const timer = useRef();
  const [idle, setIdle] = useState(false);

  useEffect(() => { holder.current.append(p.audio); }, []);
  useEffect(() => {
    if (open) stage.current.requestFullscreen().catch(() => {});
    else if (document.fullscreenElement) document.exitFullscreen();
  }, [open]);
  useEffect(() => {
    const left = () => !document.fullscreenElement && close();
    const key = (e) => e.key === 'Escape' && close();
    document.addEventListener('fullscreenchange', left);
    window.addEventListener('keydown', key);
    return () => { document.removeEventListener('fullscreenchange', left); window.removeEventListener('keydown', key); };
  });
  const wake = () => {
    setIdle(false);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setIdle(true), 2500);
  };
  useEffect(() => { if (open) wake(); return () => clearTimeout(timer.current); }, [open]);

  return (
    <>
      <motion.div ref={stage} className={'stage' + (idle ? ' idle' : '')} onMouseMove={wake} initial={false}
        animate={open ? { opacity: 1, scale: 1, visibility: 'visible' } : { opacity: 0, scale: 0.85, transitionEnd: { visibility: 'hidden' } }}
        transition={{ type: 'spring', stiffness: 300, damping: 24 }}>
        <div className="screen" ref={holder} onClick={p.toggle} />
        <div className="bar">
          <button title="Exit fullscreen" onClick={close}><Icon name="shrink" /></button>
          <b>{p.song?.title}</b>
          <div>
            <Controls p={p} liked={liked} like={like} />
            <Wave time={p.time} duration={p.duration} playing={p.playing} seek={p.seek} />
          </div>
        </div>
      </motion.div>
      {fix && (
        <div className="fix" role="status">
          <span>{fix.error || `Preparing sound${fix.percent ? ` ${fix.percent}%` : ''}`}</span>
          <button onClick={cancel}>{fix.error ? 'Close' : 'Cancel'}</button>
        </div>
      )}
    </>
  );
}
