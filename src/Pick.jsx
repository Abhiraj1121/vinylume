import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';

// Rounded replacement for <select>, whose popup cannot be styled
export default function Pick({ value, options, onChange, placeholder }) {
  const [open, setOpen] = useState(false);
  const current = options.find(([v]) => v === value);
  return (
    <div className="pick" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}
      onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}>
      <button type="button" className="pick-head" aria-expanded={open}
        onClick={(e) => { e.preventDefault(); setOpen(!open); }}>{current ? current[1] : placeholder}</button>
      <AnimatePresence>
        {open && (
          <motion.div className="pick-list" initial={{ opacity: 0, scale: 0.8, y: -8 }} animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9 }} transition={{ type: 'spring', stiffness: 420, damping: 20 }}>
            {options.map(([v, label]) => (
              <button type="button" key={v} className={v === value ? 'fill' : ''}
                onClick={(e) => { e.preventDefault(); setOpen(false); onChange(v); }}>{label}</button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
