import { useEffect, useRef, useState } from 'react';
import { hasPicture, needsSound } from './core/video.mjs';

export function useVideo(p) {
  const [isVideo, setVideo] = useState(false);
  const [open, setOpen] = useState(false);
  const [fix, setFix] = useState(null);
  const tried = useRef(new Set());
  const url = p.song?.url;

  useEffect(() => { setVideo(false); setFix(null); }, [url]);
  useEffect(() => {
    const el = p.audio;
    const look = () => {
      const picture = hasPicture(el);
      setVideo(picture);
      setOpen(picture && document.visibilityState === 'visible');
    };
    el.addEventListener('loadedmetadata', look);
    return () => el.removeEventListener('loadedmetadata', look);
  }, []);

  // A video without decodable sound gets a converted copy from FFmpeg
  useEffect(() => {
    const el = p.audio;
    const src = el.src;
    if (!url?.startsWith('file:') || tried.current.has(src) || !needsSound(el)) return;
    tried.current.add(src);
    setFix({ percent: 0 });
    window.api.onProgress((sec) => setFix((f) => f && !f.error && { percent: Math.min(99, Math.round((sec / el.duration) * 100) || 0) }));
    window.api.fixSound(url).then((r) => {
      if (el.src !== src) return;
      if (r.url) {
        const at = el.currentTime;
        const resume = !el.paused;
        tried.current.add(r.url);
        el.src = r.url;
        el.currentTime = at;
        if (resume) el.play();
        setFix(null);
      } else if (!r.cancelled) setFix({ error: r.error });
    });
  }, [p.time, url]);

  // Stops a conversion that no longer matches the song
  useEffect(() => () => window.api.cancelFix(), [url]);
  const cancel = () => { window.api.cancelFix(); setFix(null); };
  return { isVideo, open: open && isVideo, expand: () => setOpen(true), close: () => setOpen(false), fix, cancel };
}
