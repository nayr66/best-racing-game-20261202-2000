# Sunset Circuit GP — best-racing-game-20261202-2000

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/nayr66/best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/nayr66/best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

Six cars, three laps, two circuits. Brake early for the hairpins,
drift the tight ones with the handbrake, and keep five rivals behind
you to the checkered line. The cars play differently: the Kestrel GT
is balanced, the Mule Pickup grips hard but tops out early, and the
Wasp Buggy is quickest in a straight line and slides everywhere. The
circuits differ too: Sunset Bay flows through fast sweepers, while
Harbor Hairpins folds back on itself and punishes late braking.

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
- `screenshots/` — four real frames: mid-race pack, title with car and
  track picks, the start lights, and the finish standings.
