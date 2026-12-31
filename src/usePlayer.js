import { useEffect, useMemo, useRef, useState } from 'react';
import { nextIndex } from './core/queue.mjs';

export function usePlayer() {
  // A video element plays sound and picture alike
  const audio = useState(() => document.createElement('video'))[0];
  const [queue, setQueue] = useState([]);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const song = queue[index];
  // Chosen ahead of time, so that Up Next can show it
  const upcoming = useMemo(() => nextIndex(index, queue.length, shuffle), [index, queue, shuffle]);
  const upNext = repeat ? song : shuffle || index < queue.length - 1 ? queue[upcoming] : undefined;
  const latest = useRef(0);
  const [sleep, setSleepState] = useState(0);
  const timer = useRef();

  const play = (list, i) => {
    setQueue(list); setIndex(i);
    audio.crossOrigin = list[i].url.startsWith('http') ? 'anonymous' : null;
    const turn = ++latest.current;
    const start = (src) => {
      if (turn !== latest.current) return;
      audio.src = src || list[i].url;
      audio.play().catch((e) => {
        setPlaying(false);
        if (e.name === 'NotSupportedError') alert('Vinylume cannot play this file.');
      });
    };
    if (!list[i].convert) return start(list[i].url);
    audio.pause();
    window.api.playable(list[i].url).then((src) => {
      if (turn !== latest.current) return;
      if (src) start(src);
      else alert('This format needs FFmpeg. Install it with "winget install ffmpeg", then restart Vinylume.');
    });
  };
  const toggle = () => { if (song) audio.paused ? audio.play() : audio.pause(); };
  const step = (d) => {
    if (!queue.length) return;
    // Previous with shuffle on picks at random, as before
    const i = d > 0 ? upcoming : shuffle ? nextIndex(index, queue.length, true) : (index - 1 + queue.length) % queue.length;
    play(queue, i);
  };

  useEffect(() => {
    audio.onplay = () => setPlaying(true);
    audio.onpause = () => setPlaying(false);
    audio.ontimeupdate = () => setTime(audio.currentTime);
    audio.onended = () => {
      if (repeat) { audio.currentTime = 0; audio.play(); }
      else if (shuffle || index < queue.length - 1) step(1);
    };
    const m = navigator.mediaSession;
    m.setActionHandler('play', toggle);
    m.setActionHandler('pause', toggle);
    m.setActionHandler('nexttrack', () => step(1));
    m.setActionHandler('previoustrack', () => step(-1));
  });

  const setSleep = (minutes) => {
    clearTimeout(timer.current);
    setSleepState(minutes);
    if (minutes) timer.current = setTimeout(() => { latest.current++; audio.pause(); setSleepState(0); }, minutes * 60000);
  };

  return {
    audio, sleep, setSleep, song, upNext, queue, index, playing, time, shuffle, repeat,
    duration: audio.duration || 0,
    play, toggle, step,
    // Adds to a queue only while it is still the one that began with this song
    append: (first, more) => setQueue((q) => (q[0] === first ? [...q, ...more] : q)),
    seek: (t) => { audio.currentTime = t; setTime(t); },
    enqueue: (s) => (queue.length ? setQueue([...queue, s]) : play([s], 0)),
    flipShuffle: () => setShuffle(!shuffle),
    flipRepeat: () => setRepeat(!repeat)
  };
}
