// A circuit: a closed Catmull-Rom loop cut into samples, with the queries the
// cars and the renderer need — nearest sample, distance along the lap, curvature and gates.
// `points` is the track's own control-point loop (see tracks.js).
import { HALF_WIDTH, SAMPLES } from './config.js';

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function createTrack(points) {
  const TRACK_POINTS = points;
  const n = TRACK_POINTS.length;
  const raw = [];
  const per = SAMPLES / n;
  for (let i = 0; i < n; i += 1) {
    const p0 = TRACK_POINTS[(i - 1 + n) % n];
    const p1 = TRACK_POINTS[i];
    const p2 = TRACK_POINTS[(i + 1) % n];
    const p3 = TRACK_POINTS[(i + 2) % n];
    for (let j = 0; j < per; j += 1) raw.push(catmullRom(p0, p1, p2, p3, j / per));
  }
  // Resample to even spacing so "sample k" means a fixed distance along the lap.
  const cum = [0];
  for (let i = 1; i <= raw.length; i += 1) {
    const a = raw[i - 1];
    const b = raw[i % raw.length];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const length = cum[raw.length];
  const step = length / SAMPLES;
  const samples = [];
  let seg = 0;
  for (let i = 0; i < SAMPLES; i += 1) {
    const d = i * step;
    while (seg < raw.length - 1 && cum[seg + 1] < d) seg += 1;
    const a = raw[seg];
    const b = raw[(seg + 1) % raw.length];
    const span = cum[seg + 1] - cum[seg] || 1;
    const t = (d - cum[seg]) / span;
    samples.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  // Tangent and curvature per sample (curvature from the turn of the tangent).
  const tangent = [];
  const curvature = [];
  for (let i = 0; i < SAMPLES; i += 1) {
    const a = samples[(i - 1 + SAMPLES) % SAMPLES];
    const b = samples[(i + 1) % SAMPLES];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    tangent.push([dx / len, dy / len]);
  }
  for (let i = 0; i < SAMPLES; i += 1) {
    const a = tangent[(i - 4 + SAMPLES) % SAMPLES];
    const b = tangent[(i + 4) % SAMPLES];
    const cross = a[0] * b[1] - a[1] * b[0];
    curvature.push(Math.abs(cross) / (8 * step));
  }
  const gates = [0.25, 0.5, 0.75].map((f) => Math.floor(f * SAMPLES));

  function nearest(x, y, hint) {
    // Local search around the last known sample; a full scan only when lost.
    const span = 90;
    let best = hint ?? 0;
    let bestD = Infinity;
    const scan = (from, to) => {
      for (let k = from; k <= to; k += 1) {
        const i = ((k % SAMPLES) + SAMPLES) % SAMPLES;
        const dx = samples[i][0] - x;
        const dy = samples[i][1] - y;
        const d = dx * dx + dy * dy;
        if (d < bestD) { bestD = d; best = i; }
      }
    };
    if (hint === undefined) scan(0, SAMPLES - 1);
    else {
      scan(hint - span, hint + span);
      if (bestD > (HALF_WIDTH + 320) * (HALF_WIDTH + 320)) scan(0, SAMPLES - 1);
    }
    return { index: best, dist: Math.sqrt(bestD) };
  }

  /** Signed lateral offset from the centreline at a sample: + is left of travel. */
  function lateral(x, y, index) {
    const t = tangent[index];
    return (x - samples[index][0]) * -t[1] + (y - samples[index][1]) * t[0];
  }

  return {
    samples,
    tangent,
    curvature,
    length,
    step,
    gates,
    nearest,
    lateral,
    pointAt(distance) {
      const i = ((Math.floor(distance / step) % SAMPLES) + SAMPLES) % SAMPLES;
      return samples[i];
    },
    tangentAt(distance) {
      const i = ((Math.floor(distance / step) % SAMPLES) + SAMPLES) % SAMPLES;
      return tangent[i];
    },
    curvatureAt(distance) {
      const i = ((Math.floor(distance / step) % SAMPLES) + SAMPLES) % SAMPLES;
      return curvature[i];
    },
  };
}
