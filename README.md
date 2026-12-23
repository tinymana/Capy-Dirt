# Dirt Crew

A 3D dirt-moving game for 1 to 4 players by Tiny Mana Studios. Drive a digger, bulldozer or dump truck.

- **Beat the clock:** see the finished build, then copy it before time runs out. Blue arrows mean dig, orange arrows mean fill.
- **Free build:** four sites that save on the device, with trees, houses, roads, water and more.
- **Play together:** up to 4 on one screen (touch, keyboard or controllers), or on separate devices with a crew code.

No build step. Serve the folder, for example with `npx serve`, and open it.

| File | What it is |
| --- | --- |
| `index.html` | The whole game. Builds are in the `LEVELS` list near the top of the script. |
| `crew.js` | Crew play over Supabase Realtime. Stores nothing. |
| `vendor/` | three.js 0.160.1 and supabase-js 2.49.4 |
