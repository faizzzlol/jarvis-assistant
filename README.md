# J.A.R.V.I.S. voice assistant

A JARVIS-style voice command assistant that runs in the browser on laptops and phones. Say "Jarvis…" and it answers out loud.

## Features
- Wake word "Jarvis", continuous listening, or tap-to-talk
- One JARVIS voice on every device: a neural British male voice (Kokoro "George", Apache-2.0) that runs inside the browser, downloads once (~90 MB) and then works offline. Choose George, Fable, Daniel or Lewis in Settings.
- Time, date, world time, live weather (Open-Meteo, no key)
- Timers, alarms, reminders, notes (saved in your browser)
- Maths by voice, Google / YouTube / Wikipedia / Maps, open websites
- Jokes, facts, quotes, coin, dice, system status (battery, network)
- Optional AI brain: paste an Anthropic API key in Settings
- Installable app (PWA) with offline shell

## Run it
Speech recognition needs a secure page (https or localhost).
- **GitHub Pages:** Settings → Pages → Deploy from branch `main`, folder `/ (root)`.
- **Locally:** `python -m http.server 8000` in this folder, then open http://localhost:8000 in Chrome or Edge.

Then on your phone: Chrome → ⋮ → *Add to Home screen*, or Safari → Share → *Add to Home Screen*.

## Browser support
| Browser | Voice |
|---|---|
| Chrome / Edge (desktop, Android) | Full, incl. wake word |
| Safari on iPhone / iPad | Tap to talk; wake word while screen is on |
| Firefox | Typing only (no speech recognition) |

## Editing
The page is built from `src/template.html` and the command parser `src/core.js`. After editing, run `python src/build.py` to regenerate `index.html`, then bump `CACHE_NAME` in `sw.js` (e.g. `jarvis-shell-v3`) so installed copies pick up the new icons and files.

An original fan-made project; not affiliated with any film studio.
