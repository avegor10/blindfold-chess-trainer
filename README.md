# ♞ Blindfold Chess Trainer

![License: MIT](https://img.shields.io/badge/license-MIT-green)
![React](https://img.shields.io/badge/React-19-61dafb)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6)
![Vite](https://img.shields.io/badge/Vite-build-646cff)
![No API keys](https://img.shields.io/badge/API%20keys-none-brightgreen)

Learn to play chess blindfold. Runs entirely in the browser: no backend, no accounts, no API keys. Interface and voice commands in English and Russian.

[Русская версия](README.ru.md)

## Features

| Module | What you train |
| --- | --- |
| **Coordinates & Color** | 30/60 s rounds: name a square's colour, or find it on an empty unlabelled board (either side) |
| **Piece Tracking** | See a position for 3 seconds, follow 3–6 moves in your head, say where a piece is now |
| **Progressive Blindfold** | Play Stockfish in three stages: *Fog* (identical discs), *Fade Out* (pieces vanish after N moves), *Pure Blindfold* (no board, limited peeks counted) |
| **7-Day Roadmap** | Checklist from board geography to a 20-move blindfold game |

- **Voice:** Web Speech API for recognition and spoken bot moves; optional local Whisper (`@huggingface/transformers`, WebGPU/WASM) when native recognition is unavailable. Move input also accepts SAN (`Nf3`, `e4`, `O-O`).
- **Sounds** are synthesized with the Web Audio API.
- Progress and settings are kept in `localStorage`.

## Getting started

Requires Node.js 22.12 or newer.

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # type-check + production build in dist/
npm run lint
npm test
```

## Deploy

- **GitHub Pages:** push to `main`, then set *Settings → Pages → Source* to **GitHub Actions**. The workflow in `.github/workflows/deploy.yml` does the rest.
- **Vercel:** import the repository; `vercel.json` is already set up.

## Architecture

```
src/
  components/   UI, one folder per training module + shared Board, MoveInput, ui/
  hooks/        useStockfish (UCI over Web Worker), useSpeechChess, useLocalStorage
  utils/        move parser, move descriptions, sounds, difficulty, Whisper client
  workers/      Whisper inference worker
  locales/      one EN/RU dictionary per module
  i18n/         language context and provider
  types/        shared types
scripts/        copies the Stockfish build from node_modules into public/engine/
```

## Browser notes

- Native speech recognition is available mainly in Chrome, Edge and Safari. In Chrome it sends audio to Google's servers; choose the local Whisper model to keep audio on your device.
- Whisper is downloaded once from the Hugging Face Hub on first use. `whisper-tiny` is less accurate than native recognition on short chess commands.
- Voice input needs `https://` or `localhost`.
- Bot ratings are approximate. They are not calibrated against rated players.

## Licensing

The application code is [MIT](LICENSE).

The chess engine is [Stockfish.js](https://github.com/nmrugg/stockfish.js), licensed under **GPL-3.0**. It is not part of this repository: it is installed from npm and copied, unmodified, into the build, where it runs as a separate Web Worker. If you distribute a build you must keep its license text and source link.

Other main dependencies: react-chessboard (MIT), chess.js (BSD-2-Clause), @huggingface/transformers (Apache-2.0).
