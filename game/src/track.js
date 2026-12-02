// Track geometry: a closed circuit built from control points with a
// Catmull-Rom curve, sampled once into a centreline with arc lengths.
// Everything else asks this module three questions: where is the road
// at distance s, how far is a point from the road, and how sharply
// does the road bend ahead (which is what the AI brakes for).

const SAMPLES_PER_SPAN = 24;

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

/** Build the sampled centreline for one track definition. */
export function buildTrack(def) {
  const pts = def.points;
  const n = pts.length;
  const samples = [];
  for (let i = 0; i < n; i += 1) {
    const p0 = pts[(i + n - 1) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let j = 0; j < SAMPLES_PER_SPAN; j += 1) {
      samples.push(catmull(p0, p1, p2, p3, j / SAMPLES_PER_SPAN));
    }
  }
  const count = samples.length;
  const lengths = new Array(count + 1).fill(0);
  for (let i = 0; i < count; i += 1) {
    const a = samples[i];
    const b = samples[(i + 1) % count];
    lengths[i + 1] = lengths[i] + Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  const total = lengths[count];
  const tangents = samples.map((_, i) => {
    const a = samples[(i + count - 1) % count];
    const b = samples[(i + 1) % count];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const m = Math.hypot(dx, dy) || 1;
    return [dx / m, dy / m];
  });

  function wrap(s) {
    return ((s % total) + total) % total;
  }

  /** Index of the sample at or just before arc distance s. */
  function indexAt(s) {
    const w = wrap(s);
    let lo = 0;
    let hi = count;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (lengths[mid + 1] <= w) lo = mid + 1;
      else hi = mid;
    }
    return lo % count;
  }

  /** Point on the centreline at s, shifted sideways by `lateral`. */
  function pointAt(s, lateral = 0) {
    const i = indexAt(s);
    const p = samples[i];
    const t = tangents[i];
    return { x: p[0] - t[1] * lateral, y: p[1] + t[0] * lateral, tx: t[0], ty: t[1], index: i };
  }

  /**
   * The nearest centreline sample to (x, y), searched around `hint`
   * (a sample index the caller keeps per car) so the answer is cheap
   * and stable lap after lap.
   */
  function nearest(x, y, hint) {
    let best = hint % count;
    let bestD = Infinity;
    for (let k = -30; k <= 60; k += 1) {
      const i = (hint + k + count) % count;
      const dx = samples[i][0] - x;
      const dy = samples[i][1] - y;
      const d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = i; }
    }
    const p = samples[best];
    const t = tangents[best];
    const lateral = (x - p[0]) * -t[1] + (y - p[1]) * t[0];
    return { index: best, s: lengths[best], distance: Math.sqrt(bestD), lateral };
  }

  /** How sharply the road bends over the next `look` pixels: 0..1. */
  function bendAhead(s, look) {
    const a = pointAt(s);
    const b = pointAt(s + look);
    const dot = Math.max(-1, Math.min(1, a.tx * b.tx + a.ty * b.ty));
    return 1 - dot;
  }

  return { def, samples, tangents, lengths, total, halfWidth: def.width / 2, wrap, indexAt, pointAt, nearest, bendAhead };
}
