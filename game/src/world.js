// The race itself: eight cars, arcade physics, AI rivals, laps and timing, skid marks,
// drift smoke, slipstream, dust and sparks. Everything advances in fixed STEP slices;
// nothing here reads the clock, so a staged scene plays back exactly the same way every time.
import { BOOST, BOOST_PADS, CAR, CARS, HALF_WIDTH, LAPS, SAMPLES, STEP, WORLD } from './config.js';
import { TRACKS } from './tracks.js';
import { createTrack } from './track.js';
import { createRandom } from './random.js';

export const EVENT_FINISH = 1;
export const EVENT_LAP = 2;
export const EVENT_GATE = 4;

const TWO_PI = Math.PI * 2;

function angleDiff(a, b) {
  let d = (a - b) % TWO_PI;
  if (d > Math.PI) d -= TWO_PI;
  if (d < -Math.PI) d += TWO_PI;
  return d;
}

function makeCar(def, track, gridIndex, random) {
  // Grid: two rows behind the start line, player at the back of the front row.
  const row = Math.floor(gridIndex / 2);
  const col = gridIndex % 2;
  const back = 46 + row * 52;
  const side = (col === 0 ? -26 : 26);
  const idx = Math.round(((-back / track.step) % SAMPLES + SAMPLES) % SAMPLES) % SAMPLES;
  const p = track.samples[idx];
  const t = track.tangent[idx];
  const nx = -t[1];
  const ny = t[0];
  return {
    def,
    x: p[0] + nx * side,
    y: p[1] + ny * side,
    angle: Math.atan2(t[1], t[0]),
    vx: 0,
    vy: 0,
    steer: 0,
    throttle: 0,
    sample: idx,
    s: -back,
    lap: 1,
    gates: 0,
    lapStart: 0,
    laps: [],
    finished: false,
    finishTime: 0,
    offTrack: false,
    slip: 0,
    speed: 0,
    wobble: random() * TWO_PI,
    skill: def.skill,
    /** nitro meter 0..100; the player starts with enough for one early burst */
    boost: 45,
    boosting: false,
    /** per-driver handling: top speed, acceleration and grip from the roster */
    maxSpeed: def.maxSpeed ?? CAR.maxSpeed,
    accel: def.accel ?? CAR.accel,
    gripTrack: def.grip ?? CAR.gripTrack,
    /** tucked in another car's wake this step: slipstream */
    drafting: false,
  };
}

export function createWorld(seed, trackIndex = 0) {
  const random = createRandom(seed);
  const trackDef = TRACKS[trackIndex] ?? TRACKS[0];
  const track = createTrack(trackDef.points);
  const cars = CARS.map((def, i) => makeCar(def, track, i, random));
  /** Boost pads as distances along the lap, from the config fractions. */
  const pads = BOOST_PADS.map((f) => f * track.length);
  const state = {
    track,
    trackDef,
    trackIndex,
    cars,
    pads,
    time: 0,
    lap: 1,
    finished: false,
    winner: null,
    skids: [],
    particles: [],
    events: 0,
  };

  function reset() {
    const r2 = createRandom(seed);
    state.cars = CARS.map((def, i) => makeCar(def, track, i, r2));
    state.time = 0;
    state.lap = 1;
    state.finished = false;
    state.winner = null;
    state.skids = [];
    state.particles = [];
    state.events = 0;
  }

  function driveAI(car, dt) {
    // Chase a point up the racing line; brake for the corner ahead.
    const ahead = car.s + 46 + car.speed * 0.14;
    const target = track.pointAt(ahead);
    const tan = track.tangentAt(ahead);
    const lat = (car.def.number % 3 - 1) * 16;
    const tx = target[0] + -tan[1] * lat;
    const ty = target[1] + tan[0] * lat;
    const want = Math.atan2(ty - car.y, tx - car.x);
    const diff = angleDiff(want, car.angle);
    const curv = track.curvatureAt(car.s + 130);
    let targetSpeed = (600 - curv * 14000) * car.skill;
    targetSpeed = Math.max(230, Math.min(car.maxSpeed, targetSpeed));
    // Rubber band: keep the pack honest without deciding the race for the player.
    // A car with a big gap to the one ahead gets a tow; a runaway leader is reined
    // in — and a leader with a big cushion gets sloppy, so the pack bunches back
    // up for a fight. Symmetric: it applies to whoever is driving, rivals and the
    // AI-driven player in staged shots alike.
    const ranked = order();
    const myRank = ranked.indexOf(car);
    if (myRank > 0) {
      const ahead = ranked[myRank - 1];
      if (ahead.s - car.s > 400) targetSpeed *= 1.06;
    } else if (ranked.length > 1 && car.s - ranked[1].s > 400) {
      targetSpeed *= 0.94;
    }
    if (ranked[0] === car && ranked.length > 1 && car.s - ranked[1].s > 600) {
      targetSpeed *= 0.97;
    }
    // Nitro: burn it on a straight when the meter is worth spending.
    const boost = car.boost > 65 && track.curvatureAt(car.s + 200) < 0.0012;
    // A touch of human wobble so rivals do not look glued to a rail.
    car.wobble += dt * 1.7;
    const steer = Math.max(-1, Math.min(1, diff * 2.4 + Math.sin(car.wobble) * 0.05));
    let throttle = 0;
    if (car.speed < targetSpeed) throttle = 1;
    else if (car.speed > targetSpeed + 26) throttle = -1;
    return { steer, throttle, boost };
  }

  function stepCar(car, input, dt) {
    const near = track.nearest(car.x, car.y, car.sample);
    car.sample = near.index;
    const prevS = car.s;
    // Unwrap the sample index into a continuous distance along the lap.
    let delta = near.index - ((Math.round(prevS / track.step) % SAMPLES) + SAMPLES) % SAMPLES;
    if (delta > SAMPLES / 2) delta -= SAMPLES;
    if (delta < -SAMPLES / 2) delta += SAMPLES;
    car.s += delta * track.step;
    const offTrack = near.dist > HALF_WIDTH - 4;
    car.offTrack = offTrack;

    // Slipstream: tucked right behind another car, the air lets go — a little
    // more top speed and pull, with wind streaks to show it.
    let drafting = false;
    for (const other of state.cars) {
      if (other === car) continue;
      const dx = other.x - car.x;
      const dy = other.y - car.y;
      const ahead = dx * Math.cos(car.angle) + dy * Math.sin(car.angle);
      const side = Math.abs(-dx * Math.sin(car.angle) + dy * Math.cos(car.angle));
      if (ahead > 12 && ahead < 110 && side < 26) { drafting = true; break; }
    }
    car.drafting = drafting;

    const speed = Math.hypot(car.vx, car.vy);
    car.speed = speed;
    const fwdX = Math.cos(car.angle);
    const fwdY = Math.sin(car.angle);
    const fwdSpeed = car.vx * fwdX + car.vy * fwdY;
    const latSpeed = -car.vx * fwdY + car.vy * fwdX;

    // Steering: full lock at low speed, less as the car goes faster.
    const steerAuthority = 1 - 0.45 * Math.min(1, Math.max(0, fwdSpeed) / car.maxSpeed);
    car.steer = input.steer;
    car.angle += input.steer * CAR.steerRate * steerAuthority * Math.min(1, Math.max(0, fwdSpeed) / 160 + 0.25) * dt;
    if (fwdSpeed < -4) car.angle -= input.steer * CAR.steerRate * 0.4 * dt;

    // Throttle, brake, reverse — and nitro, which burns the meter for speed.
    car.boosting = !!input.boost && car.boost > 0;
    let accel = 0;
    if (input.throttle > 0) accel = car.accel * (offTrack ? 0.55 : 1) * (car.boosting ? BOOST.accelMul : 1) * (drafting ? 1.08 : 1);
    else if (input.throttle < 0) {
      accel = fwdSpeed > 12 ? -CAR.brake : -CAR.reverseAccel;
    }
    if (car.boosting) car.boost = Math.max(0, car.boost - BOOST.drain * dt);
    else car.boost = Math.min(BOOST.max, car.boost + BOOST.recharge * dt);
    // Boost pads: crossing one refills the meter with a flash of sparks.
    const moved = car.s - prevS;
    if (moved > 0) {
      for (const d of pads) {
        const fwd = ((d - prevS) % track.length + track.length) % track.length;
        if (fwd <= moved) {
          car.boost = Math.min(BOOST.max, car.boost + BOOST.padGain);
          for (let k = 0; k < 6; k += 1) {
            state.particles.push({ x: car.x + (k - 2.5) * 8, y: car.y + (k % 2 === 0 ? -12 : 12), vx: 0, vy: 0, life: 0.35, max: 0.35, size: 6, kind: 'spark' });
          }
          break;
        }
      }
    }
    const nx = Math.cos(car.angle);
    const ny = Math.sin(car.angle);
    car.vx += nx * accel * dt;
    car.vy += ny * accel * dt;

    // Split the velocity along the car, bleed the sideways part away (the drift),
    // then put it back together: that is the whole handling model. Grip is the
    // car's own: a grippy car holds the line, a loose one slides.
    const nf = car.vx * nx + car.vy * ny;
    const nl = -car.vx * ny + car.vy * nx;
    const grip = offTrack ? CAR.gripGrass : car.gripTrack;
    const keptLat = nl * Math.max(0, 1 - grip * dt);
    const drag = offTrack ? CAR.dragGrass : CAR.dragTrack;
    let keptFwd = nf * Math.max(0, 1 - drag * dt);
    const cap = offTrack ? CAR.grassMax : (car.boosting ? car.maxSpeed * BOOST.speedMul : car.maxSpeed) * (drafting ? 1.04 : 1);
    if (keptFwd > cap) keptFwd = cap;
    if (keptFwd < -CAR.reverseMax) keptFwd = -CAR.reverseMax;
    car.vx = nx * keptFwd - ny * keptLat;
    car.vy = ny * keptFwd + nx * keptLat;
    car.slip = Math.abs(keptLat);

    const px = car.x;
    const py = car.y;
    car.x += car.vx * dt;
    car.y += car.vy * dt;
    // The world has edges: a car that reaches one is stopped there, never lost
    // in the void past it.
    const M = 24;
    if (car.x < M) { car.x = M; if (car.vx < 0) car.vx = 0; }
    if (car.x > WORLD.width - M) { car.x = WORLD.width - M; if (car.vx > 0) car.vx = 0; }
    if (car.y < M) { car.y = M; if (car.vy < 0) car.vy = 0; }
    if (car.y > WORLD.height - M) { car.y = WORLD.height - M; if (car.vy > 0) car.vy = 0; }

    // Skid marks while sliding hard on tarmac; dust while sliding on grass.
    if (car.slip > 130 && speed > 200) {
      const rear = 12;
      for (const side of [-1, 1]) {
        const wx = car.x - nx * rear + -ny * side * 8;
        const wy = car.y - ny * rear + nx * side * 8;
        state.skids.push({ x1: px - nx * rear + -ny * side * 8, y1: py - ny * rear + nx * side * 8, x2: wx, y2: wy, a: offTrack ? 0.12 : 0.34 });
      }
      if (state.skids.length > 500) state.skids.splice(0, state.skids.length - 500);
    }
    // Drift smoke: sliding hard on tarmac pours white smoke off the rear tyres,
    // so a drift reads without sound.
    if (car.slip > 130 && speed > 200 && !offTrack) {
      state.particles.push({ x: car.x - nx * 14 + (Math.random() - 0.5) * 10, y: car.y - ny * 14 + (Math.random() - 0.5) * 10, vx: -car.vx * 0.05, vy: -car.vy * 0.05, life: 0.9, max: 0.9, size: 8 + Math.random() * 7, kind: 'smoke' });
    }
    // Slipstream streaks: thin wind lines past a car in the tow.
    if (drafting && speed > 300 && Math.random() < 0.5) {
      state.particles.push({ x: car.x + (Math.random() - 0.5) * 30, y: car.y + (Math.random() - 0.5) * 30, vx: -car.vx * 0.3, vy: -car.vy * 0.3, life: 0.22, max: 0.22, size: 3, kind: 'wind' });
    }
    if (offTrack && speed > 120 && Math.random() < 0.35) {
      state.particles.push({ x: car.x - nx * 14, y: car.y - ny * 14, vx: -car.vx * 0.08, vy: -car.vy * 0.08, life: 0.7, max: 0.7, size: 5 + Math.random() * 5, kind: 'dust' });
    }
    // Nitro flame: hot particles streaming off the exhaust while boosting.
    if (car.boosting && speed > 150) {
      state.particles.push({ x: car.x - nx * 20, y: car.y - ny * 20, vx: -car.vx * 0.15, vy: -car.vy * 0.15, life: 0.28, max: 0.28, size: 7 + Math.random() * 4, kind: 'flame' });
    }
  }

  function collide() {
    for (let i = 0; i < state.cars.length; i += 1) {
      for (let j = i + 1; j < state.cars.length; j += 1) {
        const a = state.cars[i];
        const b = state.cars[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        const min = CAR.radius * 2 - 4;
        if (d > 0.01 && d < min) {
          const push = (min - d) / 2;
          const ux = dx / d;
          const uy = dy / d;
          a.x -= ux * push; a.y -= uy * push;
          b.x += ux * push; b.y += uy * push;
          const rel = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy;
          if (rel < 0) {
            const imp = -rel * 0.55;
            a.vx -= ux * imp; a.vy -= uy * imp;
            b.vx += ux * imp; b.vy += uy * imp;
            state.particles.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, vx: 0, vy: 0, life: 0.25, max: 0.25, size: 8, kind: 'spark' });
          }
        }
      }
    }
  }

  function step(dt, playerInput) {
    state.events = 0;
    state.time += dt;
    for (const car of state.cars) {
      const input = car.def.player ? playerInput : driveAI(car, dt);
      stepCar(car, input, dt);
      // Gates, in order, then the start line closes the lap.
      const lapDist = ((car.s % track.length) + track.length) % track.length;
      const gateIdx = track.gates.findIndex((g) => lapDist < g + track.step * 4 && lapDist > g - track.step * 30);
      if (car.gates < 3 && gateIdx === car.gates) {
        car.gates += 1;
        if (car.def.player) state.events |= EVENT_GATE;
      }
      const lap = Math.floor(car.s / track.length) + 1;
      if (lap > car.lap && car.gates >= 3) {
        car.laps.push(state.time - car.lapStart);
        car.lapStart = state.time;
        car.lap = lap;
        car.gates = 0;
        if (car.def.player) {
          state.events |= EVENT_LAP;
          state.lap = Math.min(lap, LAPS);
        }
        if (lap > LAPS && !car.finished) {
          car.finished = true;
          car.finishTime = state.time;
          if (!state.winner) state.winner = car;
          if (car.def.player) {
            state.finished = true;
            state.events |= EVENT_FINISH;
          }
        }
      }
    }
    collide();
    // Particles fade; skid marks fade slowly.
    for (const p of state.particles) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    state.particles = state.particles.filter((p) => p.life > 0);
    for (const s of state.skids) s.a -= dt * 0.05;
    state.skids = state.skids.filter((s) => s.a > 0.02);
    return state.events;
  }

  /** Race order: finished cars by finish time, then the rest by distance covered. */
  function order() {
    return [...state.cars].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.s - a.s;
    });
  }

  function positionOf(car) {
    return order().indexOf(car) + 1;
  }

  return { state, track, trackDef, trackIndex, reset, step, order, positionOf, aiInput: driveAI, STEP };
}
