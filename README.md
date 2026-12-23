# Dirt Crew

A 3D dirt-moving game for 1 to 4 players by Tiny Mana Studios. Drive a digger, bulldozer or dump truck.

Two looks, switched from the home screen:

- **New look:** realistic dirt, lighting and weather. A 48 x 48 site, 12 builds, five machines (digger, bulldozer, dump truck, excavator, crane), five locations (open land, city, desert, snow, beach), sun, sunset or rain, and four cameras including the driver's seat.
- **Retro:** the original low-poly game, with its own saves.

Both have **Beat the clock** (copy the plan before time runs out), **Free build** (four sites that save on the device), and play for up to 4 on one screen or on separate devices with a crew code. Everyone in a crew needs the same look.

No build step. Serve the folder, for example with `npx serve`, and open it.

| File | What it is |
| --- | --- |
| `index.html` | Page and styles |
| `boot.js` | Starts the chosen look and swaps between them |
| `game.js` | New look. Builds are in `LEVELS`, places in `PLACES`, weather in `SKIES`, machines in `VEH`. |
| `retro.js` | The original game |
| `crew.js` | Crew play over Supabase Realtime. Stores nothing. |
| `tex/` | Ground textures. Grass, paving and wood photos, and the photo the dirt is based on, are from [ambientCG](https://ambientcg.com) (CC0). |
| `vendor/` | three.js 0.160.1 and supabase-js 2.49.4 |
