# Capy Dirt

A Capy Club game by Tiny Mana Studios. See README.md for how the files fit together.

## Checklist for every change

1. **iPad first.** Most players are kids on an iPad. Design and test there before phone or computer:
   - landscape 1180x820 and 1024x768, portrait 820x1180, and iPad mini 1133x744
   - everything works by touch alone, with buttons at least 60px on an iPad
   - 4 players can use one iPad at the same time, and no button sits under anyone's thumb
   - nothing important under the camera bar or home bar, and no accidental zoom, scroll or text selection
2. Then check a phone (390x844, and held sideways) and a computer (1280x720, mouse and keyboard).
3. Saves from before the change still load, in every look (Capy, Realistic and Retro).
4. Add a player-friendly entry at the top of `devnotes.json`.
5. Commit and push to main.
