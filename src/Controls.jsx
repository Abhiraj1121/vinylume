import { useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Icon } from './icons.jsx';

const spring = { type: 'spring', stiffness: 500, damping: 17 };

// The pressed button stretches and its neighbours squeeze
export default function Controls({ p, liked, like }) {
  const [hit, setHit] = useState(null);
  const timer = useRef();
  const press = (name, action) => () => {
    action();
    setHit(name);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setHit(null), 260);
  };
  const width = (name) => (hit === name ? 84 : hit ? 42 : name === 'toggle' && p.playing ? 70 : 52);
  const main = [['prev', 'Previous', () => p.step(-1), 'prev'], ['toggle', 'Play or pause', p.toggle, p.playing ? 'pause' : 'play'],
    ['next', 'Next', () => p.step(1), 'next']];
  const extra = [['shuffle', 'Shuffle', p.shuffle, p.flipShuffle], ['repeat', 'Repeat one', p.repeat, p.flipRepeat],
    ['heart', 'Favorite', liked, like]];
  return (
    <>
      <div className="transport">
        {main.map(([name, title, action, icon]) => (
          <motion.button key={name} title={title} className={'key ' + name} animate={{ width: width(name) }}
            transition={spring} onClick={press(name, action)}><Icon name={icon} /></motion.button>
        ))}
      </div>
      <div className="toggles">
        {extra.map(([icon, title, on, action]) => (
          <motion.button key={icon} title={title} aria-pressed={!!on} className={on ? 'on-pill' : ''}
            animate={{ width: on ? 52 : 40 }} transition={spring} onClick={action}><Icon name={icon} /></motion.button>
        ))}
      </div>
    </>
  );
}
