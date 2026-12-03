// Sunset GP — tuning numbers, palette and the Amber Circuit definition.
// The playfield is a fixed 2000x1400 world; the renderer scales it to the window.
export const WORLD = { width: 2700, height: 1750 };

/** Fixed simulation step: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Laps in a race. */
export const LAPS = 3;

/** Track ribbon half-width, in world pixels. */
export const HALF_WIDTH = 58;

/**
 * The circuit's control points (closed Catmull-Rom loop). Start/finish sits on the
 * bottom straight, heading east; the loop runs clockwise with a hairpin at the left,
 * a fast sweeper top-right and an S through the top.
 */
export const TRACK_POINTS = [
  [962, 1570],
  [1762, 1538],
  [2322, 1330],
  [2562, 946],
  [2466, 530],
  [2114, 242],
  [1570, 130],
  [1058, 162],
  [578, 258],
  [226, 530],
  [98, 978],
  [258, 1410],
];

/** How many samples the centreline is cut into. */
export const SAMPLES = 1600;

export const CAR = {
  length: 34,
  width: 18,
  radius: 17,
  /** px/s^2 */
  accel: 520,
  brake: 920,
  reverseAccel: 340,
  reverseMax: 180,
  maxSpeed: 520,
  /** rad/s at full lock, low speed */
  steerRate: 3.6,
  /** lateral-velocity bleed, per second, on tarmac / on grass */
  gripTrack: 7.5,
  gripGrass: 3.0,
  /** forward drag, per second, on tarmac / on grass */
  dragTrack: 0.12,
  dragGrass: 1.15,
  /** top speed the grass allows */
  grassMax: 240,
};

export const CARS = [
  // Each driver handles differently: top speed, acceleration and grip trade off,
  // so the cars play differently, not just in another colour.
  { name: 'YOU', color: '#ffd23f', dark: '#c79a12', number: 7, skill: 1.0, player: true, shape: 'dart', maxSpeed: 540, accel: 540, grip: 7.5 },
  { name: 'AZURE', color: '#3f8cff', dark: '#1d5fc4', number: 12, skill: 0.985, player: false, shape: 'wing', maxSpeed: 530, accel: 480, grip: 7.0 },
  { name: 'VERDE', color: '#37c978', dark: '#1d8a4c', number: 23, skill: 0.995, player: false, shape: 'box', maxSpeed: 505, accel: 540, grip: 9.0 },
  { name: 'VIOLET', color: '#9b6bff', dark: '#6a3fd1', number: 44, skill: 0.975, player: false, shape: 'dart', maxSpeed: 515, accel: 580, grip: 7.5 },
  { name: 'ROSE', color: '#ff5d8f', dark: '#c22a5e', number: 27, skill: 0.99, player: false, shape: 'wing', maxSpeed: 545, accel: 500, grip: 6.5 },
  { name: 'EMBER', color: '#ff7a1a', dark: '#c2510a', number: 88, skill: 0.97, player: false, shape: 'box', maxSpeed: 500, accel: 600, grip: 7.0 },
];

/** Nitro boost: pads on the track refill the meter; hold Shift / B to burn it. */
export const BOOST = {
  /** meter 0..100 */
  max: 100,
  /** meter gained per pad crossed */
  padGain: 45,
  /** meter drained per second while boosting */
  drain: 55,
  /** meter regained per second when not boosting */
  recharge: 6,
  /** top-speed multiplier while boosting */
  speedMul: 1.32,
  /** acceleration multiplier while boosting */
  accelMul: 1.6,
};

/** Boost pads, as fractions of the lap distance (straights, after corners). */
export const BOOST_PADS = [0.16, 0.44, 0.66, 0.88];

export const PALETTE = {
  grassA: '#5aa844',
  grassB: '#529c3e',
  grassDark: '#478a36',
  asphalt: '#3c414d',
  asphaltEdge: '#2e323d',
  line: '#e8e6da',
  kerbRed: '#e5484d',
  kerbWhite: '#f4f2ea',
  tree: '#2f7d32',
  treeLight: '#43a047',
  tire: '#22242a',
  sand: '#d9c48a',
  water: '#3d7ea6',
  waterLight: '#5aa3cc',
  boost: '#22d3ee',
  boostHot: '#f0abfc',
  panel: 'rgba(12, 16, 24, 0.72)',
  panelEdge: 'rgba(255, 255, 255, 0.16)',
  text: '#f5f2e8',
  muted: '#b9c0c9',
  accent: '#ffd23f',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

/** Where the best lap is kept between visits (this browser only). */
export const BEST_KEY = 'sunset-gp.best-lap-ms';
