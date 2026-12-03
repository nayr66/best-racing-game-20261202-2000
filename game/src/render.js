// Drawing only: race state in, pixels out. The camera follows the
// player's car with a little lookahead; the circuit, its kerbs and
// the checkered start line are painted from the sampled centreline.
// Cars are told apart by silhouette (coupe, truck, buggy) as much as
// by colour. The HUD keeps to the corners: lap and place top left,
// the clock top centre, a big speed readout bottom right and the
// minimap bottom left, so the road itself stays clear.

import { CARS, FIELD, FONT, PALETTE, RACE, TRACKS } from './config.js';
import { carSpeed } from './cars.js';
import { buildTrack } from './track.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_RACE = 'race';
export const SCREEN_FINISH = 'finish';

const VIEW_W = 900;
const VIEW_H = 506;
// World zoom: the camera shows VIEW_W/ZOOM by VIEW_H/ZOOM world
// units, so cars fill the frame and speed reads at a glance. The
// minimap keeps the whole circuit shape in view.
const ZOOM = 1.55;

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
  for (let i = 0; i < 170; i += 1) {
    decor.push({ x: random() * FIELD.width, y: random() * FIELD.height, r: 6 + random() * 16, kind: Math.floor(random() * 7), spin: random() * Math.PI * 2 });
  }
  // Track outlines for the title cards, sampled once.
  const previews = TRACKS.map((def) => buildTrack(def).samples);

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
    // Global clearance: no decoration may sit on or beside any part
    // of the road, checked against every centreline sample.
    const clearOfRoad = (x, y) => {
      let min = Infinity;
      for (let i = 0; i < track.samples.length; i += 2) {
        const dx = track.samples[i][0] - x;
        const dy = track.samples[i][1] - y;
        const dd = dx * dx + dy * dy;
        if (dd < min) min = dd;
      }
      return Math.sqrt(min) > track.halfWidth + 24;
    };
    for (const d of decor) {
      if (!clearOfRoad(d.x, d.y)) continue;
      if (d.kind === 0) {
        // Round tree with a long sunset shadow.
        context.fillStyle = 'rgba(0,0,0,0.2)';
        context.beginPath(); context.arc(d.x + 7, d.y + 6, d.r, 0, Math.PI * 2); context.fill();
        context.fillStyle = '#2c7a3f';
        context.beginPath(); context.arc(d.x, d.y, d.r, 0, Math.PI * 2); context.fill();
        context.fillStyle = '#3f9e4d';
        context.beginPath(); context.arc(d.x - d.r * 0.25, d.y - d.r * 0.25, d.r * 0.55, 0, Math.PI * 2); context.fill();
      } else if (d.kind === 1) {
        context.fillStyle = '#8d99a6';
        context.beginPath(); context.arc(d.x, d.y, d.r * 0.55, 0, Math.PI * 2); context.fill();
      } else if (d.kind === 2) {
        // House: cream walls, terracotta roof.
        context.fillStyle = 'rgba(0,0,0,0.18)';
        context.fillRect(d.x - d.r * 0.7 + 4, d.y - d.r * 0.5 + 5, d.r * 1.4, d.r);
        context.fillStyle = '#f7e8b0';
        context.fillRect(d.x - d.r * 0.7, d.y - d.r * 0.5, d.r * 1.4, d.r);
        context.fillStyle = '#c65b3a';
        context.fillRect(d.x - d.r * 0.7, d.y - d.r * 0.5, d.r * 1.4, 6);
      } else if (d.kind === 3) {
        // Palm: trunk dot and six fronds.
        context.strokeStyle = '#2c7a3f';
        context.lineWidth = 4;
        context.lineCap = 'round';
        for (let f = 0; f < 6; f += 1) {
          const a = d.spin + (f * Math.PI) / 3;
          context.beginPath();
          context.moveTo(d.x, d.y);
          context.lineTo(d.x + Math.cos(a) * d.r * 1.5, d.y + Math.sin(a) * d.r * 1.5);
          context.stroke();
        }
        context.fillStyle = '#8a5a2b';
        context.beginPath(); context.arc(d.x, d.y, 3.5, 0, Math.PI * 2); context.fill();
      } else if (d.kind === 4) {
        // Tire stack: three dark rings.
        for (let t = 0; t < 3; t += 1) {
          context.fillStyle = t === 1 ? '#e8442e' : '#232a31';
          context.beginPath(); context.arc(d.x, d.y - t * 3, d.r * 0.5, 0, Math.PI * 2); context.fill();
          context.fillStyle = '#101820';
          context.beginPath(); context.arc(d.x, d.y - t * 3, d.r * 0.22, 0, Math.PI * 2); context.fill();
        }
      } else if (d.kind === 5) {
        // Spectator tent: a bright triangle.
        context.fillStyle = 'rgba(0,0,0,0.18)';
        context.beginPath();
        context.moveTo(d.x + 4, d.y - d.r * 0.8 + 4); context.lineTo(d.x + d.r + 4, d.y + d.r * 0.7 + 4); context.lineTo(d.x - d.r + 4, d.y + d.r * 0.7 + 4);
        context.closePath(); context.fill();
        context.fillStyle = '#ffb020';
        context.beginPath();
        context.moveTo(d.x, d.y - d.r * 0.8); context.lineTo(d.x + d.r, d.y + d.r * 0.7); context.lineTo(d.x - d.r, d.y + d.r * 0.7);
        context.closePath(); context.fill();
        context.fillStyle = '#e8442e';
        context.beginPath();
        context.moveTo(d.x, d.y - d.r * 0.8); context.lineTo(d.x + d.r * 0.45, d.y + d.r * 0.7); context.lineTo(d.x - d.r * 0.45, d.y + d.r * 0.7);
        context.closePath(); context.fill();
      } else {
        // Bush cluster: three overlapping blobs.
        context.fillStyle = '#357a41';
        for (const [ox, oy] of [[0, 0], [d.r * 0.6, d.r * 0.3], [-d.r * 0.6, d.r * 0.3]]) {
          context.beginPath(); context.arc(d.x + ox, d.y + oy, d.r * 0.55, 0, Math.PI * 2); context.fill();
        }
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
    // Start / finish: a wide checkered band across the road at s = 0,
    // big enough to read as the finish line from any frame.
    const p = track.pointAt(0);
    const nx = -p.ty;
    const ny = p.tx;
    const half = track.halfWidth;
    const cell = 13;
    for (let row = 0; row < 3; row += 1) {
      for (let col = -Math.floor(half / cell); col < Math.floor(half / cell); col += 1) {
        context.fillStyle = (row + col) % 2 === 0 ? '#101820' : '#ffffff';
        const cx = p.x + nx * col * cell + p.tx * (row - 1) * cell;
        const cy = p.y + ny * col * cell + p.ty * (row - 1) * cell;
        context.fillRect(cx - cell / 2, cy - cell / 2, cell, cell);
      }
    }
    // Start gantry just behind the line: two posts and a banner bar
    // with the race name, so the start reads as a start.
    const gp = track.pointAt(-18);
    const gnx = -gp.ty;
    const gny = gp.tx;
    const gx1 = gp.x + gnx * (half + 14);
    const gy1 = gp.y + gny * (half + 14);
    const gx2 = gp.x - gnx * (half + 14);
    const gy2 = gp.y - gny * (half + 14);
    context.fillStyle = '#101820';
    context.fillRect(gx1 - 5, gy1 - 5, 10, 10);
    context.fillRect(gx2 - 5, gy2 - 5, 10, 10);
    context.strokeStyle = '#101820';
    context.lineWidth = 10;
    context.beginPath(); context.moveTo(gx1, gy1); context.lineTo(gx2, gy2); context.stroke();
    context.save();
    context.translate(gp.x, gp.y);
    context.rotate(Math.atan2(gny, gnx));
    context.fillStyle = '#ffb020';
    context.fillRect(-75, -8, 150, 16);
    text('SUNSET CIRCUIT GP', 0, 1, 12, '#101820', 'center', 800);
    context.restore();
    // Grandstand on the water side of the start straight: roof,
    // benches and a crowd, clear of every part of the road.
    const gs = track.pointAt(120, half + 58);
    context.save();
    context.translate(gs.x, gs.y);
    context.rotate(Math.atan2(gs.ty, gs.tx));
    context.fillStyle = 'rgba(0,0,0,0.2)';
    context.fillRect(-82, -16, 168, 40);
    context.fillStyle = '#e8eef4';
    context.fillRect(-86, -20, 172, 44);
    context.fillStyle = '#c65b3a';
    context.fillRect(-86, -20, 172, 9);
    const crowd = ['#e8442e', '#2e7de8', '#f2b21b', '#12b76a', '#7c4dff', '#f4f6f8'];
    for (let row = 0; row < 3; row += 1) {
      for (let seat = 0; seat < 16; seat += 1) {
        context.fillStyle = crowd[(row * 16 + seat) % crowd.length];
        context.beginPath();
        context.arc(-76 + seat * 10, 0 + row * 8, 3, 0, Math.PI * 2);
        context.fill();
      }
    }
    context.restore();
  }

  function drawCarShape(car, label = true) {
    const spec = car.spec;
    // Drawn a touch larger than the physics box so the silhouette,
    // wheels and number read at screenshot size.
    const L = spec.length * 1.18;
    const W = spec.width * 1.18;
    context.save();
    context.translate(car.x, car.y);
    context.rotate(car.heading);
    // Long sunset shadow, then the body.
    context.fillStyle = 'rgba(0,0,0,0.3)';
    context.beginPath(); context.roundRect(-L / 2 + 5, -W / 2 + 7, L, W, 7); context.fill();
    // Exhaust flame at speed: pace you can see frozen.
    const speed = carSpeed(car);
    if (speed > 115) {
      const flicker = 0.75 + 0.25 * Math.sin(car.x * 0.6 + car.y * 0.45);
      const flame = (10 + (speed - 115) * 0.16) * flicker;
      context.fillStyle = 'rgba(255, 122, 26, 0.85)';
      context.beginPath();
      context.moveTo(-L / 2, -W * 0.16);
      context.lineTo(-L / 2 - flame, 0);
      context.lineTo(-L / 2, W * 0.16);
      context.closePath();
      context.fill();
      context.fillStyle = 'rgba(255, 209, 102, 0.9)';
      context.beginPath();
      context.moveTo(-L / 2, -W * 0.08);
      context.lineTo(-L / 2 - flame * 0.55, 0);
      context.lineTo(-L / 2, W * 0.08);
      context.closePath();
      context.fill();
    }
    // Wheels first so they peek out from under the body.
    context.fillStyle = '#141a20';
    const wy = W / 2 + 1;
    const ww = spec.silhouette === 'buggy' ? 12 : 10;
    const wh = spec.silhouette === 'buggy' ? 8 : 6;
    for (const [wx, wyy] of [[L * 0.3, -wy], [L * 0.3, wy], [-L * 0.32, -wy], [-L * 0.32, wy]]) {
      context.fillRect(wx - ww / 2, wyy - wh / 2, ww, wh);
    }
    context.fillStyle = spec.body;
    context.beginPath(); context.roundRect(-L / 2, -W / 2, L, W, 7); context.fill();
    context.fillStyle = spec.trim;
    if (spec.silhouette === 'coupe') {
      // Sleek coupe: glass cabin, racing stripe, rear wing.
      context.fillRect(-L / 2, -W * 0.14, L, W * 0.28);
      context.beginPath(); context.roundRect(-L * 0.06, -W * 0.36, L * 0.36, W * 0.72, 6); context.fill();
      context.fillStyle = '#1d2733';
      context.fillRect(-L * 0.52, -W * 0.52, L * 0.1, W * 1.04);
      context.fillStyle = spec.trim;
      context.fillRect(L * 0.34, -W * 0.38, L * 0.1, W * 0.76);
    } else if (spec.silhouette === 'truck') {
      // Pickup: cab up front, open bed with crates behind.
      context.fillRect(L * 0.12, -W * 0.44, L * 0.32, W * 0.88);
      context.fillStyle = 'rgba(0,0,0,0.28)';
      context.fillRect(-L * 0.48, -W * 0.42, L * 0.52, W * 0.84);
      context.fillStyle = '#c98f4e';
      context.fillRect(-L * 0.44, -W * 0.3, L * 0.18, W * 0.6);
      context.fillRect(-L * 0.22, -W * 0.3, L * 0.18, W * 0.6);
      context.fillStyle = spec.trim;
      context.fillRect(L * 0.46, -W * 0.4, L * 0.06, W * 0.8);
    } else {
      // Buggy: narrow body, roll cage, big rear wing.
      context.fillStyle = spec.body;
      context.beginPath(); context.roundRect(-L * 0.3, -W * 0.32, L * 0.72, W * 0.64, 6); context.fill();
      context.fillStyle = spec.trim;
      context.beginPath(); context.arc(L * 0.02, 0, W * 0.3, 0, Math.PI * 2); context.fill();
      context.strokeStyle = '#1d2733';
      context.lineWidth = 3;
      context.beginPath(); context.arc(L * 0.02, 0, W * 0.42, 0, Math.PI * 2); context.stroke();
      context.fillStyle = '#1d2733';
      context.fillRect(-L * 0.52, -W * 0.58, L * 0.12, W * 1.16);
    }
    // Number roundel on the roof: told apart at a glance.
    if (car.number) {
      context.fillStyle = '#ffffff';
      context.beginPath(); context.arc(-L * 0.02, 0, W * 0.3, 0, Math.PI * 2); context.fill();
      context.fillStyle = '#101820';
      context.font = `800 ${Math.round(W * 0.42)}px ${FONT}`;
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillText(String(car.number), -L * 0.02, 1);
    }
    context.restore();
    if (car.isPlayer) {
      context.fillStyle = '#ffffff';
      context.beginPath();
      context.moveTo(car.x - 9, car.y - spec.width - 20);
      context.lineTo(car.x + 9, car.y - spec.width - 20);
      context.lineTo(car.x, car.y - spec.width - 8);
      context.closePath();
      context.fill();
    } else if (label && car.name) {
      text(car.name, car.x, car.y - spec.width - 12, 12, 'rgba(255,255,255,0.85)', 'center', 700);
    }
  }

  function drawEffects(cars) {
    // Skid marks first, under everything: the road remembers a drift.
    for (const car of cars) {
      context.fillStyle = 'rgba(16,20,26,0.35)';
      for (const mark of car.marks) {
        context.save();
        context.translate(mark.x, mark.y);
        context.rotate(mark.heading);
        context.fillRect(-9, -car.spec.width * 0.3, 18, 3.4);
        context.fillRect(-9, car.spec.width * 0.3 - 3.4, 18, 3.4);
        context.restore();
      }
    }
    for (const car of cars) {
      for (const puff of car.smoke) {
        context.fillStyle = PALETTE.smoke;
        context.beginPath(); context.arc(puff.x, puff.y, puff.size, 0, Math.PI * 2); context.fill();
      }
      const speed = carSpeed(car);
      if (speed > 135) {
        // Speed streaks trailing the car: motion you can see frozen.
        const back = Math.atan2(car.vy, car.vx) + Math.PI;
        const len = 34 + (speed - 135) * 0.45;
        context.strokeStyle = 'rgba(255,255,255,0.5)';
        context.lineWidth = 3;
        context.lineCap = 'round';
        for (const off of [-car.spec.width * 0.32, 0, car.spec.width * 0.32]) {
          const px = car.x + Math.cos(back + Math.PI / 2) * off;
          const py = car.y + Math.sin(back + Math.PI / 2) * off;
          context.beginPath();
          context.moveTo(px, py);
          context.lineTo(px + Math.cos(back) * len, py + Math.sin(back) * len);
          context.stroke();
        }
      }
      if (car.scrape > 0.3) {
        context.fillStyle = PALETTE.spark;
        for (let i = 0; i < 7; i += 1) {
          const a = car.heading + Math.PI + (i - 3) * 0.42;
          const dist = 16 + (i % 3) * 7;
          context.fillRect(car.x + Math.cos(a) * dist - 2.5, car.y + Math.sin(a) * dist - 2.5, 5, 5);
        }
      }
    }
  }

  // Dusk at the harbor: a blue hour wash over the world, then every
  // car's headlights cutting a pale cone through it and red tails
  // glowing behind, so a night race reads at a glance.
  function drawDusk(cars) {
    context.fillStyle = 'rgba(14, 20, 52, 0.36)';
    context.fillRect(-400, -400, FIELD.width + 800, FIELD.height + 800);
    context.save();
    context.globalCompositeOperation = 'lighter';
    for (const car of cars) {
      const fx = Math.cos(car.heading);
      const fy = Math.sin(car.heading);
      const noseX = car.x + fx * car.spec.length * 0.55;
      const noseY = car.y + fy * car.spec.length * 0.55;
      const reach = 135;
      const spread = 40;
      context.fillStyle = 'rgba(255, 240, 180, 0.22)';
      context.beginPath();
      context.moveTo(noseX, noseY);
      context.lineTo(noseX + fx * reach - fy * spread, noseY + fy * reach + fx * spread);
      context.lineTo(noseX + fx * reach + fy * spread, noseY + fy * reach - fx * spread);
      context.closePath();
      context.fill();
      context.fillStyle = 'rgba(255, 240, 180, 0.35)';
      context.beginPath(); context.arc(noseX, noseY, 5, 0, Math.PI * 2); context.fill();
      const tailX = car.x - fx * car.spec.length * 0.55;
      const tailY = car.y - fy * car.spec.length * 0.55;
      context.fillStyle = 'rgba(255, 60, 50, 0.65)';
      context.beginPath(); context.arc(tailX - fy * car.spec.width * 0.28, tailY + fx * car.spec.width * 0.28, 4.2, 0, Math.PI * 2); context.fill();
      context.beginPath(); context.arc(tailX + fy * car.spec.width * 0.28, tailY - fx * car.spec.width * 0.28, 4.2, 0, Math.PI * 2); context.fill();
    }
    context.restore();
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
    panel(16, 14, 252, 104);
    text(`LAP ${player.lap}/${RACE.laps}`, 32, 40, 30, PALETTE.text);
    text(`POS ${place}/${RACE.cars}`, 32, 74, 24, PALETTE.accent);
    text(`LAST ${formatTime(player.lastLap)}`, 32, 100, 16, PALETTE.textDim, 'left', 600);
    panel(VIEW_W / 2 - 110, 14, 220, 56);
    text(formatTime(state.time, '0:00.0'), VIEW_W / 2, 42, 30, PALETTE.text, 'center');
    // Position tower: the whole field and the gaps, top right.
    const leader = state.order[0];
    panel(VIEW_W - 200, 14, 184, 30 + state.order.length * 24);
    text('STANDINGS', VIEW_W - 184, 32, 14, PALETTE.textDim, 'left', 700);
    state.order.forEach((car, i) => {
      const y = 58 + i * 24;
      const gap = leader === car ? 'LEADER' : `+${((leader.progress - car.progress) / 150).toFixed(1)}s`;
      text(`${i + 1} ${car.name}`, VIEW_W - 184, y, 16, car.isPlayer ? PALETTE.accent : PALETTE.text, 'left', 700);
      text(gap, VIEW_W - 30, y, 15, PALETTE.textDim, 'right', 600);
    });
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
      context.font = `800 44px ${FONT}`;
      const w = context.measureText(state.message).width + 44;
      panel(VIEW_W / 2 - w / 2, 92, w, 58);
      text(state.message, VIEW_W / 2, 122, 44, PALETTE.accent, 'center', 800);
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
    panel(VIEW_W / 2 - 430, 30, 860, 336);
    text('SUNSET CIRCUIT GP', VIEW_W / 2, 80, 52, PALETTE.text, 'center');
    text('Six cars. Three laps. Brake early, drift the hairpin, take the bay.', VIEW_W / 2, 120, 20, PALETTE.textDim, 'center', 500);
    CARS.forEach((car, i) => {
      const x = VIEW_W / 2 - 400 + i * 272;
      const picked = state.carIndex === i;
      context.fillStyle = picked ? 'rgba(255,176,32,0.22)' : 'rgba(255,255,255,0.06)';
      context.beginPath(); context.roundRect(x, 144, 256, 140, 12); context.fill();
      if (picked) { context.strokeStyle = PALETTE.accent; context.lineWidth = 3; context.stroke(); }
      const big = { ...car, length: car.length * 1.5, width: car.width * 1.5 };
      const ghost = { x: x + 128, y: 178, heading: 0, spec: big, isPlayer: false, number: 0 };
      drawCarShape(ghost, false);
      text(car.name, x + 128, 214, 20, PALETTE.text, 'center');
      // Stat bars: the three cars play differently, shown not told.
      const bars = [
        ['SPD', car.topSpeed / 270],
        ['ACC', car.accel / 230],
        ['GRP', car.grip / 1.4],
      ];
      bars.forEach(([label, frac], b) => {
        const by = 232 + b * 16;
        text(label, x + 22, by, 12, PALETTE.textDim, 'left', 700);
        context.fillStyle = 'rgba(255,255,255,0.16)';
        context.fillRect(x + 56, by - 4, 150, 8);
        context.fillStyle = picked ? PALETTE.accent : PALETTE.good;
        context.fillRect(x + 56, by - 4, 150 * Math.min(1, frac), 8);
      });
    });
    TRACKS.forEach((track, i) => {
      const x = VIEW_W / 2 - 400 + i * 412;
      const picked = state.trackIndex === i;
      context.fillStyle = picked ? 'rgba(255,176,32,0.22)' : 'rgba(255,255,255,0.06)';
      context.beginPath(); context.roundRect(x, 298, 388, 52, 12); context.fill();
      if (picked) { context.strokeStyle = PALETTE.accent; context.lineWidth = 3; context.stroke(); }
      // The circuit's own outline, so the two tracks read as two
      // different races before a wheel turns.
      const s = previews[i];
      const px = x + 16;
      const py = 304;
      const pw = 112;
      const ph = 40;
      context.strokeStyle = picked ? PALETTE.accent : '#e8f1f8';
      context.lineWidth = 2.4;
      context.beginPath();
      context.moveTo(px + (s[0][0] / FIELD.width) * pw, py + (s[0][1] / FIELD.height) * ph);
      for (let k = 6; k < s.length; k += 6) context.lineTo(px + (s[k][0] / FIELD.width) * pw, py + (s[k][1] / FIELD.height) * ph);
      context.closePath();
      context.stroke();
      text(track.name, x + 146, 318, 20, PALETTE.text, 'left');
      text(track.blurb, x + 146, 338, 12.5, PALETTE.textDim, 'left', 500);
    });
    panel(VIEW_W / 2 - 430, VIEW_H - 108, 860, 72);
    text('WASD / arrows drive · SPACE handbrake · C car · T track · ENTER race', VIEW_W / 2, VIEW_H - 82, 19, PALETTE.text, 'center', 600);
    text(best ? `Best total ${formatTime(best)}` : 'First race: finish all three laps to set a time.', VIEW_W / 2, VIEW_H - 56, 16, PALETTE.textDim, 'center', 500);
  }

  // A simple gold cup: bowl, handles, stem and base.
  function drawTrophy(x, y, s) {
    context.fillStyle = '#f2b21b';
    context.beginPath();
    context.moveTo(x - 16 * s, y - 18 * s);
    context.lineTo(x + 16 * s, y - 18 * s);
    context.lineTo(x + 11 * s, y + 2 * s);
    context.lineTo(x - 11 * s, y + 2 * s);
    context.closePath();
    context.fill();
    context.strokeStyle = '#f2b21b';
    context.lineWidth = 3.4 * s;
    context.beginPath(); context.arc(x - 18 * s, y - 10 * s, 6 * s, Math.PI * 0.4, Math.PI * 1.5); context.stroke();
    context.beginPath(); context.arc(x + 18 * s, y - 10 * s, 6 * s, Math.PI * 1.5, Math.PI * 0.6); context.stroke();
    context.fillRect(x - 2.5 * s, y + 2 * s, 5 * s, 8 * s);
    context.fillRect(x - 9 * s, y + 10 * s, 18 * s, 4 * s);
    context.fillStyle = 'rgba(255,255,255,0.35)';
    context.fillRect(x - 12 * s, y - 16 * s, 5 * s, 14 * s);
  }

  function drawFinish(state, place) {
    panel(VIEW_W / 2 - 330, 56, 660, 404);
    // Checkered strip across the top of the standings panel.
    const cell = 16;
    for (let col = 0; col < 660 / cell; col += 1) {
      for (let row = 0; row < 2; row += 1) {
        context.fillStyle = (row + col) % 2 === 0 ? '#101820' : '#ffffff';
        context.fillRect(VIEW_W / 2 - 330 + col * cell, 56 + row * cell, cell, cell);
      }
    }
    text(place === 1 ? 'YOU WIN THE BAY!' : `FINISHED ${place}${place === 2 ? 'ND' : place === 3 ? 'RD' : 'TH'}`, VIEW_W / 2, 110, 38, PALETTE.accent, 'center');
    // Podium: the top three cars parked on their steps, cup over
    // the winner, so the loop closes in one frame.
    const steps = [
      { car: state.order[1], x: VIEW_W / 2 - 118, h: 34, label: '2' },
      { car: state.order[0], x: VIEW_W / 2, h: 54, label: '1' },
      { car: state.order[2], x: VIEW_W / 2 + 118, h: 24, label: '3' },
    ];
    const baseY = 258;
    for (const step of steps) {
      if (!step.car) continue;
      context.fillStyle = step.label === '1' ? '#f2b21b' : '#8d99a6';
      context.fillRect(step.x - 52, baseY - step.h, 104, step.h);
      text(step.label, step.x, baseY - step.h / 2, 20, '#101820', 'center', 800);
      const big = { ...step.car.spec, length: step.car.spec.length * 1.3, width: step.car.spec.width * 1.3 };
      const ghost = { ...step.car, spec: big, x: step.x, y: baseY - step.h - 24, heading: 0, number: step.car.number };
      drawCarShape(ghost, false);
      text(step.car.name, step.x, baseY + 15, 15, step.car.isPlayer ? PALETTE.accent : PALETTE.text, 'center', 700);
    }
    drawTrophy(VIEW_W / 2, baseY - 54 - 54, 1.0);
    // Full classification with championship points and the best lap.
    const points = [25, 18, 15, 12, 10, 8];
    state.order.forEach((car, i) => {
      const y = 290 + i * 25;
      const label = car.finished ? formatTime(car.finishTime) : 'racing…';
      text(`${i + 1}. ${car.name}`, VIEW_W / 2 - 270, y, 19, car.isPlayer ? PALETTE.accent : PALETTE.text);
      text(label, VIEW_W / 2 + 150, y, 19, PALETTE.textDim, 'right');
      text(`${points[i]} PTS`, VIEW_W / 2 + 270, y, 17, PALETTE.good, 'right', 700);
    });
    const bestCar = state.cars.reduce((a, b) => (b.bestLap && (!a.bestLap || b.bestLap < a.bestLap) ? b : a), state.cars[0]);
    text(`BEST LAP ${formatTime(bestCar.bestLap)} · ${bestCar.name}`, VIEW_W / 2, 432, 16, PALETTE.textDim, 'center', 600);
    text('ENTER race again · C car · T track', VIEW_W / 2, 450, 16, PALETTE.textDim, 'center', 600);
  }

  /** Paint one frame for the given screen. */
  function draw(state, screen, best, place) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    const player = state.player;
    const halfW = VIEW_W / (2 * ZOOM);
    const halfH = VIEW_H / (2 * ZOOM);
    const camX = Math.max(halfW, Math.min(FIELD.width - halfW, player.x + player.vx * 0.35));
    const camY = Math.max(halfH, Math.min(FIELD.height - halfH, player.y + player.vy * 0.35));
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    context.translate(VIEW_W / 2, VIEW_H / 2);
    context.scale(ZOOM, ZOOM);
    context.translate(-camX, -camY);
    drawTrack(state.track);
    drawEffects(state.cars);
    for (const car of state.cars) drawCarShape(car);
    if (state.track.def.dusk) drawDusk(state.cars);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_FINISH) { drawMinimap(state, 16, VIEW_H - 150, 212, 134); drawFinish(state, place); }
    else drawHud(state, place);
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, formatTime };
}
