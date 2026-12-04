[![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Avapage/makefun-space-exploration-20261204/rank.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Avapage/makefun-space-exploration-20261204/reward.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)

# Starlight Charter — a space exploration game

One ship. Twelve uncharted worlds. A tank of fuel and a contract to keep.

**Starlight Charter** is a complete, original 2D space exploration game built for the [make.fun best space exploration game bounty](https://make.fun/c/best-space-exploration-game-20261204-1200). It plays offline in a desktop browser from static files: no network requests, no sign-in, no sound files, no build step.

## The game

You captain the survey ship **Wayfarer** in the Kestrel Reach, a 4200 x 2800 sector holding 12 planets, 3 anomalies, a home station, 2 fuel depots, 6 salvage pods and 3 asteroid fields.

- **Fly** with W A S D or the arrow keys (Newtonian thrust and drift), or click anywhere on the map to set an autopilot course.
- **Scan** a world with E when you are close and slow: the scan answers with the world's type, its story and its survey value.
- **Land** with F on a scanned world to harvest credits and top up fuel.
- **Manage fuel**: every burn spends it. Refuel free at Meridian Gate, buy it at depots, or call a rescue tug (R, 25 credits) when you run dry.
- **Mind your hull**: asteroid fields and hard landings break it. Repair at Meridian Gate.
- **Win** by charting every world and anomaly (100% survey) and docking home at Meridian Gate. The discovery log records everything you found, and the minimap tracks the whole sector.

## Play it

```sh
node serve.ts
# open http://localhost:8080 in desktop Chrome
```

Controls: W/S thrust and brake, A/D steer, E scan, F land, click to set a course, R rescue, P pause, M sound. Screenshots can be staged with `?demo=flight`, `?demo=scan` or `?demo=log`.

## Layout

- `game/index.html` — page shell and HUD
- `game/style.css` — interface styling
- `game/src/main.js` — boot, game loop and state machine
- `game/src/sector.js` — sector generation: planets, anomalies, depots, fields
- `game/src/ship.js` — ship physics, fuel, hull, rescue
- `game/src/scan.js` — scanning, landing and the discovery log
- `game/src/render.js` — canvas drawing and the minimap
- `game/src/hud.js` — meters, log panel, target card, toasts
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — synthesized WebAudio cues (no audio files)
- `game/src/random.js` — seeded randomness and math helpers
- `game/src/shots.js` — screenshot staging (`?demo=`)
- `main.ts` — the entry program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## License

MIT — see [LICENSE](LICENSE).
