// Sunset Circuit GP tuning: the field, the cars, the two tracks, the race
// length and every colour. The playfield is a fixed 1280 by 720 logical
// area; the renderer scales it to the window, so no rule depends on the
// screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** A race is three laps of a closed circuit, six cars on the grid. */
export const RACE = { laps: 3, cars: 6, countdownSeconds: 3.2 };

/**
 * The three cars a player can pick. They play differently on purpose:
 * the Kestrel is balanced, the Mule grips hard but tops out early, the
 * Wasp is quickest in a straight line and slides the most.
 */
export const CARS = [
  {
    id: 'kestrel',
    name: 'Kestrel GT',
    blurb: 'Balanced coupe. Forgives late braking.',
    topSpeed: 238,
    accel: 195,
    grip: 1.0,
    steer: 2.35,
    length: 56,
    width: 28,
    body: '#e8442e',
    trim: '#ffd9d2',
    silhouette: 'coupe',
  },
  {
    id: 'mule',
    name: 'Mule Pickup',
    blurb: 'Heavy truck. Grips like glue, slow on straights.',
    topSpeed: 206,
    accel: 168,
    grip: 1.3,
    steer: 2.05,
    length: 64,
    width: 32,
    body: '#2e7de8',
    trim: '#d7e9ff',
    silhouette: 'truck',
  },
  {
    id: 'wasp',
    name: 'Wasp Buggy',
    blurb: 'Featherweight buggy. Fastest, slides everywhere.',
    topSpeed: 258,
    accel: 218,
    grip: 0.78,
    steer: 2.6,
    length: 50,
    width: 30,
    body: '#f2b21b',
    trim: '#fff3cf',
    silhouette: 'buggy',
  },
];

/** Rival liveries: each AI car is told apart by silhouette and colour. */
export const RIVALS = [
  { name: 'VEX', body: '#7c4dff', trim: '#e6dcff', silhouette: 'coupe', skill: 0.985 },
  { name: 'ORO', body: '#12b76a', trim: '#d3f8e3', silhouette: 'buggy', skill: 0.965 },
  { name: 'MIRA', body: '#f4f6f8', trim: '#39424e', silhouette: 'coupe', skill: 0.975 },
  { name: 'DUNE', body: '#ff7a1a', trim: '#ffe7d1', silhouette: 'truck', skill: 0.945 },
  { name: 'PICO', body: '#22c3d6', trim: '#d9fbff', silhouette: 'buggy', skill: 0.955 },
];

/**
 * The two circuits. Control points in field coordinates, joined by a
 * smooth closed curve in track.js. Sunset Bay flows; Harbor Hairpins
 * folds back on itself and rewards braking early.
 */
export const TRACKS = [
  {
    id: 'sunset',
    name: 'Sunset Bay',
    blurb: 'Keyhole loop · S-bend · hairpin',
    width: 124,
    points: [
      [260, 520], [480, 555], [740, 530], [960, 555], [1090, 430],
      [1030, 270], [860, 215], [700, 290], [560, 205], [400, 150],
      [250, 200], [185, 330], [210, 460],
    ],
    ground: '#3f9e4d',
    groundAlt: '#379145',
    sand: '#e8cf8f',
    water: '#2f9fd8',
  },
  {
    id: 'harbor',
    name: 'Harbor Hairpins',
    blurb: 'Dusk folds · brake early',
    dusk: true,
    width: 104,
    // Same closed loop, listed from the top straight so the start
    // line and grid sit on a straight instead of inside a fold.
    points: [
      [640, 130], [380, 120], [210, 240], [300, 390], [220, 540],
      [430, 570], [560, 430], [430, 300], [580, 190], [790, 230],
      [900, 360], [1060, 330], [1080, 170], [880, 110],
    ],
    ground: '#5b6b7a',
    groundAlt: '#526270',
    sand: '#c9b48a',
    water: '#2b7fb8',
  },
];

export const PALETTE = {
  backdrop: '#101820',
  asphalt: '#3a4149',
  asphaltEdge: '#2c3138',
  kerbRed: '#e8442e',
  kerbWhite: '#f4f6f8',
  line: '#ffffff',
  text: '#ffffff',
  textDim: '#c9d6e3',
  panel: 'rgba(10, 18, 28, 0.82)',
  accent: '#ffb020',
  good: '#3ddc84',
  bad: '#ff5d5d',
  smoke: 'rgba(235, 240, 245, 0.55)',
  spark: '#ffd166',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best total time is kept between visits (this browser only). */
export const BEST_KEY = 'sunset-circuit.best';
