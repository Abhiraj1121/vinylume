import { AnimatePresence, motion } from 'motion/react';

const ease = [0.22, 1, 0.36, 1];

// Purely visual: it never takes clicks, and playback has already started underneath
export default function DropIntro({ over, intro, note, cover }) {
  return (
    <>
      {over && <div className="drop-hint">Drop to play</div>}
      <AnimatePresence>
        {intro && (
          <motion.div key={intro.id} className="intro" aria-hidden="true" exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
            {intro.video ? (
              <motion.div className="intro-frame" initial={{ scale: 0.3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.45, ease }}>
                <span>{intro.title}</span>
              </motion.div>
            ) : (
              <motion.div className="intro-album" initial={{ scale: 0.7, x: 0 }} animate={{ scale: 1, x: '-22%' }} transition={{ duration: 0.5, ease }}>
                <motion.div className="intro-vinyl" initial={{ x: 0, rotate: 0 }} animate={{ x: '52%', rotate: 220 }} transition={{ delay: 0.2, duration: 0.8, ease }}>
                  {cover && <img src={cover} alt="" draggable="false" />}
                </motion.div>
                <div className="intro-sleeve">{cover && <img src={cover} alt="" draggable="false" />}</div>
              </motion.div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
      {note && <div className="drop-note" role="status">{note}</div>}
    </>
  );
}
