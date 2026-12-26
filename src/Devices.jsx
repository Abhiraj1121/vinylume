import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Icon } from './icons.jsx';

export default function Devices({ audio, playing, close }) {
  const [tab, setTab] = useState('Controls');
  const [outputs, setOutputs] = useState([]);
  const [volume, setVolume] = useState(audio.volume);
  const [sink, setSink] = useState(audio.sinkId || 'default');
  const [error, setError] = useState('');
  const refresh = () => navigator.mediaDevices.enumerateDevices()
    .then((all) => setOutputs(all.filter((d) => d.kind === 'audiooutput')));
  useEffect(() => {
    refresh();
    navigator.mediaDevices.addEventListener('devicechange', refresh);
    return () => navigator.mediaDevices.removeEventListener('devicechange', refresh);
  }, []);
  const pick = async (id) => {
    const target = id === 'default' ? '' : id;
    try {
      await audio.setSinkId(target);
      await audio.eqContext?.setSinkId(target);
      setSink(id); setError('');
    } catch { setError('Could not switch to that device.'); }
  };
  const name = outputs.find((d) => d.deviceId === sink)?.label || 'This PC';
  return (
    <motion.div className="sheet" initial={{ y: '110%' }} animate={{ y: 0 }} exit={{ y: '110%' }}
      transition={{ type: 'spring', stiffness: 260, damping: 20 }}>
      <button className="grip" onClick={close} title="Close" />
      <h2>Connect device</h2>
      {tab === 'Controls' ? (
        <>
          <div className="device">
            <b><Icon name="headphones" /> {name}</b>
            <span>{playing ? 'Playing' : 'Paused'}</span>
            <label>Volume {Math.round(volume * 100)}%
              <input type="range" min="0" max="1" step="0.01" value={volume}
                onChange={(e) => { audio.volume = +e.target.value; setVolume(+e.target.value); }} />
            </label>
          </div>
          <div className="pair">
            <button onClick={() => window.api.openSettings('network-wifi')}>Wi-Fi settings</button>
            <button onClick={() => window.api.openSettings('bluetooth')}>Bluetooth settings</button>
          </div>
        </>
      ) : (
        <div className="outputs">
          {outputs.map((d, i) => (
            <button key={d.deviceId} className={d.deviceId === sink ? 'fill' : ''} onClick={() => pick(d.deviceId)}>
              {d.label || `Output ${i + 1}`}
            </button>
          ))}
          {!outputs.length && <p>No audio outputs found. Connect a speaker or headphones.</p>}
          <button onClick={refresh}>Refresh</button>
          {error && <p>{error}</p>}
        </div>
      )}
      <div className="pair tabs">
        {['Controls', 'Devices'].map((t) => (
          <button key={t} className={t === tab ? 'fill' : ''} onClick={() => setTab(t)}>{t}</button>
        ))}
      </div>
    </motion.div>
  );
}
