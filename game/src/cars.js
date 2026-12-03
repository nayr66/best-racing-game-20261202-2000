// Cars: arcade physics and the rival drivers. A car is a point with a
// heading and a velocity; grip pulls the velocity toward the heading,
// which is what makes a handbrake slide read as a drift. Off the
// asphalt the ground drags; past the kerb the barrier scrapes speed
// away. Rivals aim at a lookahead point on the centreline and brake
// for the bend they can see coming.

import { RACE } from './config.js';

const DRAG = 0.12;
const OFFROAD_DRAG = 2.4;
const BRAKE = 260;
const REVERSE_TOP = 70;

/** One car on the grid. `spec` is a CARS entry (or a rival's build). */
export function makeCar(spec, name, isPlayer) {
  return {
    spec,
    name,
    isPlayer,
    x: 0, y: 0, heading: 0, vx: 0, vy: 0,
    steerVis: 0,
    drift: 0,
    scrape: 0,
    smoke: [],
    marks: [],
    hint: 0,
    progress: 0,
    lap: 1,
    lapStart: 0,
    lastLap: 0,
    bestLap: 0,
    finished: false,
    finishTime: 0,
    lane: 0,
    mood: 1,
  };
}

/** Speed along the heading, in px/s (the HUD turns it into km/h). */
export function carSpeed(car) {
  return Math.hypot(car.vx, car.vy);
}

/**
 * Advance one car. `input` is {throttle, brake, steer, handbrake}
 * with steer in -1..1. `track` answers where the road is.
 */
export function stepCar(car, input, dt, track) {
  const spec = car.spec;
  const near = track.nearest(car.x, car.y, car.hint);
  car.hint = near.index;
  const onRoad = near.distance <= track.halfWidth;
  const onKerb = !onRoad && near.distance <= track.halfWidth + 14;

  const speed = carSpeed(car);
  const steerRate = spec.steer * Math.min(1, speed / 90) * (input.handbrake ? 1.25 : 1);
  car.heading += input.steer * steerRate * dt * (speed > 4 ? 1 : 0);
  car.steerVis += (input.steer - car.steerVis) * Math.min(1, dt * 10);

  const fx = Math.cos(car.heading);
  const fy = Math.sin(car.heading);
  const forward = car.vx * fx + car.vy * fy;
  const sideX = car.vx - fx * forward;
  const sideY = car.vy - fy * forward;

  let accel = 0;
  if (input.throttle) accel += spec.accel * Math.max(0, 1 - forward / spec.topSpeed);
  if (input.brake) accel -= forward > 8 ? BRAKE : spec.accel * 0.55;
  car.vx += fx * accel * dt;
  car.vy += fy * accel * dt;

  // Grip: bleed the sideways slide. A handbrake keeps most of it.
  const grip = (input.handbrake ? 1.1 : 7.5) * spec.grip;
  const keep = Math.exp(-grip * dt);
  car.vx = fx * (car.vx * fx + car.vy * fy) + sideX * keep;
  car.vy = fy * (car.vx * fx + car.vy * fy) + sideY * keep;

  const drag = onRoad || onKerb ? DRAG : OFFROAD_DRAG;
  const dragKeep = Math.exp(-drag * dt);
  car.vx *= dragKeep;
  car.vy *= dragKeep;
  if (input.brake && forward <= 8) {
    const rev = Math.hypot(car.vx, car.vy);
    if (rev > REVERSE_TOP) { car.vx *= REVERSE_TOP / rev; car.vy *= REVERSE_TOP / rev; }
  }

  car.x += car.vx * dt;
  car.y += car.vy * dt;

  // Barrier: a hard edge just past the kerb. Hitting it scrapes.
  const after = track.nearest(car.x, car.y, car.hint);
  car.hint = after.index;
  const wall = track.halfWidth + 26;
  car.scrape = Math.max(0, car.scrape - dt * 2);
  if (after.distance > wall) {
    const p = track.pointAt(after.s);
    const nx = (car.x - p.x) / (after.distance || 1);
    const ny = (car.y - p.y) / (after.distance || 1);
    car.x = p.x + nx * wall;
    car.y = p.y + ny * wall;
    const into = car.vx * nx + car.vy * ny;
    if (into > 0) { car.vx -= nx * into * 1.4; car.vy -= ny * into * 1.4; }
    car.vx *= 0.86; car.vy *= 0.86;
    car.scrape = 1;
  }

  // Drift smoke: spawned while sliding sideways at speed, big enough
  // to read in a still frame. Skid marks stay on the road behind.
  const slide = Math.hypot(sideX, sideY);
  car.drift = slide > 55 && speed > 90 ? Math.min(1, slide / 160) : Math.max(0, car.drift - dt * 3);
  if (car.drift > 0.25 && car.smoke.length < 48) {
    car.smoke.push({ x: car.x - fx * spec.length * 0.32, y: car.y - fy * spec.length * 0.32, life: 0.95, size: 10 + slide * 0.11 });
  }
  for (let i = car.smoke.length - 1; i >= 0; i -= 1) {
    car.smoke[i].life -= dt;
    car.smoke[i].size += dt * 27;
    if (car.smoke[i].life <= 0) car.smoke.splice(i, 1);
  }
  if (car.drift > 0.3 && onRoad) {
    const last = car.marks[car.marks.length - 1];
    if (!last || Math.hypot(car.x - last.x, car.y - last.y) > 7) {
      car.marks.push({ x: car.x, y: car.y, heading: car.heading });
      if (car.marks.length > 220) car.marks.shift();
    }
  }

  // Progress along the lap, unwrapped so laps can be counted.
  const prev = car.progress % track.total;
  let delta = after.s - prev;
  if (delta < -track.total / 2) delta += track.total;
  if (delta > track.total / 2) delta -= track.total;
  car.progress += delta;
  return { onRoad, near: after };
}

/**
 * What a rival driver does this step: chase a lookahead point on its
 * lane, brake when the bend ahead is sharp, and swing wide to pass a
 * slower car. `rubber` keeps the field close: a rival far behind the
 * player finds a little pace, one far ahead eases off.
 */
export function aiInput(car, track, rivals, playerProgress) {
  const speed = carSpeed(car);
  const look = 90 + speed * 0.85;
  const gap = playerProgress - car.progress;
  const rubber = Math.max(0.92, Math.min(1.08, 1 + gap / 7000));
  let lane = car.lane;
  for (const other of rivals) {
    if (other === car) continue;
    const ahead = other.progress - car.progress;
    if (ahead > 0 && ahead < 70) lane = other.lane > 0 ? -track.halfWidth * 0.55 : track.halfWidth * 0.55;
  }
  const target = track.pointAt(car.progress + look, lane);
  const wanted = Math.atan2(target.y - car.y, target.x - car.x);
  let diff = wanted - car.heading;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const bend = track.bendAhead(car.progress + speed * 0.4, 150 + speed * 0.7);
  const cornerSpeed = car.spec.topSpeed * car.mood * rubber * (1 - Math.min(0.62, bend * 1.15));
  return {
    throttle: speed < cornerSpeed,
    brake: speed > cornerSpeed + 26,
    steer: Math.max(-1, Math.min(1, diff * 2.2)),
    handbrake: Math.abs(diff) > 0.85 && speed > 150,
  };
}

/** Push overlapping cars apart; the slower one loses a little pace. */
export function collideCars(cars) {
  for (let i = 0; i < cars.length; i += 1) {
    for (let j = i + 1; j < cars.length; j += 1) {
      const a = cars[i];
      const b = cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const min = (a.spec.width + b.spec.width) * 0.72;
      if (dist > 0 && dist < min) {
        const push = ((min - dist) / dist) * 0.5;
        a.x -= dx * push; a.y -= dy * push;
        b.x += dx * push; b.y += dy * push;
        a.vx *= 0.97; a.vy *= 0.97;
        b.vx *= 0.97; b.vy *= 0.97;
        a.scrape = Math.max(a.scrape, 0.6);
        b.scrape = Math.max(b.scrape, 0.6);
      }
    }
  }
}

export { RACE };
