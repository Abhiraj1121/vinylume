# Vinylume Drop protocol, version 1 (approved, experimental)

**Drop stays labelled experimental until it has been tested between two real devices.**

Send music and video between your own devices on the same local network, or continue playback on another one.
Windows first. Nothing here depends on Windows or Electron, so Android and Linux apps can follow this document.
No internet server or account is used.

## 1. Device identity
- On first use each device creates a P-256 key and a self-signed certificate.
- Device ID = SHA-256 of the certificate (DER), in lowercase hex.
- The private key is stored only encrypted by operating system key storage (`selfsigned` creates the certificate).
- **Safe failure:** if secure storage is missing or weak (for example Linux without a keyring), Drop refuses to turn on. A key is never written in plain text.
- If a stored identity cannot be read, Drop stops and reports it. It is replaced only when the user chooses **Reset identity**, which removes all pairings.

## 2. Discovery
- UDP multicast `239.255.77.77`, port `47800`. JSON, at most 1 KB, every 3 seconds:
  `{"app":"vinylume","v":1,"id":"<device id>","name":"Abhiraj PC","os":"windows","port":47801}`
- Sent only while Drop is on. Drop is **off by default**.
- A beacon is only a hint and is never trusted. Messages from public internet addresses are ignored.
- Manual entry covers networks that block multicast: a `"type":"probe"` message is sent to the address on UDP `47800`, and that device answers once with a beacon.

## 3. Connection
- HTTPS on TCP `47801` (or a free port, announced in the beacon), TLS 1.3, certificates on both sides.
- **Fingerprint verification is explicit:** the SHA-256 of the peer certificate must equal the pinned device ID on every connection, checked before any data is read or sent.
- TLS verification is **never disabled globally** (no `NODE_TLS_REJECT_UNAUTHORIZED`, no app-wide certificate overrides). Because the certificates are self-signed, authority checking is off for Drop's own connections only, and the fingerprint check above takes its place: the caller checks it before sending a byte, and the server checks it on every request. An unknown certificate can reach only the pairing routes.
- Unpaired callers can reach only the pairing routes, and only while the pairing screen is open.

## 4. Pairing
1. A sends `commit = SHA-256(nonceA)`. Nonces are 32 random bytes.
2. B replies with `nonceB`.
3. A reveals `nonceA`. B checks it against the commitment.
4. Both show `code = first 4 bytes of SHA-256(idA | idB | nonceA | nonceB)`, as a number mod 1,000,000, padded to 6 digits.
5. The user checks that the codes match and confirms **on both devices**. Each then stores the other's ID.

The commitment stops an attacker in the middle from choosing values that make the codes match.
Pairing expires after 60 seconds. One attempt at a time, at most 5 in 10 minutes. Unpair removes the stored ID.

**Server rules:** it listens only while Drop is enabled and closes immediately when turned off. Every request is checked for method, route, type, size and sender. File paths are built only by the receiver; the resolved path must stay inside `Music/Vinylume Drop`.

## 5. Routes (`/v1`, JSON unless noted)
| Route | Purpose |
|---|---|
| `POST /pair/start`, `/pair/reveal`, `/pair/confirm` | Pairing steps above |
| `GET /info` | Name, protocol versions, capabilities (`files`, `handoff`) |
| `POST /offers` | Offer files: `[{fileId, name, size, sha256, trackId, mime}]` |
| `GET /offers/{id}` | `waiting`, `accepted`, `declined`, `cancelled` or `done`, with bytes received per file |
| `PUT /offers/{id}/files/{fileId}` | Raw bytes, with `Content-Range` to resume |
| `DELETE /offers/{id}` | Cancel |
| `POST /handoff` | `{trackId, sha256, title, artist, positionMs, playing}` |

Unknown fields are ignored. Breaking changes use a new `/v2` prefix.

## 6. File transfer rules
- The receiver must accept each offer. Nothing is written before that.
- Only audio and video extensions that Vinylume supports, plus `.lrc`.
- Limits, checked before accepting and again while receiving:
  500 files and **50 GB total per offer**, 20 GB per file, one pending or active offer per device, two transfers overall,
  1 GB of disk space left free, 256 KB per JSON request, 30 seconds idle timeout.
  A stream is cut off as soon as it exceeds its declared size.
- Names are reduced to a plain file name: no folders, no `..`, no control or reserved Windows names.
- Data goes to `Music/Vinylume Drop` as `.part`, and is renamed only after the full SHA-256 matches. An existing file is **never overwritten**; a number is added instead.
- The original library is **never changed automatically**. Received files are not added to it, moved into it or used to replace anything unless the user does so.
- Received files are never opened or played automatically.
- `trackId` (Vinylume's quick content ID) is only a hint for "you may already have this". Integrity always uses the full SHA-256.

## 7. Playback handoff
1. Sender posts `/handoff` and gets a `handoffId`, then reads `GET /handoff/{id}`: `waiting`, `declined`, `missing`, `starting` or `playing`.
2. The receiver always asks the user first.
3. With the same file (matching SHA-256) it starts at `positionMs`.
4. Otherwise it reports `missing`. The sender offers that one file, which the earlier consent covers, then posts `POST /handoff/{id}` with the current position.
5. The sender pauses only after it reads `playing`.

## 8. Threats
| Threat | Protection |
|---|---|
| Stranger on the same Wi-Fi sends files or commands | Off by default, pairing required, pinned certificates |
| Attacker in the middle during pairing | Commit and reveal, 6-digit comparison on both screens |
| Listening to the traffic | TLS 1.3 |
| Fake beacons | Beacons grant nothing |
| Malicious file name or huge upload | Name cleaning, type list, size and disk limits, request timeouts |
| Flooding with requests | Rate limits, one pending offer per device |
| Lost or sold device | Unpair |
| Harmful content inside a media file | Not fully preventable: accept files only from your own devices |

Outside the scope: internet transfers, strangers' devices, and protection if a PC is already infected.

## 9. Implementation plan
| Batch | Work | Done when |
|---|---|---|
| 4.2 | Identity, discovery, manual address, Drop screen | Two app copies on one computer see each other |
| 4.3 | TLS and pairing | Tests show unpaired or changed certificates are refused |
| 4.4 | Transfer: accept, progress, cancel, resume, checksum | An interrupted large file resumes and matches |
| 4.5 | Handoff | Playback continues within about a second of the same position |

With one Windows PC, batches are tested with two copies (separate profiles) and automated tests.
**Real device-to-device tests, firewall behavior and discovery over Wi-Fi stay unverified** until a second device is available.
Drop should be labelled experimental until then. Windows will ask to allow network access: choose **Private networks** only.

## Decisions (approved)
1. `selfsigned` is used for certificates.
2. The receiving device is always asked before a handoff.
3. Files are saved in `Music/Vinylume Drop`.
