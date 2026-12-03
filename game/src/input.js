// Keyboard and mouse: arrows or WASD to drive, Shift or B for nitro, Space/Enter/click
// to confirm, P or Escape to pause, R to restart, M to mute. The same shape serves
// the live game and the staged screenshot scenes.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_MUTE = 8;
export const ACTION_TRACK1 = 16;
export const ACTION_TRACK2 = 32;

const KEYS = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ShiftLeft: 'boost', ShiftRight: 'boost', KeyB: 'boost',
  Space: 'confirm', Enter: 'confirm',
  KeyP: 'pause', Escape: 'pause',
  KeyR: 'restart',
  KeyM: 'mute',
  Digit1: 'track1', Numpad1: 'track1',
  Digit2: 'track2', Numpad2: 'track2',
};

export function createInput(canvas) {
  const held = { up: false, down: false, left: false, right: false, boost: false };
  let actions = 0;
  let pointerDown = false;

  function onKey(event) {
    const name = KEYS[event.code];
    if (!name) return;
    if (name === 'confirm' || name === 'pause' || name === 'restart' || name === 'mute' || name === 'track1' || name === 'track2') {
      if (event.type === 'keydown' && !event.repeat) {
        if (name === 'confirm') actions |= ACTION_CONFIRM;
        if (name === 'pause') actions |= ACTION_PAUSE;
        if (name === 'restart') actions |= ACTION_RESTART;
        if (name === 'mute') actions |= ACTION_MUTE;
        if (name === 'track1') actions |= ACTION_TRACK1;
        if (name === 'track2') actions |= ACTION_TRACK2;
      }
    } else {
      held[name] = event.type === 'keydown';
    }
    if (name === 'up' || name === 'down' || name === 'left' || name === 'right' || name === 'confirm') {
      event.preventDefault();
    }
  }

  function onPointerDown(event) {
    pointerDown = true;
    actions |= ACTION_CONFIRM;
    event.preventDefault();
  }

  window.addEventListener('keydown', onKey);
  window.addEventListener('keyup', onKey);
  canvas.addEventListener('pointerdown', onPointerDown);

  return {
    /** { steer: -1..1, throttle: -1 | 0 | 1, boost: boolean } for this frame. */
    drive() {
      const steer = (held.right ? 1 : 0) - (held.left ? 1 : 0);
      const throttle = (held.up ? 1 : 0) - (held.down ? 1 : 0);
      return { steer, throttle, boost: held.boost };
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    get pointerDown() {
      const was = pointerDown;
      pointerDown = false;
      return was;
    },
  };
}
