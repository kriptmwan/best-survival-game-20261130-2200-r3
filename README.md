[![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/kriptmwan/best-survival-game-20261130-2200-r3/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/kriptmwan/best-survival-game-20261130-2200-r3/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

# TIDEBOUND — a tidal mangrove-islet survival game

Entry for the make.fun competition [Make the best survival game](https://make.fun/bounty/best-survival-game-20261130-2200) (round 4, final round).

You are a castaway on a sinking mangrove islet in a tidal lagoon. Survive five days and five nights.

## The tide is the boss

The tide floods the low ground on a cycle. At **low tide** the mudflats are exposed: gather shellfish, driftwood and crabs. At **high tide** the flats drown — and at night, the high tide brings the glowing **Drowned**.

## One resource, four hard choices

**Wood** is the single bottleneck. Every plank you spend on one thing is visibly not spent on another:

- **Stilt platform** — the only dry ground when the tide comes in
- **Palisade + torch** — the only thing that keeps the Drowned at bay
- **Raft** — reach the second islet and its richer flats
- **Cookfire** — raw crab fills your belly but risks your health; cooked crab is safe

Water is the same trade: build a **rain barrel** (wood + time) or drink brackish lagoon water (thirst down, health down).

## How to play

- **WASD / arrows** — move (slow in deep water and mud)
- **Mouse** — aim; **click / Space** — swing your driftwood club
- **E** — gather / pick up, **1–4** — build menu (platform, palisade, torch, cookfire, barrel, raft), **Q** — eat, **F** — drink
- Survive 5 days. Each night the tide runs higher and more Drowned rise.

## The game

- `game/index.html` — opens in desktop Chrome, static files only, no network requests
- `game/js/` — the game's own source, one file per job: `main.js` (loop), `world.js` (tide + island), `player.js`, `drowned.js` (threats), `gather.js` (resources + crafting), `feel.js` (juice: shake, popups, particles), `audio.js` (WebAudio synth SFX), `hud.js`, `render.js`
- `main.ts` — hands the game in (copies `game/` + `screenshots/` to `/output`, writes `dossier.json`)
- `vendor/makefun-game.ts` — the kit's library, unchanged

## Play it locally

```sh
node serve.ts   # then open http://localhost:8080
```

MIT licensed. Original art, sounds and names — no commercial game is copied.
