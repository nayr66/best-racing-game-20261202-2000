// Drawing only: race state in, pixels out. The camera follows the
// player's car with a little lookahead; the circuit, its kerbs and
// the checkered start line are painted from the sampled centreline.
// Cars are told apart by silhouette (coupe, truck, buggy) as much as
// by colour. The HUD keeps to the corners: lap and place top left,
// the clock top centre, a big speed readout bottom right and the
// minimap bottom left, so the road itself stays clear.

import { CARS, FIELD, FONT, PALETTE, RACE, TRACKS } from './config.js';
import { carSpeed } from './cars.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_RACE = 'race';
export const SCREEN_FINISH = 'finish';

const VIEW_W = 980;
const VIEW_H = 552;

function formatTime(seconds, empty = '--:--.-') {
  if (!seconds) return empty;
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`;
}

export function createRenderer(canvas, random) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const decor = [];
  for (let i = 0; i < 90; i += 1) {
    decor.push({ x: random() * FIELD.width, y: random() * FIELD.height, r: 6 + random() * 16, kind: Math.floor(random() * 3) });
  }

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(window.innerWidth * ratio);
    canvas.height = Math.round(window.innerHeight * ratio);
    view.scale = Math.min(canvas.width / VIEW_W, canvas.height / VIEW_H);
    view.x = (canvas.width - VIEW_W * view.scale) / 2;
    view.y = (canvas.height - VIEW_H * view.scale) / 2;
  }

  function text(value, x, y, size, color, align = 'left', weight = 700) {
    context.font = `${weight} ${size}px ${FONT}`;
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'middle';
    context.fillText(value, x, y);
  }

  function panel(x, y, w, h) {
    context.fillStyle = PALETTE.panel;
    context.beginPath();
    context.roundRect(x, y, w, h, 14);
    context.fill();
  }

  function drawGround(track) {
    const def = track.def;
    context.fillStyle = def.ground;
    context.fillRect(-400, -400, FIELD.width + 800, FIELD.height + 800);
    context.fillStyle = def.groundAlt;
    for (let y = 0; y < FIELD.height; y += 96) {
      if ((y / 96) % 2 === 0) context.fillRect(-400, y, FIELD.width + 800, 48);
    }
    // A band of water along the bottom edge: the bay the circuit hugs.
    context.fillStyle = def.water;
    context.fillRect(-400, FIELD.height - 26, FIELD.width + 800, 426);
    context.fillStyle = def.sand;
    context.fillRect(-400, FIELD.height - 38, FIELD.width + 800, 12);
    for (const d of decor) {
      const near = track.nearest(d.x, d.y, track.indexAt(0));
      if (near.distance < track.halfWidth + 30) continue;
      if (d.kind === 0) {
        context.fillStyle = 'rgba(0,0,0,0.18)';
        context.beginPath(); context.arc(d.x + 3, d.y + 4, d.r, 0, Math.PI * 2); context.fill();
        context.fillStyle = '#2c7a3f';
        context.beginPath(); context.arc(d.x, d.y, d.r, 0, Math.PI * 2); context.fill();
      } else if (d.kind === 1) {
        context.fillStyle = '#8d99a6';
        context.beginPath(); context.arc(d.x, d.y, d.r * 0.55, 0, Math.PI * 2); context.fill();
      } else {
        context.fillStyle = '#f7e8b0';
        context.fillRect(d.x - d.r * 0.7, d.y - d.r * 0.5, d.r * 1.4, d.r);
        context.fillStyle = '#c65b3a';
        context.fillRect(d.x - d.r * 0.7, d.y - d.r * 0.5, d.r * 1.4, 5);
      }
    }
  }

  function strokeCentreline(track, width, style, dash) {
    context.strokeStyle = style;
    context.lineWidth = width;
    context.lineJoin = 'round';
    context.lineCap = 'round';
    context.setLineDash(dash || []);
    context.beginPath();
    const s = track.samples;
    context.moveTo(s[0][0], s[0][1]);
    for (let i = 1; i < s.length; i += 1) context.lineTo(s[i][0], s[i][1]);
    context.closePath();
    context.stroke();
    context.setLineDash([]);
  }

  function drawTrack(track) {
    drawGround(track);
    // Kerbs first (red, then white dashes), then the asphalt over them.
    strokeCentreline(track, track.def.width + 26, PALETTE.kerbRed);
    strokeCentreline(track, track.def.width + 26, PALETTE.kerbWhite, [26, 26]);
    strokeCentreline(track, track.def.width, PALETTE.asphalt);
    strokeCentreline(track, 3, 'rgba(255,255,255,0.5)', [18, 22]);
    // Start / finish: a checkered band across the road at s = 0.
    const p = track.pointAt(0);
    const nx = -p.ty;
    const ny = p.tx;
    const half = track.halfWidth;
    const cell = 11;
    for (let row = 0; row < 2; row += 1) {
      for (let col = -Math.floor(half / cell); col < Math.floor(half / cell); col += 1) {
        context.fillStyle = (row + col) % 2 === 0 ? '#101820' : '#ffffff';
        const cx = p.x + nx * col * cell + p.tx * (row - 0.5) * cell;
        const cy = p.y + ny * col * cell + p.ty * (row - 0.5) * cell;
        context.fillRect(cx - cell / 2, cy - cell / 2, cell, cell);
      }
    }
    // Start gantry: two posts and a banner the cars drive under.
    context.fillStyle = '#101820';
    context.fillRect(p.x + nx * (half + 8) - 4, p.y + ny * (half + 8) - 4, 8, 8);
    context.fillRect(p.x - nx * (half + 8) - 4, p.y - ny * (half + 8) - 4, 8, 8);
  }

  function drawCarShape(car) {
    const spec = car.spec;
    const L = spec.length;
    const W = spec.width;
    context.save();
    context.translate(car.x, car.y);
    context.rotate(car.heading);
    context.fillStyle = 'rgba(0,0,0,0.28)';
    context.beginPath(); context.roundRect(-L / 2 + 2, -W / 2 + 3, L, W, 6); context.fill();
    context.fillStyle = spec.body;
    context.beginPath(); context.roundRect(-L / 2, -W / 2, L, W, 6); context.fill();
    context.fillStyle = spec.trim;
    if (spec.silhouette === 'coupe') {
      context.beginPath(); context.roundRect(-L * 0.08, -W * 0.34, L * 0.34, W * 0.68, 5); context.fill();
      context.fillRect(L * 0.3, -W * 0.4, L * 0.12, W * 0.8);
    } else if (spec.silhouette === 'truck') {
      context.fillRect(L * 0.08, -W * 0.42, L * 0.3, W * 0.84);
      context.fillStyle = 'rgba(0,0,0,0.22)';
      context.fillRect(-L * 0.46, -W * 0.4, L * 0.48, W * 0.8);
    } else {
      context.beginPath(); context.arc(0, 0, W * 0.3, 0, Math.PI * 2); context.fill();
      context.fillRect(-L * 0.5, -W * 0.55, L * 0.16, W * 1.1);
    }
    context.fillStyle = '#141a20';
    const wy = W / 2 - 2;
    for (const [wx, wyy] of [[L * 0.3, -wy], [L * 0.3, wy], [-L * 0.32, -wy], [-L * 0.32, wy]]) {
      context.fillRect(wx - 4, wyy - 3, 8, 6);
    }
    context.restore();
    if (car.isPlayer) {
      context.strokeStyle = '#ffffff';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(car.x - 7, car.y - spec.width - 14);
      context.lineTo(car.x + 7, car.y - spec.width - 14);
      context.lineTo(car.x, car.y - spec.width - 5);
      context.closePath();
      context.stroke();
    }
  }

  function drawEffects(cars) {
    for (const car of cars) {
      for (const puff of car.smoke) {
        context.fillStyle = PALETTE.smoke;
        context.beginPath(); context.arc(puff.x, puff.y, puff.size, 0, Math.PI * 2); context.fill();
      }
      if (car.scrape > 0.3) {
        context.fillStyle = PALETTE.spark;
        for (let i = 0; i < 4; i += 1) {
          const a = car.heading + Math.PI + (i - 1.5) * 0.5;
          context.fillRect(car.x + Math.cos(a) * 14 - 1.5, car.y + Math.sin(a) * 14 - 1.5, 3, 3);
        }
      }
    }
  }

  function drawMinimap(state, x, y, w, h) {
    const track = state.track;
    panel(x, y, w, h);
    const sx = w / FIELD.width;
    const sy = h / FIELD.height;
    context.strokeStyle = '#e8f1f8';
    context.lineWidth = 3;
    context.beginPath();
    const s = track.samples;
    context.moveTo(x + s[0][0] * sx, y + s[0][1] * sy);
    for (let i = 4; i < s.length; i += 4) context.lineTo(x + s[i][0] * sx, y + s[i][1] * sy);
    context.closePath();
    context.stroke();
    for (const car of state.cars) {
      context.fillStyle = car.spec.body;
      context.beginPath(); context.arc(x + car.x * sx, y + car.y * sy, car.isPlayer ? 5 : 4, 0, Math.PI * 2); context.fill();
      if (car.isPlayer) {
        context.strokeStyle = '#ffffff';
        context.lineWidth = 2;
        context.beginPath(); context.arc(x + car.x * sx, y + car.y * sy, 7, 0, Math.PI * 2); context.stroke();
      }
    }
  }

  function drawHud(state, place) {
    const player = state.player;
    panel(16, 14, 252, 86);
    text(`LAP ${player.lap}/${RACE.laps}`, 32, 40, 30, PALETTE.text);
    text(`POS ${place}/${RACE.cars}`, 32, 74, 24, PALETTE.accent);
    panel(VIEW_W / 2 - 110, 14, 220, 56);
    text(formatTime(state.time, '0:00.0'), VIEW_W / 2, 42, 30, PALETTE.text, 'center');
    const kmh = Math.round(carSpeed(player) * 0.62);
    panel(VIEW_W - 236, VIEW_H - 118, 220, 102);
    text(`${kmh}`, VIEW_W - 196, VIEW_H - 78, 56, PALETTE.text);
    text('KM/H', VIEW_W - 108, VIEW_H - 64, 20, PALETTE.textDim);
    context.fillStyle = 'rgba(255,255,255,0.18)';
    context.fillRect(VIEW_W - 220, VIEW_H - 34, 188, 8);
    context.fillStyle = kmh > 200 ? PALETTE.bad : PALETTE.accent;
    context.fillRect(VIEW_W - 220, VIEW_H - 34, 188 * Math.min(1, kmh / 260), 8);
    drawMinimap(state, 16, VIEW_H - 150, 212, 134);
    text(`BEST ${formatTime(player.bestLap)}`, 32, VIEW_H - 168, 18, PALETTE.textDim);
    if (state.messageT > 0 && state.message) {
      text(state.message, VIEW_W / 2, 120, 44, PALETTE.accent, 'center');
    }
    if (state.phase === 'lights') {
      const lit = Math.min(3, Math.floor(state.lightsT) + 1);
      panel(VIEW_W / 2 - 130, 96, 260, 84);
      for (let i = 0; i < 3; i += 1) {
        context.fillStyle = i < lit ? '#ff3b30' : 'rgba(255,255,255,0.15)';
        context.beginPath(); context.arc(VIEW_W / 2 - 62 + i * 62, 138, 24, 0, Math.PI * 2); context.fill();
      }
    }
  }

  function drawTitle(state, best) {
    panel(VIEW_W / 2 - 430, 36, 860, 300);
    text('SUNSET CIRCUIT GP', VIEW_W / 2, 86, 52, PALETTE.text, 'center');
    text('Six cars. Three laps. Brake early, drift the hairpin, take the bay.', VIEW_W / 2, 126, 20, PALETTE.textDim, 'center', 500);
    CARS.forEach((car, i) => {
      const x = VIEW_W / 2 - 400 + i * 272;
      const picked = state.carIndex === i;
      context.fillStyle = picked ? 'rgba(255,176,32,0.22)' : 'rgba(255,255,255,0.06)';
      context.beginPath(); context.roundRect(x, 152, 256, 104, 12); context.fill();
      if (picked) { context.strokeStyle = PALETTE.accent; context.lineWidth = 3; context.stroke(); }
      const ghost = { x: x + 128, y: 192, heading: 0, spec: car, isPlayer: false };
      drawCarShape(ghost);
      text(car.name, x + 128, 228, 20, PALETTE.text, 'center');
      text(`${Math.round(car.topSpeed * 0.62)} km/h · grip ${car.grip.toFixed(2)}`, x + 128, 248, 15, PALETTE.textDim, 'center', 500);
    });
    TRACKS.forEach((track, i) => {
      const x = VIEW_W / 2 - 400 + i * 412;
      const picked = state.trackIndex === i;
      context.fillStyle = picked ? 'rgba(255,176,32,0.22)' : 'rgba(255,255,255,0.06)';
      context.beginPath(); context.roundRect(x, 272, 388, 48, 12); context.fill();
      if (picked) { context.strokeStyle = PALETTE.accent; context.lineWidth = 3; context.stroke(); }
      text(track.name, x + 194, 296, 20, PALETTE.text, 'center');
    });
    panel(VIEW_W / 2 - 430, VIEW_H - 108, 860, 72);
    text('WASD / arrows drive · SPACE handbrake · C car · T track · ENTER race', VIEW_W / 2, VIEW_H - 82, 19, PALETTE.text, 'center', 600);
    text(best ? `Best total ${formatTime(best)}` : 'First race: finish all three laps to set a time.', VIEW_W / 2, VIEW_H - 56, 16, PALETTE.textDim, 'center', 500);
  }

  function drawFinish(state, place) {
    panel(VIEW_W / 2 - 320, 90, 640, 330);
    text(place === 1 ? 'YOU WIN THE BAY!' : `FINISHED ${place}${place === 2 ? 'ND' : place === 3 ? 'RD' : 'TH'}`, VIEW_W / 2, 140, 40, PALETTE.accent, 'center');
    state.order.forEach((car, i) => {
      const y = 196 + i * 34;
      const label = car.finished ? formatTime(car.finishTime) : 'racing…';
      text(`${i + 1}. ${car.name}`, VIEW_W / 2 - 260, y, 22, car.isPlayer ? PALETTE.accent : PALETTE.text);
      text(label, VIEW_W / 2 + 260, y, 22, PALETTE.textDim, 'right');
    });
    text('ENTER race again · C car · T track', VIEW_W / 2, 392, 18, PALETTE.textDim, 'center', 600);
  }

  /** Paint one frame for the given screen. */
  function draw(state, screen, best, place) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    const player = state.player;
    const camX = Math.max(VIEW_W / 2, Math.min(FIELD.width - VIEW_W / 2, player.x + player.vx * 0.35));
    const camY = Math.max(VIEW_H / 2, Math.min(FIELD.height - VIEW_H / 2, player.y + player.vy * 0.35));
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    context.translate(VIEW_W / 2 - camX, VIEW_H / 2 - camY);
    drawTrack(state.track);
    drawEffects(state.cars);
    for (const car of state.cars) drawCarShape(car);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_FINISH) { drawHud(state, place); drawFinish(state, place); }
    else drawHud(state, place);
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, formatTime };
}
