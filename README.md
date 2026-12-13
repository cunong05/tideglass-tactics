# Tideglass Tactics

[![make.fun competition](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/cunong05/tideglass-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/cunong05/tideglass-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

A complete, original turn-based tactics game for the desktop browser. Five
lantern-keepers — Vanguard, Ranger, Pyre Sage, Tide Medic and Sky Lancer —
fight a rust enemy force (Rust Husks, Bilge Spitters, a Forge Brute, Salt
Wraiths and The Forgeheart) across three hand-made 12×9 maps. Rout every
enemy to end a map; clear all three to win the campaign.

![Mission 1 at the bridge: move range, weapon range, turn order and a damage forecast](screenshots/1-cover.jpg)

## What is in the game

- **Grid tactics with a visible turn order** — units act one at a time in
  speed order, shown as the initiative ribbon across the top, heroes and
  enemies interleaved.
- **Moves and ranges you can read** — blue tiles are movement with terrain
  costs and a dotted path preview; red tiles are weapon range; hovering a
  foe shows a forecast with hit chance, damage, and *why* (forest cover,
  high ground, armour, guarding).
- **Terrain that changes the plan** — Lanternwood cover, Tideglass Hills
  (+1 range, +2 damage), Mirrorwater, sight-blocking Sunken Ruins, healing
  Shrines and plank bridges.
- **Abilities that combine** — shield-bash shoves into rivers (+4 crash),
  pinning volleys, a plus-shaped Cinder Bloom that hurts friends too,
  piercing Sky Lance, tide mending and surge blessings; enemy poison,
  ground slams and the Forgeheart's bellows blast.
- **An enemy AI** that scores every move + attack it could make (expected
  damage, kills, cover, positioning) and takes the best one.
- **Feel** — animated movement, projectiles, particles, floating damage,
  screen shake, banners, a combat log, and a fully synthesised WebAudio
  soundtrack and effects. No image or sound files at all.

## Play

Static files, no build step, no network request:

```sh
node serve.ts        # then open http://localhost:8080
```

or serve `game/` with any static HTTP server and open `game/index.html` in
desktop Chrome.

- **Mouse:** click a blue tile to move, click an ability, click a red tile.
- **Keyboard:** arrows/WASD + Enter, `1`–`3` abilities, `Space` wait,
  `Esc` cancel, `H` help, `M` mute, `R` restart map.

## Layout

- `game/` — the playable game: `index.html` and ES modules under `game/src/`
  (`config`, `state`, `pathfinding`, `combat`, `ai`, `render`, `input`,
  `audio`, `shots`, `main`), one clear job each.
- `main.ts` — Node 22 hand-in program: copies `game/` and `screenshots/` to
  `/output` (or `MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` via
  `vendor/makefun-game.ts`.
- `screenshots/` — four real renders of the game (`?shot=cover|blast|boss|victory`).
- `shots.json` — the screenshot scenes used to take them.

## License

MIT — see [LICENSE](LICENSE).
