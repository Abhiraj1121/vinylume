const wave = 'M-40 12' + ' q10 -10 20 0 t20 0'.repeat(60);

export default function Wave({ time, duration, playing, seek }) {
  const pct = duration ? (time / duration) * 100 : 0;
  return (
    <div className={'wave' + (playing ? ' live' : '')}>
      <svg className="rest"><line x1="0" y1="12" x2="100%" y2="12" /></svg>
      <svg className="done" style={{ width: `${pct}%` }}><path d={wave} /></svg>
      <i style={{ left: `${pct}%` }} />
      <input type="range" min="0" max={duration || 1} step="0.1" value={time} onChange={(e) => seek(+e.target.value)} aria-label="Seek" />
    </div>
  );
}
