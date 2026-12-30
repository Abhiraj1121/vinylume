import { useEffect, useRef, useState } from 'react';
import { loadDropped } from './core/dropfiles.mjs';

const INTRO = { audio: 1100, video: 500 };

// Files dragged in from the system. Vinylume Drop uses pointer events, so the two never meet
export function useFileDrop(p, animate) {
  const [over, setOver] = useState(false);
  const [intro, setIntro] = useState(null);
  const [note, setNote] = useState('');
  const latest = useRef();
  latest.current = { p, animate };
  const turn = useRef(0);

  useEffect(() => {
    // A cover or link dragged inside the app also claims to carry files
    let inside = false;
    const ours = (e) => !inside && e.dataTransfer.types.includes('Files');
    const begin = () => { inside = true; };
    const end = () => { inside = false; };
    const hover = (e) => {
      if (!ours(e)) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
      setOver(true);
    };
    const leave = (e) => !e.relatedTarget && setOver(false);
    const drop = async (e) => {
      setOver(false);
      if (!ours(e)) return;
      e.preventDefault();
      const paths = [...e.dataTransfer.files].map((f) => window.api.filePath(f));
      const mine = ++turn.current;
      let queued;
      setNote('');
      const skipped = await loadDropped(paths, (list) => window.api.openDropped(list), (song) => {
        if (mine !== turn.current) return false;
        const { p, animate } = latest.current;
        const motion = animate && !document.fullscreenElement && !matchMedia('(prefers-reduced-motion: reduce)').matches;
        setIntro(motion ? { id: mine, video: !!song.video, title: song.title } : null);
        queued = [song];
        p.play(queued, 0);
      }, (songs) => mine === turn.current && latest.current.p.append(queued[0], songs));
      if (skipped && mine === turn.current) setNote(skipped === 1 ? '1 file could not be opened. It may not be a supported format.'
        : `${skipped} files could not be opened. They may not be supported formats.`);
    };
    const events = { dragstart: begin, dragend: end, dragenter: hover, dragover: hover, dragleave: leave, drop };
    Object.entries(events).forEach(([n, f]) => window.addEventListener(n, f));
    return () => Object.entries(events).forEach(([n, f]) => window.removeEventListener(n, f));
  }, []);

  useEffect(() => {
    if (!intro) return;
    const t = setTimeout(() => setIntro(null), INTRO[intro.video ? 'video' : 'audio']);
    return () => clearTimeout(t);
  }, [intro]);
  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => setNote(''), 5000);
    return () => clearTimeout(t);
  }, [note]);

  return { over, intro, note };
}
