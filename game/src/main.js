// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between five screens: title, countdown,
// play, paused and results.
//
// ?seed=N fixes the world. ?shot=start|play|duel|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.
import { BEST_KEY, LAPS, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_FINISH, EVENT_GATE, EVENT_LAP } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_COUNT, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;
/** Seconds of countdown lights before the cars may move. */
const COUNTDOWN = 3.2;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(seed);
const renderer = createRenderer(canvas, world, seed);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best lap then lasts this visit only.
  }
}

function runShot(name) {
  const best = readBest();
  const staged = stageShot(name, world, best);
  let painted = 0;
  function paint() {
    renderer.draw({
      overview: staged.overview,
      close: staged.close,
      bestLap: staged.bestLap,
      flash: null,
      flashUntil: 0,
      hintUntil: 0,
      countdown: staged.countdown,
      now: 0,
    }, staged.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let countTimer = 0;
  let countShown = '';
  let flash = null;
  let flashUntil = 0;
  let hintUntil = 0;
  let nowSec = 0;

  function announce(message) {
    status.textContent = message;
  }

  function startRace() {
    world.reset();
    audio.unlock();
    accumulator = 0;
    countTimer = COUNTDOWN;
    countShown = '';
    flash = null;
    hintUntil = world.state.time + 7;
    screen = SCREEN_COUNT;
    announce('Sunset GP. Three, two, one, go.');
  }

  function finishRace() {
    screen = SCREEN_OVER;
    const player = world.state.cars[0];
    const laps = player.laps.filter((t) => t > 0);
    if (laps.length > 0) {
      const bestLap = Math.min(...laps) * 1000;
      if (!best || bestLap < best) {
        best = bestLap;
        saveBest(best);
      }
    }
    audio.idle();
    audio.finish();
    announce(`Race over. You finished P${world.positionOf(player)}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_RESTART && (screen === SCREEN_PLAY || screen === SCREEN_PAUSED || screen === SCREEN_OVER || screen === SCREEN_COUNT)) {
      startRace();
      return;
    }
    if (actions & ACTION_CONFIRM && screen === SCREEN_TITLE) startRace();
    else if (actions & ACTION_CONFIRM && screen === SCREEN_OVER) startRace();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      audio.idle();
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Racing.');
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      // Idle world behind the title: the rivals cruise the circuit on their own.
      const player = world.state.cars[0];
      world.step(STEP, { steer: 0, throttle: 0 });
      return;
    }
    if (screen === SCREEN_COUNT) {
      countTimer -= STEP;
      const shown = countTimer > 2.2 ? '3' : countTimer > 1.2 ? '2' : countTimer > 0.2 ? '1' : 'GO';
      if (shown !== countShown) {
        countShown = shown;
        audio.count(shown === 'GO');
      }
      if (countTimer <= 0) {
        screen = SCREEN_PLAY;
        announce('Go.');
      }
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const events = world.step(STEP, input.drive());
    const player = world.state.cars[0];
    if (events & EVENT_GATE) audio.checkpoint();
    if (events & EVENT_LAP) {
      audio.lap();
      const lap = world.state.lap;
      flash = lap >= LAPS ? 'FINAL LAP' : `LAP ${lap}`;
      flashUntil = world.state.time + 1.6;
      announce(flash);
    }
    if (events & EVENT_FINISH) finishRace();
    audio.update(
      Math.min(1, player.speed / 520),
      input.drive().throttle,
      Math.min(1, player.slip / 260),
    );
  }

  function frame(now) {
    requestAnimationFrame(frame);
    nowSec = now / 1000;
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_COUNT || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_COUNT || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    const player = world.state.cars[0];
    renderer.draw({
      overview: screen === SCREEN_TITLE,
      bestLap: best,
      flash,
      flashUntil,
      hintUntil,
      countdown: screen === SCREEN_COUNT ? countShown : null,
      now: nowSec,
    }, screen);
    void player;
  }

  // Leaving the tab pauses a running race rather than letting rivals pull away.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      audio.idle();
      announce('Paused.');
    }
  });

  announce('Sunset GP. Press Space or click to start.');
  // Handle for automated play-testing (screenshots, input smoke tests).
  window.__sunsetGP = { world, get screen() { return screen; } };
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
