# Starfall Survey

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/IPuDong/space-exploration-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/IPuDong/space-exploration-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

A complete, original 2D space exploration game that plays offline in a desktop
browser from its own static files. No network requests, no libraries — just
canvas, keyboard and mouse.

You are the pilot of the survey ship **SS Starfall**, sent to chart the
unexplored **Vela Reach** star system. Fly between planets, scan them, mine
resource asteroids, and log everything you find. Survey all six planets, then
reach the deep-space Anomaly to complete the expedition — before your fuel or
your hull runs out.

## How to play

- **W / A / S / D** or **arrow keys** — thrust (the ship has real inertia)
- **Mouse click** — set an autopilot nav target; the ship flies there itself
- **E** (or click a planet while in range) — scan a planet
- **Space** — mine a resource asteroid while close to one
- **P** — pause, **M** — mute, **R** — restart, **Enter** — launch from the title screen

## The loop

1. Launch from **Helios Station** and pick a planet on the star map.
2. Fly there (watch your fuel — thrust burns it) and scan it to log its
   resources and add survey data.
3. Mine asteroids for **Helium-3**, **Titanium** and **Exotic Crystals**.
4. Refuel and repair at Helios Station when you need to.
5. Survey all six planets to reach 100%, then fly to the **Anomaly** to finish.

Hull damage comes from asteroid collisions; running out of fuel far from the
station strands the ship. The discovery log (right side of the screen) records
every scan, find and event.

## Run it locally

```sh
node serve.ts
# open http://localhost:8080
```

## Screenshots

The game stages its own screenshot scenes with `?shot=start|play|scan|end`
(see `game/src/shots.js` and `shots.json`): each scene plays the real rules
forward from a fixed seed with an autopilot, so every screenshot is a genuine
render of the game's own code.

## Hand in

`main.ts` (Node 22+, standard library only) copies `game/` and `screenshots/`
to `/output` and writes `/output/dossier.json` with `buildDossier` from
`vendor/makefun-game.ts` (the kit's copy, unchanged):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Built for [make.fun's **Make the best space exploration game** bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200) as an
original entry. License: MIT.
