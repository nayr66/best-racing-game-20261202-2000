// Sunset Circuit GP: six cars, three laps, two circuits. Pick a car
// that suits the track — the Mule grips the hairpins, the Wasp owns
// the straights and slides through everything else — brake early for
// the folds, drift the tight ones, and keep the field behind you.
//
// Boot and the one loop: input is read every frame, the race advances
// in fixed 1/60 s steps, and the renderer paints what is there.
// ?seed=N fixes the rivals' moods. ?shot=play|title|grid|finish (with
// &seed=N) stages that scene instead of running the loop, paints it
// twice and sets window.__shotReady for a screenshot.

import { BEST_KEY, STEP } from './config.js';
import { createAudio } from './audio.js';
import { carSpeed } from './cars.js';
import { ACTION_CAR_NEXT, ACTION_CONFIRM, ACTION_RESTART, ACTION_TRACK_NEXT, createInput } from './input.js';
import { createRace, EVENT_FINISH, EVENT_GO, EVENT_LAP } from './race.js';
import { makeRandom } from './random.js';
import { createRenderer, SCREEN_FINISH, SCREEN_RACE, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);
const trackParam = Number.parseInt(params.get('track') ?? '', 10);
const carParam = Number.parseInt(params.get('car') ?? '', 10);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
let trackIndex = Number.isInteger(trackParam) ? Math.abs(trackParam) % 2 : 0;
let carIndex = Number.isInteger(carParam) ? Math.abs(carParam) % 3 : 0;
let race = createRace(makeRandom(seed), trackIndex, carIndex);
const renderer = createRenderer(canvas, makeRandom(seed ^ 0x9e3779b9));

function readBest() {
  try {
    return Number.parseFloat(window.localStorage.getItem(BEST_KEY) ?? '0') || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best time then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, race);
  let painted = 0;
  function paint() {
    renderer.draw(race.state, scene.screen, scene.best, race.placeOf(race.state.player));
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  const audio = createAudio();
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let lightsHeard = 0;

  function announce(message) {
    status.textContent = message;
  }

  function rebuild() {
    race = createRace(makeRandom(seed), trackIndex, carIndex);
    lightsHeard = 0;
  }

  function startRace() {
    rebuild();
    accumulator = 0;
    screen = SCREEN_RACE;
    announce('On the grid. Watch the lights.');
  }

  function handleActions() {
    const actions = input.takeActions();
    if (!actions) return;
    audio.unlock();
    if (actions & ACTION_CAR_NEXT) {
      carIndex = (carIndex + 1) % 3;
      if (screen !== SCREEN_RACE) rebuild();
    }
    if (actions & ACTION_TRACK_NEXT) {
      trackIndex = (trackIndex + 1) % 2;
      if (screen !== SCREEN_RACE) rebuild();
    }
    if (actions & ACTION_RESTART && screen === SCREEN_RACE) startRace();
    if (actions & ACTION_CONFIRM && screen !== SCREEN_RACE) startRace();
  }

  function step() {
    const player = race.state.player;
    const events = race.step(STEP, input.drive(window.innerWidth / 2));
    if (race.state.phase === 'lights') {
      const lit = Math.min(3, Math.floor(race.state.lightsT) + 1);
      if (lit > lightsHeard) { lightsHeard = lit; audio.light(); }
    }
    if (events & EVENT_GO) { audio.go(); announce('Go!'); }
    if (events & EVENT_LAP) { audio.lap(); announce(race.state.message); }
    if (events & EVENT_FINISH) {
      audio.finish();
      screen = SCREEN_FINISH;
      const total = player.finishTime;
      if (!best || total < best) { best = total; saveBest(best); }
      announce(`Finished ${race.placeOf(player)} of 6.`);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_RACE) {
      while (accumulator >= STEP && screen === SCREEN_RACE) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    const player = race.state.player;
    audio.frame(
      Math.min(1, carSpeed(player) / player.spec.topSpeed),
      player.drift,
      screen === SCREEN_RACE && race.state.phase === 'racing',
    );
    renderer.draw(race.state, screen, best, race.placeOf(player));
  }

  announce('Sunset Circuit GP. Pick a car and a track, then press Enter to race.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
