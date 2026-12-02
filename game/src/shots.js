// The screenshot scenes behind ?shot=play|title|grid|finish. Each one
// plays the real race forward from the grid, the player's car driven
// by the same rival brain the AI uses (at full mood), so every frame
// is what a real race looks like and the same seed gives the same
// frame. `play` stops mid second lap in a close pack; `finish` runs
// the whole race out to the standings.

import { STEP } from './config.js';
import { aiInput } from './cars.js';
import { EVENT_FINISH } from './race.js';
import { SCREEN_FINISH, SCREEN_RACE, SCREEN_TITLE } from './render.js';

const PLAY_LIMIT_SECONDS = 150;
const FINISH_LIMIT_SECONDS = 420;

/** Drive the player's car with the rival brain, lane centred. */
function autopilot(race) {
  const { state } = race;
  const player = state.player;
  const savedLane = player.lane;
  player.lane = 0;
  const input = aiInput(player, state.track, state.cars, player.progress);
  player.lane = savedLane;
  return input;
}

function playUntil(race, limitSeconds, ready) {
  for (let i = 0; i < limitSeconds / STEP; i += 1) {
    const events = race.step(STEP, autopilot(race));
    if (events & EVENT_FINISH) return true;
    if (ready(race.state)) return true;
  }
  return race.state.player.finished;
}

/**
 * Set `race` to the named scene and return the screen to draw over it
 * and the best total to show. `grid` freezes the start lights with
 * two reds lit; `title` leaves the cars on the grid behind the cards.
 */
export function stageShot(name, race) {
  race.grid();
  if (name === 'title') return { screen: SCREEN_TITLE, best: 0 };
  if (name === 'grid') {
    race.state.lightsT = 1.4;
    return { screen: SCREEN_RACE, best: 0 };
  }
  if (name === 'finish') {
    // Run the whole field home so the standings carry real times.
    for (let i = 0; i < FINISH_LIMIT_SECONDS / STEP; i += 1) {
      if (race.state.cars.every((c) => c.finished)) break;
      race.state.phase = 'racing';
      race.step(STEP, autopilot(race));
    }
    race.state.phase = 'finished';
    return { screen: SCREEN_FINISH, best: race.state.player.finishTime };
  }
  // play: the cover. Second lap, at speed, rivals in frame.
  const ready = (st) => {
    if (st.player.lap < 2 || st.phase !== 'racing') return false;
    const speed = Math.hypot(st.player.vx, st.player.vy);
    if (speed < 138) return false;
    const near = st.cars.filter((c) => !c.isPlayer && Math.abs(c.progress - st.player.progress) < 540);
    return near.length >= 1;
  };
  playUntil(race, PLAY_LIMIT_SECONDS, ready);
  return { screen: SCREEN_RACE, best: 0 };
}
