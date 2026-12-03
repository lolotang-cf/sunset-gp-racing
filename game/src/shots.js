// The screenshot scenes behind ?shot=start|play|duel|end. Each one plays the real
// rules forward from a fresh world for a fixed time, the player car steered by the
// same AI the rivals use, so the frame is what a real race looks like and the same
// seed always gives the same frame.
import { LAPS, STEP } from './config.js';
import { EVENT_FINISH } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const PLAY_SECONDS = 22;
const DUEL_SECONDS = 14;
const END_LIMIT_SECONDS = 300;

function simulate(world, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const player = world.state.cars[0];
    const events = world.step(STEP, world.aiInput(player, STEP));
    if (events & EVENT_FINISH) break;
    if (player.lap > LAPS) break;
  }
}

/**
 * Set `world` to the named scene and return what to draw: the screen, the camera
 * mode and the best lap to show. Any other name is the start scene.
 */
export function stageShot(name, world, bestLap) {
  world.reset();
  if (name !== 'play' && name !== 'duel' && name !== 'end') {
    return { screen: SCREEN_TITLE, overview: true, bestLap, countdown: null };
  }
  if (name === 'play') {
    simulate(world, PLAY_SECONDS);
    return { screen: SCREEN_PLAY, overview: false, bestLap, countdown: null };
  }
  if (name === 'duel') {
    simulate(world, DUEL_SECONDS);
    return { screen: SCREEN_PLAY, overview: false, bestLap, countdown: null };
  }
  simulate(world, END_LIMIT_SECONDS);
  const player = world.state.cars[0];
  const laps = player.laps.filter((t) => t > 0);
  const raceBest = laps.length > 0 ? Math.min(...laps) * 1000 : bestLap;
  return { screen: SCREEN_OVER, overview: false, bestLap: raceBest, countdown: null };
}
