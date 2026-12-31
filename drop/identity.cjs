// Device identity: a P-256 certificate. The private key is stored only encrypted.
const crypto = require('crypto');
const fs = require('fs/promises');
const path = require('path');

const deviceId = (cert) => crypto.createHash('sha256').update(new crypto.X509Certificate(cert).raw).digest('hex');

// `store` is the operating system's secure storage: { available(), encrypt(text), decrypt(base64) }
async function loadIdentity(file, store) {
  if (!store.available()) throw new Error('Secure key storage is not available, so Drop cannot be turned on.');
  let saved;
  try {
    saved = await fs.readFile(file, 'utf8');
  } catch (e) {
    if (e.code !== 'ENOENT') throw new Error('The Drop identity file cannot be read.');
    return createIdentity(file, store);
  }
  // A damaged identity is reported, never silently replaced
  try {
    const { cert, key } = JSON.parse(saved);
    const privateKey = store.decrypt(key);
    if (!new crypto.X509Certificate(cert).checkPrivateKey(crypto.createPrivateKey(privateKey))) throw new Error();
    return { cert, key: privateKey, id: deviceId(cert) };
  } catch {
    throw new Error('The saved Drop identity is damaged. Use Reset identity to create a new one.');
  }
}

async function createIdentity(file, store) {
  const { generate } = require('selfsigned');
  const notAfterDate = new Date();
  notAfterDate.setFullYear(notAfterDate.getFullYear() + 20);
  const pems = await generate([{ name: 'commonName', value: 'Vinylume device' }], { keyType: 'ec', curve: 'P-256', algorithm: 'sha256', notAfterDate });
  const data = JSON.stringify({ cert: pems.cert, key: store.encrypt(pems.private) });
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file + '.tmp', data, { mode: 0o600 });
  await fs.rename(file + '.tmp', file);
  return { cert: pems.cert, key: pems.private, id: deviceId(pems.cert) };
}

module.exports = { loadIdentity, deviceId };
