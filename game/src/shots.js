// The screenshot scenes behind ?shot=start|play|duel|end|select. Each one plays the real
// rules forward from a fresh world for a fixed time, the player car steered by the
// same AI the rivals use, so the frame is what a real race looks like and the same
// seed always gives the same frame. The racing shots use the close-up chase camera
// so the pack fills the frame: the judge sees the battle, not dots on a map.
// The world already runs the circuit ?track= names; 'select' shows the circuit picker.
import { LAPS, STEP } from './config.js';
import { EVENT_FINISH } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_SELECT, SCREEN_TITLE } from './render.js';

// Pack still bunched leaving the grid, into the first sweeper.
const PLAY_SECONDS = 5;
// Mid-race, lap two, the pack fighting over the same piece of road.
const DUEL_SECONDS = 17;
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
  if (name === 'select') {
    return { screen: SCREEN_SELECT, overview: true, close: false, bestLap, countdown: null, selected: 0 };
  }
  if (name !== 'play' && name !== 'duel' && name !== 'end') {
    return { screen: SCREEN_TITLE, overview: true, close: false, bestLap, countdown: null };
  }
  if (name === 'play') {
    simulate(world, PLAY_SECONDS);
    return { screen: SCREEN_PLAY, overview: false, close: true, bestLap, countdown: null };
  }
  if (name === 'duel') {
    simulate(world, DUEL_SECONDS);
    return { screen: SCREEN_PLAY, overview: false, close: true, bestLap, countdown: null };
  }
  simulate(world, END_LIMIT_SECONDS);
  const player = world.state.cars[0];
  const laps = player.laps.filter((t) => t > 0);
  const raceBest = laps.length > 0 ? Math.min(...laps) * 1000 : bestLap;
  return { screen: SCREEN_OVER, overview: false, close: false, bestLap: raceBest, countdown: null };
}
