# WRECKYARD — Build it. Wreck it.

[![WRECKYARD](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![Rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/nemesisbug/best-physics-sandbox-game-20261129-0300/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![Reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/nemesisbug/best-physics-sandbox-game-20261129-0300/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

A complete, original physics sandbox game for the
[make.fun "Make the best physics sandbox game" bounty](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300).
It runs offline in a desktop browser from static files — no network requests,
no build step, keyboard + mouse.

## The game

Build towers, bridges and wild machines from planks, boxes, balls, wheels
and balloons — then knock them down with the wrecking ball, bombs and
earthquakes. A tiny verlet physics engine (written from scratch, no library)
makes every beam bend, snap and tumble: links stretch and break, towers lean
and fall apart piece by piece, and every hard landing kicks up dust and
shakes the screen.

**Three challenges, in order:**

1. **Tower Up!** — stack parts until something you built touches the yellow
   flag line high above the yard.
2. **Star Drop** — knock the golden star crate off its high shelf so it lands
   on the ground.
3. **Bridge It** — span the pit with planks and boxes, then roll the steel
   ball across to the far side.

Breaking things scores points on the Wreck-o-meter; finishing a challenge
pays a bonus and moves on to the next one.

## How to play

- **Build toolbar** (bottom): pick Plank, Box, Ball, Wheel or Balloon.
  Drag to lay a plank between two points; click to drop the other parts.
- **Grab** — drag any part around. **Pin** — bolt a point to the sky.
  **Erase** — delete a whole part.
- **Wrecking Ball** — drops a steel ball on a crane chain; swing it into
  your tower. **Bomb** — click anywhere for a blast. **Quake** — shakes the
  whole yard. **Wind Gust** — toggles a sideways wind.
- Keys: `1–5` parts, `G` grab, `X` erase, `B` bomb, `Q` quake, `W` wind,
  `N` next challenge, `C` clear, `R` fresh yard, `Space` pause.
- Sounds are synthesized live with WebAudio — no audio files.
- Tip: pin one end of a long plank to the sky and it becomes a swing — or a
  catapult arm. Balloons lift light loads; a balloon tied to a plank (by
  building it close) drags the whole thing upward.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

## Layout

- `game/index.html` — page, top bar, toolbar and canvas
- `game/src/config.js` — tuning, palette, tools, challenges
- `game/src/random.js` — seeded random (repeatable screenshot scenes)
- `game/src/physics.js` — the verlet engine: particles, links, collisions
- `game/src/parts.js` — part factories (plank, box, ball, wheel, balloon…)
- `game/src/world.js` — yard state, presets, challenges, scoring, effects
- `game/src/input.js` — mouse, keyboard and the toolbar
- `game/src/render.js` — all drawing: sky, yard, parts, dust, shake
- `game/src/audio.js` — synthesized sound effects
- `game/src/shots.js` — the four staged screenshot scenes
- `game/src/main.js` — boot, game loop, screens
- `screenshots/` — real renders of the game's own code
- `main.ts` — hands the game in (copies `game/` + `screenshots/`, writes the dossier)
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## Screenshots

1. `1-start.jpg` — the title screen over the opening yard
2. `2-collapse.jpg` — the wrecking ball smashing a tower mid-collapse
3. `3-bridge.jpg` — the steel ball rolling across a plank bridge over the pit
4. `4-wrecked.jpg` — the aftermath: rubble, dust and a wreck score

## License

MIT — see [LICENSE](LICENSE).
