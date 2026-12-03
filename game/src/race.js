// The race itself: the grid, the start lights, lap counting, live
// positions and the finish. It owns the cars and the clock; rendering
// and input live elsewhere. Positions are progress along the circuit
// (lap times the lap length, plus distance into the lap), so the
// order on screen is always the order on the road.

import { CARS, RACE, RIVALS, TRACKS } from './config.js';
import { aiInput, collideCars, makeCar, stepCar } from './cars.js';
import { buildTrack } from './track.js';

export const EVENT_GO = 1;
export const EVENT_LAP = 2;
export const EVENT_FINISH = 4;

/** Rival builds borrow the three player specs, tuned by skill. */
function rivalSpec(index) {
  const base = CARS[index % CARS.length];
  const rival = RIVALS[index];
  return {
    ...base,
    topSpeed: base.topSpeed * rival.skill,
    accel: base.accel * (0.92 + rival.skill * 0.08),
    body: rival.body,
    trim: rival.trim,
    silhouette: rival.silhouette,
    name: rival.name,
  };
}

export function createRace(random, trackIndex, carIndex) {
  const track = buildTrack(TRACKS[trackIndex]);
  const playerSpec = CARS[carIndex];
  const cars = [makeCar(playerSpec, 'YOU', true)];
  cars[0].number = 7;
  for (let i = 0; i < RACE.cars - 1; i += 1) {
    const car = makeCar(rivalSpec(i), RIVALS[i].name, false);
    car.number = i + 1;
    car.mood = 0.97 + random() * 0.05;
    car.lane = (random() * 2 - 1) * track.halfWidth * 0.45;
    cars.push(car);
  }
  const state = {
    track,
    trackIndex,
    carIndex,
    cars,
    player: cars[0],
    phase: 'lights',
    lightsT: 0,
    time: 0,
    order: [...cars],
    message: '',
    messageT: 0,
  };

  /** Two columns of three, staggered behind the start line. */
  function grid() {
    cars.forEach((car, i) => {
      const row = Math.floor(i / 2);
      const col = i % 2;
      const s = -30 - row * 52;
      const lateral = (col === 0 ? -1 : 1) * track.halfWidth * 0.42;
      const p = track.pointAt(s, lateral);
      car.x = p.x;
      car.y = p.y;
      car.heading = Math.atan2(p.ty, p.tx);
      car.vx = 0; car.vy = 0;
      car.progress = s;
      car.lap = 1;
      car.lapStart = 0;
      car.lastLap = 0;
      car.bestLap = 0;
      car.finished = false;
      car.finishTime = 0;
      car.smoke.length = 0;
      car.marks.length = 0;
      car.hint = track.indexAt(s);
    });
    state.phase = 'lights';
    state.lightsT = 0;
    state.time = 0;
    state.message = '';
  }

  function sortOrder() {
    state.order.sort((a, b) => {
      if (a.finished !== b.finished) return a.finished ? -1 : 1;
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      return b.progress - a.progress;
    });
  }

  /**
   * One fixed step. `playerInput` drives the player's car once the
   * lights go out. Returns EVENT_* flags for sound and announcements.
   */
  function step(dt, playerInput) {
    let events = 0;
    if (state.phase === 'lights') {
      state.lightsT += dt;
      if (state.lightsT >= RACE.countdownSeconds) {
        state.phase = 'racing';
        state.message = 'GO!';
        state.messageT = 1.1;
        events |= EVENT_GO;
      }
      return events;
    }
    if (state.phase !== 'racing') return events;
    state.time += dt;
    if (state.messageT > 0) state.messageT -= dt;

    for (const car of cars) {
      const input = car.isPlayer
        ? playerInput
        : aiInput(car, track, cars, state.player.progress);
      const beforeLap = Math.floor(car.progress / track.total);
      stepCar(car, input, dt, track);
      const afterLap = Math.floor(car.progress / track.total);
      if (afterLap > beforeLap && car.progress > 0) {
        car.lap = Math.min(RACE.laps, afterLap + 1);
        const lapTime = state.time - car.lapStart;
        if (car.lapStart > 0 || afterLap > 0) {
          car.lastLap = lapTime;
          if (car.bestLap === 0 || lapTime < car.bestLap) car.bestLap = lapTime;
        }
        car.lapStart = state.time;
        if (car.isPlayer && afterLap < RACE.laps) {
          state.message = afterLap === RACE.laps - 1 ? 'FINAL LAP' : `LAP ${car.lap}`;
          state.messageT = 1.6;
          events |= EVENT_LAP;
        }
        if (afterLap >= RACE.laps && !car.finished) {
          car.finished = true;
          car.finishTime = state.time;
          if (car.isPlayer) events |= EVENT_FINISH;
        }
      }
    }
    collideCars(cars);
    sortOrder();
    if (state.player.finished) state.phase = 'finished';
    return events;
  }

  /** 1-based place of a car right now. */
  function placeOf(car) {
    return state.order.indexOf(car) + 1;
  }

  grid();
  return { state, step, grid, placeOf };
}
