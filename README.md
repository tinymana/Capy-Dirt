# Capy Dirt

A capybara construction game for 1 to 4 players, part of the [Capy Club](https://capyclub.games), by Tiny Mana Studios.

The website is at the root and the game is in `play/`. There is no build step. Serve the folder, for example with `npx serve`, and open it.

| Path | What it is |
| --- | --- |
| `index.html`, `style.css`, `main.js`, `assets/` | The website |
| `devnotes.json` | Player-facing update notes. Add one at the top with each update. |
| `play/index.html`, `play/boot.js` | The game page. `boot.js` starts the chosen look: Capy, Realistic or Retro. |
| `play/game.js` | The Capy and Realistic looks. Builds are in `LEVELS`, places in `PLACES`, weather in `SKIES`, machines in `VEH`. |
| `play/retro.js` | The first low-poly version, with its own saves |
| `play/capy3d.js` | The capy model shared with Capy Kart and Capy Fish, compiled from `tools/capy3d/` |
| `play/crew.js` | Crew play over Supabase Realtime. Stores nothing. |
| `play/tex/` | Realistic textures, from or based on [ambientCG](https://ambientcg.com) photos (CC0) |
| `play/vendor/` | three.js 0.160.1 and supabase-js 2.49.4 |

To rebuild the capy model: `npx esbuild tools/capy3d/entry.ts --bundle --format=iife --global-name=CAPY3D --alias:three=./tools/capy3d/three-shim.js --target=es2020 --outfile=play/capy3d.js`
