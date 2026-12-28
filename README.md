<p align="center"><img src="docs/banner.svg" width="100%" alt="Vinylume, a music player for Windows"></p>

<p align="center">
<a href="https://abhiraj1121.github.io/vinylume/"><b>Website</b></a> &nbsp;|&nbsp;
<a href="https://github.com/Abhiraj1121/vinylume/releases/latest"><b>Download</b></a> &nbsp;|&nbsp;
<a href="LICENSE"><b>MIT License</b></a>
</p>

Vinylume is an open source music player that shrinks into an island at the top of your screen.

<img src="docs/wave.svg" width="100%" alt="">

## Features

<img src="docs/features.svg" width="100%" alt="Floating island, synced lyrics, two styles, equalizer, offline library, online music and AI">

## Introduction

<video src="https://github.com/Abhiraj1121/vinylume/blob/main/docs/Vinylume-Launch.mp4" controls="controls" style="max-width: 730px;">
</video>

<img src="docs/wave.svg" alt="100%" alt="">


## Looks

<img src="docs/themes.jpg" width="100%" alt="Material and Liquid glass in dark and light, from a Linux test run">

<img src="docs/wave.svg" width="100%" alt="">

## Install
Get the setup file from [Releases](https://github.com/Abhiraj1121/vinylume/releases/latest). The installer is not code-signed, so Windows SmartScreen may warn you.

## Build from source
Needs Node.js 22.12 or newer.

```bash
git clone https://github.com/Abhiraj1121/vinylume.git
cd vinylume
npm install
npm start        # run the app
npm run dist     # build the Windows installer into release/
```

## Optional extras
| Feature | What you need |
|---|---|
| ALAC, WMA, APE and similar | FFmpeg: `winget install ffmpeg` |
| Online music | Your Jamendo client ID (free use is non-commercial) |
| Song explanations | Your OpenRouter or Google AI Studio key |

Explaining a song sends its lyrics to the AI provider you chose. Lyrics search uses LRCLIB.

## Known limits
The island may not show over exclusive fullscreen games. Word timing in lyrics is estimated.

<img src="docs/wave.svg" width="100%" alt="">

## Credits and license
Inspired by [PixelPlayer](https://github.com/PixelPlayerHQ/PixelPlayer), with its own code and design, and not affiliated with it.
FFmpeg is not included. The project code is [MIT](LICENSE); dependencies keep their own licenses.
