import { AnimatePresence, motion } from 'motion/react';
import { Icon } from './icons.jsx';

const size = (b) => (b > 1e9 ? `${(b / 1e9).toFixed(1)} GB` : `${Math.max(1, Math.round(b / 1e6))} MB`);
// The card falls from the top like a drop and splashes into place
const fall = { initial: { y: -320, scaleY: 1.6, scaleX: 0.3, opacity: 0 }, animate: { y: 0, scaleY: 1, scaleX: 1, opacity: 1 },
  exit: { y: -80, opacity: 0 }, transition: { type: 'spring', stiffness: 260, damping: 14 } };

export default function DropInbox({ d, run, playFile }) {
  const answer = (id, yes) => run(window.api.dropRespond(id, yes));
  return (
    <div className="inbox" aria-live="polite">
      <AnimatePresence>
        {d.asks?.map((h) => (
          <motion.div key={h.id} className="card-drop" {...fall}>
            <Icon name="droplet" /><b>Continue {h.title} from {h.from}?</b>
            <span>The file is received first if this PC does not have it.</span>
            <div><button className="fill" onClick={() => answer(h.id, true)}>Accept</button><button onClick={() => answer(h.id, false)}>Decline</button></div>
          </motion.div>
        ))}
        {d.incoming?.map((o) => (
          <motion.div key={o.id} className="card-drop" {...fall}>
            <Icon name="droplet" /><b>{o.name}</b><span>{size(o.total)} from {o.from}</span>
            {o.status === 'waiting'
              ? <div><button className="fill" onClick={() => answer(o.id, true)}>Accept</button><button onClick={() => answer(o.id, false)}>Decline</button></div>
              : <><progress max="100" value={o.percent} /><button onClick={() => run(window.api.dropStop(o.id))}>Cancel</button></>}
          </motion.div>
        ))}
        {d.sending?.map((j) => (
          <motion.div key={j.id} className="card-drop small-card" initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <b>{j.name}</b><span>{j.status}{j.status === 'Sending' ? ` ${j.percent}%` : ''}, {j.to}</span>
            <button onClick={() => run(window.api.dropStop(j.id))}>{j.failed || j.percent === 100 || j.status === 'Now playing there' ? 'Close' : 'Cancel'}</button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
