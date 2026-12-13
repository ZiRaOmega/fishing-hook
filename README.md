# Tidewater

[![make.fun bounty](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/ZiRaOmega/fishing-hook/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/ZiRaOmega/fishing-hook/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)

A day of fishing on the drowned lake, built for the [make.fun Best Fishing Game bounty](https://make.fun/bounty/best-fishing-game-20261213-1200). Plain ES modules, offline-only, zero dependencies, zero build step.

## How to Play

- **Cast & Reel**: Hold `Space`, `Enter`, or click/hold on the water to charge cast power, release to cast, press to strike on a bite, and modulate reeling during a fight so tension neither snaps the line nor goes slack.
- **Depth**: `W` / `S` or `Up` / `Down` adjusts hook depth to match where each species feeds (Reed Shallows, The Weedbed, The Drop-off, Sunken Steeple, Snag Trees).
- **Market & Tackle Shop**: Press `M` (or click **Market**) to sell the keepnet's catch for coins and upgrade your rod, line, hook, and bait.
- **Cancel / Reel In**: `Esc` or `R`.

## Screenshots

| Frame | Scene |
|---|---|
| `screenshots/1-cover.jpg` | Golden hour fight: bent rod, taut line, breaching 7.4 kg pike, near-red tension gauge, and full HUD |
| `screenshots/2-cast.jpg` | Morning cast over The Weedbed & Drop-off: dipping float with rings and bite warning, cast readout, weeds, shoal, and steeple |
| `screenshots/3-catch.jpg` | Landed pike showcase with species art, weight, length, coin value, catch ledger, and daily weight quota |
| `screenshots/4-market.jpg` | Lakeside Market & Tackle Shop: day's catch sold, purse updated, and tackle upgrades with prices |

## Run & Verify Locally

```bash
node serve.ts                                  # Play locally at http://localhost:8080
node tools/shoot.mjs                           # Capture all 4 deterministic screenshots
node tools/playtest.mjs                        # Run headless end-to-end playthrough
MAKEFUN_OUTPUT_DIR=out node main.ts            # Build dossier and output bundle
```

## Architecture

Each module under `game/src/` owns one job:

- `config.js` — view geometry, day clock, quota, and tackle catalogs (rods, lines, hooks, baits)
- `random.js` — seeded mulberry32 RNG, weighted draws, and deterministic hashes
- `lake.js` — drowned-valley cross-section bed, named spots, weeds, lily pads, rings, and splash physics
- `fish.js` — 10 freshwater species, hourly feeding windows, cruising AI, and bite state machine
- `cast.js` — rod tip geometry, power charging, projectile cast flight, and depth control
- `reel.js` — hooked-fish fight physics (runs, sulks, breaches, stamina, snap & slack tension limits)
- `catch.js` — landing records, species bests, catch ledger, and daily weight quota bonus
- `day.js` — dawn-to-dusk clock, hourly restocking, and day rollover
- `shop.js` — lakeside fish market selling and tackle shop purchasing/equipping
- `art.js` — procedural fish species illustration, skiff, angler, bending rod, float, steeple, and snags
- `render.js` — sky interpolation by hour, water cross-section, light shafts, line physics, and scene composition
- `hud.js` — top status strip, cast power meter, bite callout, tension gauge, catch card, market overlay, and day summary
- `input.js` — keyboard, pointer, and clickable HUD hit-testing
- `audio.js` — lazy WebAudio procedural sound effects
- `bot.js` & `shots.js` — deterministic autopilot and staged screenshot scenes (`?shot=cover|cast|catch|market&seed=7`)
- `main.js` — fixed-timestep simulation loop and entry boot
