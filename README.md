# Lantern Grand Prix — Moonlit Harbor Kart Cup

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/linshaoo/lantern-grand-prix/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/linshaoo/lantern-grand-prix/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://github.com/linshaoo/lantern-grand-prix/blob/main/LICENSE)

A complete, original kart racer that runs in a desktop browser from static
files — no build step, no network requests, no external assets.

Eight karts, three laps of a lantern-lit harbour circuit at night: a
festival straight under the ferris wheel, the Harbor Hairpin, a lighthouse
climb, festival esses, and a narrow **pier shortcut** where boost pads
reward the brave and the water punishes the greedy. Cross the chequered
finish first to take the Lantern Cup.

## Play

```sh
node serve.ts        # then open http://localhost:8080
```

Or open `game/index.html` through any static file server.

## Controls

| Input | Action |
| --- | --- |
| `W` / `↑` | Accelerate (hold on the grid to rev) |
| `S` / `↓` | Brake |
| `A` / `D` or `←` / `→`, or mouse | Steer |
| `Shift` into a turn | Drift — release for a mini-boost, hold longer for a super boost |
| `Space` / click | Use your item |
| `P` pause · `R` restart · `M` mute | |

## The race

- **Eight named racers** — you plus MIO, KENJI, PIP, SORA, BRAM, YUKI and
  OTTO — each with their own colours, pace and racing line, gentle
  rubber-banding, and items of their own: they boost past you and drop Ink
  Slicks you have to dodge.
- **Items that create comebacks**: drive through a floating `?` crate and
  the draw depends on where you run. Leaders get defence (Bubble Shield,
  Ink Slick); the back of the pack gets Ember Peppers, Triple Peppers and
  the **Seeker Lantern**, a glowing paper lantern that homes in on the kart
  ahead and spins it exactly once. A shield eats one hit, whoever sent it.
- **Drifting with intent**: hold Shift into a turn, watch the charge bar,
  release for the boost. Boosting into a rival spins *them* out.
- **A track worth learning**: item crates three abreast force a line
  choice, boost pads sit on the brave line, and the pier shortcut is
  narrow, planked and lined with boats — fast if you thread it, slow and
  splashy if you don't. Off-road grass drags hard.
- **Full race furniture**: countdown grid, live standings strip, lap
  counter with best lap, minimap with every kart on it, speedometer,
  item slot with roulette, confetti and a results table at the finish.
- **Procedural audio**: engine hum that tracks speed, drift charge,
  pickup chimes, spin-out whistle and a finish fanfare — synthesized,
  no audio files.

## Structure

- `game/src/track.js` — the circuit: segment-built road, curves, hills,
  pier shortcut, item crates, boost pads, banners, minimap outline.
- `game/src/karts.js` — the eight racers and kart drawing (shell, helmet,
  exhaust flames, drift smoke, bubble shield, name plates).
- `game/src/items.js` — the five pickups, position-weighted draw, icons
  and the floating crates.
- `game/src/scenery.js` — night sky, moon, ferris wheel, lighthouse beam,
  harbour skyline and roadside sprites.
- `game/src/render.js` — pseudo-3D projection, road, actors, HUD,
  minimap, title and results.
- `game/src/main.js` — race simulation: physics, drifting, AI, items,
  laps, positions, screenshot scenes (`?shot=grid|race|item|finish`).
- `game/src/audio.js` — synthesized WebAudio.
- `main.ts` — hands the entry in (copies `game/` + `screenshots/`, writes
  `dossier.json` with the vendored make.fun library).
