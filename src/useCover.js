import { useEffect, useState } from 'react';

// Returns the song's album art and tints the app to match it
export function useCover(url, fixed) {
  const [cover, setCover] = useState(null);
  const [, setTint] = useState(0);
  const [loadedFor, setLoadedFor] = useState(null);
  useEffect(() => {
    let stale = false;
    const root = document.documentElement.style;
    const reset = () => (fixed === null ? root.removeProperty('--hue') : root.setProperty('--hue', fixed));
    reset();
    setCover(null);
    if (!url) { reset(); return; }
    window.api.cover(url).catch(() => null).then((data) => {
      if (stale) return;
      setCover(data);
      setLoadedFor(url);
      if (!data || fixed !== null) return;
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = c.height = 24;
        const g = c.getContext('2d');
        g.drawImage(img, 0, 0, 24, 24);
        const px = g.getImageData(0, 0, 24, 24).data;
        let x = 0, y = 0;
        for (let i = 0; i < px.length; i += 4) {
          const [r, gr, b] = [px[i], px[i + 1], px[i + 2]];
          const chroma = Math.max(r, gr, b) - Math.min(r, gr, b);
          if (!chroma) continue;
          const angle = Math.atan2(Math.sqrt(3) * (gr - b), 2 * r - gr - b);
          x += Math.cos(angle) * chroma;
          y += Math.sin(angle) * chroma;
        }
        if (!stale && (x || y)) root.setProperty('--hue', Math.round((Math.atan2(y, x) * 180) / Math.PI)), setTint((n) => n + 1);
        else reset();
      };
      img.src = data;
    });
    return () => { stale = true; };
  }, [url, fixed]);
  return { cover, loading: !!url && loadedFor !== url };
}
