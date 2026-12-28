// Finds other devices with UDP messages. Nothing received here is trusted: it only fills a list.
const dgram = require('dgram');
const net = require('net');
const os = require('os');

const GROUP = '239.255.77.77';
const PORT = 47800;
const SERVICE_PORT = 47801;
const MAX_PEERS = 50;

// Local network, link-local and loopback addresses only
function isPrivate(ip) {
  if (net.isIPv4(ip) !== true) return false;
  const [a, b] = ip.split('.').map(Number);
  return a === 10 || a === 127 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31) || (a === 169 && b === 254);
}

function readMessage(buffer) {
  if (buffer.length > 1024) return null;
  try {
    const m = JSON.parse(buffer.toString('utf8'));
    if (m?.app !== 'vinylume' || m.v !== 1 || !['beacon', 'probe'].includes(m.type)) return null;
    if (typeof m.id !== 'string' || !/^[0-9a-f]{64}$/.test(m.id)) return null;
    if (!Number.isInteger(m.port) || m.port < 1 || m.port > 65535) return null;
    if (!['windows', 'linux', 'android', 'mac'].includes(m.os) || typeof m.name !== 'string') return null;
    const name = m.name.replace(/[\p{Cc}\p{Cf}]/gu, '').trim().slice(0, 64);
    return { type: m.type, id: m.id, port: m.port, os: m.os, name: name || 'Unnamed device' };
  } catch { return null; }
}

const localAddresses = () => Object.values(os.networkInterfaces()).flat()
  .filter((i) => i.family === 'IPv4' && !i.internal).map((i) => i.address);

function createDiscovery({ id, name, os: system, onChange, port = PORT, interval = 3000, servicePort = SERVICE_PORT }) {
  const peers = new Map();
  let socket;
  let timer;
  const message = (type) => Buffer.from(JSON.stringify({ app: 'vinylume', v: 1, type, id, name, os: system, port: servicePort }));
  const list = () => [...peers.values()].map(({ seen, ...p }) => p);

  function announce() {
    for (const [key, p] of peers) if (Date.now() - p.seen > interval * 4) { peers.delete(key); onChange(); }
    for (const address of localAddresses()) {
      try {
        socket.setMulticastInterface(address);
        socket.send(message('beacon'), PORT, GROUP);
      } catch {}
    }
  }

  function receive(buffer, from) {
    const m = readMessage(buffer);
    if (!m || m.id === id || !isPrivate(from.address)) return;
    // Only a probe is answered, so two devices can never reply to each other forever
    if (m.type === 'probe') socket.send(message('beacon'), from.port, from.address);
    const old = peers.get(m.id);
    if (!old && peers.size >= MAX_PEERS) return;
    const peer = { id: m.id, name: m.name, os: m.os, port: m.port, address: from.address, seen: Date.now() };
    peers.set(m.id, peer);
    if (!old || old.name !== peer.name || old.address !== peer.address) onChange();
  }

  return {
    list,
    start: () => new Promise((done, fail) => {
      socket = dgram.createSocket({ type: 'udp4', reuseAddr: true });
      socket.once('error', fail);
      socket.on('message', receive);
      socket.bind(port, () => {
        socket.removeListener('error', fail);
        socket.on('error', () => {});
        for (const address of localAddresses()) try { socket.addMembership(GROUP, address); } catch {}
        announce();
        timer = setInterval(announce, interval);
        done(socket.address().port);
      });
    }),
    stop() {
      clearInterval(timer);
      try { socket?.close(); } catch {}
      socket = null;
      peers.clear();
    },
    // Manual entry, for networks that block multicast
    probe(address, to = PORT) {
      if (!socket || !isPrivate(address)) return false;
      socket.send(message('probe'), to, address);
      return true;
    }
  };
}

module.exports = { createDiscovery, readMessage, isPrivate, localAddresses };
