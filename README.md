# STARWARD — Survey of the Veil Reach

[![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/vip-mts/starward-survey-of-the-veil-reach/rank.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/vip-mts/starward-survey-of-the-veil-reach/reward.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)

Pilot the survey ship **Kestrel** across the Veil Reach, an uncharted star
system. Scan seven sites before the survey window closes — then bring the
data home to Lantern Gate.

- **Fuel is the decision.** Thrust burns fuel; braking burns fuel too.
  Refuel only by docking at Lantern Gate or by skimming the gas giant
  Thalassa once its helium-3 clouds are charted. Run dry twice and you are
  adrift.
- **Time is the decision.** A 10-minute survey window. The far sites pay
  the most science and cost the most time.
- **Discoveries change the next move.** The Old Beacon charts the hidden
  Veil Anomaly; Thalassa's helium-3 unlocks field refuelling; the derelict
  ark on Vesper pays 200 science.
- **Hazards:** asteroid belts, a wandering ion storm, Cinder's magma heat
  and the star Aurelia itself.

## Play

```sh
node serve.ts
# open http://localhost:8080
```

W / ↑ thrust · A / D turn · S brake · click a planet to autopilot · M mute.
Fly close to a site and hold steady — the scan answers in 3 seconds.

## Layout

- `game/index.html` — the page; `game/src/` holds one file per job:
  `config.js` (tuning), `random.js` (seeded RNG), `world.js` (the Reach:
  star, planets, beacon, anomaly, belts, storm), `ship.js` (thrust, drift,
  fuel), `scan.js` (scan channel and discoveries), `audio.js` (WebAudio
  sounds, all synthesized), `render.js` (canvas drawing and HUD),
  `input.js` (keyboard and mouse), `game.js` (mission, log, win/lose),
  `main.js` (bootstrap and fixed-step loop).
- `screenshots/` — four real renders of the game in headless Chrome.
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  `/output` and writes `/output/dossier.json`.

Original art, sounds, music and names throughout — no assets from any
commercial game.
