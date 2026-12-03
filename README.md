# Sunset Circuit GP — best-racing-game-20261202-2000

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/nayr66/best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/nayr66/best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

Six cars, three laps, two circuits. Brake early for the hairpins,
drift the tight ones with the handbrake — the road keeps your skid
marks — and keep five rivals behind you to the checkered line under
the start gantry. The cars play differently and look it: the Kestrel
GT coupe is balanced, the Mule Pickup grips hard but tops out early,
and the Wasp Buggy is quickest in a straight line and slides
everywhere; each rival carries its own number and name. The circuits
differ too: Sunset Bay is a keyhole loop with a long start straight,
an S-bend and one tight hairpin, while Harbor Hairpins folds back on
itself at dusk and punishes late braking — headlights on, taillights
glowing. A zoomed follow camera keeps the cars big in frame; exhaust
flames, speed streaks, drift smoke and barrier sparks show the pace;
the standings tower keeps the whole field and its gaps in sight, and
the finish closes with a podium, championship points and the best
lap of the race.

## Play

Open `game/index.html` in a desktop browser (or `node serve.ts`, then
http://localhost:8080). WASD or arrows drive; Space is the handbrake;
C cycles the car and T the track on the title screen; Enter starts
the race; R restarts. The HUD shows lap, position, race clock, speed
and a minimap with every car on it.

## Layout

- `game/src/config.js` — field, the three cars, the two tracks, colours.
- `game/src/track.js` — circuit geometry: centreline, nearest road, bends.
- `game/src/cars.js` — car physics, drift, barrier scrapes, rival drivers.
- `game/src/race.js` — grid, start lights, laps, positions, finish.
- `game/src/render.js` — circuit, cars, smoke, HUD and screens.
- `game/src/input.js` — keyboard and mouse.
- `game/src/audio.js` — synthesised engine, beeps and skid.
- `game/src/shots.js` — the deterministic screenshot scenes.
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to
  `/output` and writes the dossier with the vendored make.fun library.
- `screenshots/` — four real frames: a nose-to-tail duel on the
  final lap, title with car stat bars and track outlines, the dusk
  start grid at Harbor Hairpins under two red lights with headlights
  on, and the finish podium with points and best lap.
