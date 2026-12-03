// The race itself: four cars, arcade physics, AI rivals, laps and timing, skid marks,
// dust and sparks. Everything advances in fixed STEP slices; nothing here reads the
// clock, so a staged scene plays back exactly the same way every time.
import { CAR, CARS, HALF_WIDTH, LAPS, SAMPLES, STEP, WORLD } from './config.js';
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
  };
}

export function createWorld(seed) {
  const random = createRandom(seed);
  const track = createTrack();
  const cars = CARS.map((def, i) => makeCar(def, track, i, random));
  const state = {
    track,
    cars,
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
    targetSpeed = Math.max(230, Math.min(545, targetSpeed));
    // Rubber band: keep the pack honest without deciding the race for the player.
    const player = state.cars[0];
    if (!car.def.player && player) {
      const gap = player.s - car.s;
      if (gap > 500) targetSpeed *= 1.04;
      else if (gap < -500) targetSpeed *= 0.96;
    }
    // A touch of human wobble so rivals do not look glued to a rail.
    car.wobble += dt * 1.7;
    const steer = Math.max(-1, Math.min(1, diff * 2.4 + Math.sin(car.wobble) * 0.05));
    let throttle = 0;
    if (car.speed < targetSpeed) throttle = 1;
    else if (car.speed > targetSpeed + 26) throttle = -1;
    return { steer, throttle };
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

    const speed = Math.hypot(car.vx, car.vy);
    car.speed = speed;
    const fwdX = Math.cos(car.angle);
    const fwdY = Math.sin(car.angle);
    const fwdSpeed = car.vx * fwdX + car.vy * fwdY;
    const latSpeed = -car.vx * fwdY + car.vy * fwdX;

    // Steering: full lock at low speed, less as the car goes faster.
    const steerAuthority = 1 - 0.45 * Math.min(1, Math.max(0, fwdSpeed) / CAR.maxSpeed);
    car.steer = input.steer;
    car.angle += input.steer * CAR.steerRate * steerAuthority * Math.min(1, Math.max(0, fwdSpeed) / 160 + 0.25) * dt;
    if (fwdSpeed < -4) car.angle -= input.steer * CAR.steerRate * 0.4 * dt;

    // Throttle, brake, reverse.
    let accel = 0;
    if (input.throttle > 0) accel = CAR.accel * (offTrack ? 0.55 : 1);
    else if (input.throttle < 0) {
      accel = fwdSpeed > 12 ? -CAR.brake : -CAR.reverseAccel;
    }
    const nx = Math.cos(car.angle);
    const ny = Math.sin(car.angle);
    car.vx += nx * accel * dt;
    car.vy += ny * accel * dt;

    // Split the velocity along the car, bleed the sideways part away (the drift),
    // then put it back together: that is the whole handling model.
    const nf = car.vx * nx + car.vy * ny;
    const nl = -car.vx * ny + car.vy * nx;
    const grip = offTrack ? CAR.gripGrass : CAR.gripTrack;
    const keptLat = nl * Math.max(0, 1 - grip * dt);
    const drag = offTrack ? CAR.dragGrass : CAR.dragTrack;
    let keptFwd = nf * Math.max(0, 1 - drag * dt);
    const cap = offTrack ? CAR.grassMax : CAR.maxSpeed;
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
    if (offTrack && speed > 120 && Math.random() < 0.35) {
      state.particles.push({ x: car.x - nx * 14, y: car.y - ny * 14, vx: -car.vx * 0.08, vy: -car.vy * 0.08, life: 0.7, max: 0.7, size: 5 + Math.random() * 5, kind: 'dust' });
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

  return { state, track, reset, step, order, positionOf, aiInput: driveAI, STEP };
}
