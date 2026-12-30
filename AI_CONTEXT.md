# Vinylume: context for AI assistants
Read this first, then only the files the task needs.

## Project
Open source (MIT) Windows music player. Inspired by PixelPlayer (do not copy its code or design assets).
Repo: github.com/Abhiraj1121/vinylume | Site: abhiraj1121.github.io/vinylume
Version 0.9.1 beta. 1.0.0 is reserved for the full release.

## Owner's rules
- The owner vibe codes: give complete, working changes and test instructions. Ask before large changes.
- Never use emojis. Icons are inline SVG (src/icons.jsx).
- Material + Windows 11 look, bouncy spring animations. Every style needs dark and light.
- Windows first, keep Linux working. Keep answers short to save tokens.

## Stack
Electron 45, React 18 (JSX, no TypeScript), Vite 6, Motion. No database: JSON and localStorage.
Node 22.12+ (26 works).
`npm start` run, `npm run dist` Windows installer into release/.

## Files
| File | Purpose |
|---|---|
| main.cjs | Windows (main + island), folder scan, library.json, IPC |
| preload.cjs | window.api bridge. New IPC needs an entry here |
| ai.cjs | Lyrics (.lrc, LRCLIB), AI explanation, encrypted API key |
| online.cjs | Jamendo search, online covers, Windows settings links |
| extra.cjs | FFmpeg conversion, backup and restore |
| island-shape.json, island-geometry.cjs | Island sizes, hover and drag bounds |
| drop.cjs, drop/identity.cjs, drop/discovery.cjs, drop/link.cjs (TLS, pairing), drop/transfer.cjs (files, handoff), src/DropInbox.jsx, src/DropLayer.jsx, DropSettings.jsx, useDrop.js, core/throw.mjs | Vinylume Drop (experimental). drop/ is plain Node; spec in docs/drop-protocol.md |
| library.cjs | Folder scan and opened files (no Electron code) |
| src/core/ | Pure lyrics, stats and settings logic. No React, Electron or OS code |
| test/ | `npm test` (unit), `npm run test:smoke` (launches the app). CI: .github/workflows/test.yml |
| src/App.jsx | Layout, navigation, playlists, wiring |
| src/useFileDrop.js, DropIntro.jsx, core/dropfiles.mjs | Files dragged in from the system, and their animations (not Vinylume Drop) |
| src/usePlayer.js | Playback, queue, shuffle, repeat, sleep timer |
| src/settings.js | Settings state and defaults, spring, equalizer |
| src/Settings.jsx | Settings menu and pages, color presets |
| src/Home.jsx, useStats.js | Daily Mix and listening stats |
| src/Island.jsx | Floating island (separate window, state via IPC) |
| src/Lyrics.jsx, AiSetup.jsx | Lyrics view, AI key form |
| src/Online.jsx, Devices.jsx | Online music, audio output panel |
| src/useLyrics.js, core/lyricsCache.mjs | Shared cached lyrics with loading, ready, empty and error states |
| src/Controls.jsx, Pick.jsx | Squishy playback buttons; rounded dropdown (use instead of select) |
| src/useLyricLine.js | Island live lyric |
| src/Video.jsx, useVideo.js, core/video.mjs | Fullscreen video and AC3/DTS sound fallback |
| src/Wave.jsx, useCover.js | Wave progress bar, album art and accent hue |
| src/style.css | All styles; later rules override earlier ones |
| assets/, build/icons/ | App icons |
| docs/ | Website and README images |

## How theming works
`<html>` has data-theme (dark/light), data-style (material/glass), data-palette ('' / amoled / mono).
Colors are CSS variables driven by --hue (from album art or a preset).

## Customization recipes
- New setting: add a default in settings.js, a control in Settings.jsx, then use `s.name`.
- New color: add to COLORS in Settings.jsx. New style: add an option there and `[data-style=x]` CSS for dark and light.
- Island setting: pass it in the state sent from App.jsx, or through `appearance` IPC for window size/position.

## Gotchas
- A useEffect must not return a value unless it is a cleanup function (caused a crash).
- Motion components keep the first ref given; do not move a ref between them (broke lyrics scroll).
- Mica follows Windows' theme and clashed with the app theme, so the page paints a solid background. Keep it.
- FFmpeg is not bundled (GPL). Do not add ffmpeg-static.
- The installer is unsigned: SmartScreen / Smart App Control can block it.
- Island windows can miss mouseleave; main.cjs also checks the cursor. Sizes live only in island-shape.json.
- AI testing was on Linux only. Windows behaviour needs the owner's test.

## Status
Done: library, visuals, island, lyrics, AI, settings, Home, online, devices, installer setup.
Needs checking on Windows: theme fix in 0.1.0, Jamendo, AI keys, output switching, extra formats, backup.
Ideas not built: system tray, code signing (SignPath), more customization.
Update this file when something here changes.

## Approved roadmap (phases 0 to 4, one batch at a time, owner approves each)
- Phase 0 built: 0.1 tests, 0.2 Electron 45, 0.3 track IDs. Awaiting owner's Windows and CI checks before Phase 1.
- Track identity: songs carry a content `id`. Playlists, favorites and stats stay keyed by URL and are re-pointed through `db.moves` (src/core/moves.mjs). Editing a file's contents and moving it in one go is not detected.
- Backups: library.before-ids.json, library.before-first-move.json, localStorage favorites.bak and stats.bak.
- 1 lyrics service, skeletons, disc/lyrics layout | 2 island: favorite, shuffle, repeat, Up Next, draggable position (no visualizer or auto-hide)
- 3 video (codec test first) | 4 Vinylume Drop, Windows first, cross-platform protocol; device-to-device checks deferred (one PC)
- Phase 1 built (0.4.0): lyrics cache, skeletons, disc side setting. Awaiting Windows check. Next: Phase 2 (island).
- Phase 2 built (0.5.0): artwork sent only on change, favorite/shuffle/repeat, Up Next, draggable island. Awaiting Windows check. Next: Phase 3 starts with the codec test.
- Phase 3, batch 3.1: codec test tool in tools/codec-test.cjs (`npm run codec-test`). Waiting for the owner's Windows report before any video code. Note: mp4/webm are already scanned as songs.
- Windows codec report (Electron 45): all tested video plays with picture; only AC3 and DTS have no sound.
- Phase 3 built (0.6.0). The single media element is a <video> that must stay in the page (removal pauses it). Picture is detected at runtime. Awaiting Windows check. Next: Phase 4, batch 4.1 (protocol on paper).
- Phase 4: 4.1 protocol approved. 4.2 built (0.7.0): identity, discovery, manual address, Drop screen. No TCP server, pairing or transfer yet. Do NOT start 4.3 without the owner's approval.
- Drop decisions: selfsigned; always ask before handoff; save to Music/Vinylume Drop; never overwrite or change the library; off at every launch; stays experimental until tested on two real devices.
- 4.2b built (0.7.1): Drop lives in Settings; droplet button, floating devices, grab-and-throw PREVIEW (sends nothing). In 4.3/4.4 make the throw send, and add the receiving drop that falls from the top with Accept/Decline. Do not start 4.3 without approval.
- 4.3 built (0.8.0): TLS 1.3, fingerprint pinning, commit-reveal pairing, unpair. Only /v1/info and pairing routes exist. Next: 4.4 transfer (needs approval), then 4.5 handoff.
- 4.4 and 4.5 built (0.9.0): transfer with accept, resume, SHA-256, never overwrite; handoff with consent. Roadmap phases 0 to 4 are built. Unverified: Windows, two real devices, firewall, GitHub Actions. Drop stays experimental.
