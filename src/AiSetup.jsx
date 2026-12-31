import { useEffect, useState } from 'react';
import Pick from './Pick.jsx';

export default function AiSetup() {
  const [c, setC] = useState({ provider: 'openrouter', model: '' });
  const [key, setKey] = useState('');
  const [done, setDone] = useState('');
  useEffect(() => { window.api.aiInfo().then(setC); }, []);
  const save = async () => {
    const ok = await window.api.aiSave({ provider: c.provider, model: c.model.trim(), key: key.trim() });
    setDone(ok ? 'Saved' : 'This PC cannot encrypt the key, so it was not saved.');
    setKey(''); window.api.aiInfo().then(setC);
  };
  return (
    <div className="setup">
      <label>Provider
        <Pick value={c.provider} options={[['openrouter', 'OpenRouter'], ['google', 'Google AI Studio']]}
          onChange={(provider) => setC({ ...c, provider, model: '', hasKey: false })} />
      </label>
      <label>API key
        <input type="password" value={key} onChange={(e) => setKey(e.target.value)} placeholder={c.hasKey ? 'Key saved' : 'Paste your key'} />
      </label>
      <label>Model (leave empty for the default)
        <input value={c.model} onChange={(e) => setC({ ...c, model: e.target.value })} />
      </label>
      <button className="fill" onClick={save}>Save</button>
      <p>{done}</p>
    </div>
  );
}
