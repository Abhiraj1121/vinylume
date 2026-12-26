# Vinylume: context for AI assistants
Read this first, then only the files the task needs.

## Project
Open source (MIT) Windows music player. Inspired by PixelPlayer (do not copy its code or design assets).
Repo: github.com/Abhiraj1121/vinylume | Site: abhiraj1121.github.io/vinylume
Version 0.2.1 beta. 1.0.0 is reserved for the full release.

## Owner's rules
- The owner vibe codes: give complete, working changes and test instructions. Ask before large changes.
- Never use emojis. Icons are inline SVG (src/icons.jsx).
- Material + Windows 11 look, bouncy spring animations. Every style needs dark and light.
- Windows first, keep Linux working. Keep answers short to save tokens.

## Stack
Electron 37, React 18 (JSX, no TypeScript), Vite 6, Motion. No database: JSON and localStorage.
Node 22.12+ (26 works thanks to the yauzl override in package.json; do not remove it).
`npm start` run, `npm run dist` Windows installer into release/.

## Files
| File | Purpose |
|---|---|
| main.cjs | Windows (main + island), folder scan, library.json, IPC |
| preload.cjs | window.api bridge. New IPC needs an entry here |
| ai.cjs | Lyrics (.lrc, LRCLIB), AI explanation, encrypted API key |
| online.cjs | Jamendo search, online covers, Windows settings links |
| extra.cjs | FFmpeg conversion, backup and restore |
| src/App.jsx | Layout, navigation, playlists, wiring |
| src/usePlayer.js | Playback, queue, shuffle, repeat, sleep timer |
| src/settings.js | Settings state and defaults, spring, equalizer |
| src/Settings.jsx | Settings menu and pages, color presets |
| src/Home.jsx, useStats.js | Daily Mix and listening stats |
| src/Island.jsx | Floating island (separate window, state via IPC) |
| src/Lyrics.jsx, AiSetup.jsx | Lyrics view, AI key form |
| src/Online.jsx, Devices.jsx | Online music, audio output panel |
| src/Controls.jsx, Pick.jsx | Squishy playback buttons; rounded dropdown (use instead of select) |
| src/useLyricLine.js | Island live lyric |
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
- Island windows can miss mouseleave; main.cjs also checks the cursor. Keep its size numbers in step with Island.jsx.
- AI testing was on Linux only. Windows behaviour needs the owner's test.

## Status
Done: library, visuals, island, lyrics, AI, settings, Home, online, devices, installer setup.
Needs checking on Windows: theme fix in 0.1.0, Jamendo, AI keys, output switching, extra formats, backup.
Ideas not built: system tray, code signing (SignPath), more customization.
Update this file when something here changes.
