import { useEffect, useState } from 'react';

export default function DropSettings({ d, run, playFile }) {
  const [address, setAddress] = useState('');
  useEffect(() => {
    window.api.dropPairingOpen(true);
    return () => { window.api.dropPairingOpen(false); };
  }, []);
  const isPaired = (id) => d.paired?.some((p) => p.id === id);
  return (
    <div className="drop">
      <p>Experimental. Pair your devices here, with this page open on both. Use the droplet button to send. Files are saved in Music, Vinylume Drop.</p>
      <label className="check">
        <input type="checkbox" checked={!!d.enabled} onChange={(e) => run(window.api.dropEnable(e.target.checked))} />
        Drop is {d.enabled ? 'on' : 'off'}
      </label>
      {d.error && <p role="alert">{d.error}</p>}
      {d.error?.includes('Reset identity') && <button onClick={() => run(window.api.dropReset())}>Reset identity</button>}
      {d.enabled && (
        <>
          <p>This device: {d.name}, {d.addresses.join(', ') || 'no network'}, code {d.id.slice(0, 8)}</p>
          {d.pairing && (
            <div className="peer code" role="alertdialog" aria-label="Pairing code">
              <p>Does {d.pairing.name} show the same code?</p>
              <strong>{d.pairing.code}</strong>
              <button className="fill" disabled={d.pairing.confirmed} onClick={() => run(window.api.dropConfirm())}>
                {d.pairing.confirmed ? 'Waiting for the other device' : 'Codes match'}
              </button>
              <button onClick={() => run(window.api.dropCancel())}>Cancel</button>
            </div>
          )}
          {d.notice && <p role="status">{d.notice}</p>}
          {d.peers.map((p) => (
            <p key={p.id} className="peer"><b>{p.name}</b> {p.address}, {p.os}
              {isPaired(p.id) ? <small className="chip">Paired</small>
                : <button className="fill pair-button" disabled={!!d.pairing} onClick={() => run(window.api.dropPair(p.id))}>Pair</button>}
            </p>
          ))}
          {!!d.paired?.length && <h2>Paired devices</h2>}
          {d.paired?.map((p) => <p key={p.id} className="peer paired"><b>{p.name}</b><button onClick={() => run(window.api.dropUnpair(p.id))}>Unpair</button></p>)}
          {!!d.received?.length && <h2>Received</h2>}
          {d.received?.map((r) => <p key={r.path} className="peer"><b>{r.name}</b> from {r.from}<button onClick={() => playFile(r.path)}>Play</button></p>)}
          <form onSubmit={(e) => { e.preventDefault(); run(window.api.dropProbe(address)); }}>
            <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Add by address, e.g. 192.168.1.20" aria-label="Device address" />
            <button className="fill">Find</button>
          </form>
          <p>If Windows asks for network access, allow private networks only.</p>
        </>
      )}
    </div>
  );
}
