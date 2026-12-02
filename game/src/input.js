// Keyboard and mouse input. Held keys drive the car; one-shot presses
// (confirm, car and track picks) are queued as bit flags and taken
// once by the loop, so a press between frames is never lost. The
// mouse steers by holding it left or right of the car, and clicks
// confirm on the title screen.

export const ACTION_CONFIRM = 1;
export const ACTION_CAR_NEXT = 2;
export const ACTION_TRACK_NEXT = 4;
export const ACTION_RESTART = 8;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);

export function createInput(target) {
  const held = { up: false, down: false, left: false, right: false, handbrake: false };
  let actions = 0;
  let pointerX = -1;
  let pointerDown = false;

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) held.up = true;
    else if (DOWN.has(event.code)) held.down = true;
    else if (LEFT.has(event.code)) held.left = true;
    else if (RIGHT.has(event.code)) held.right = true;
    else if (event.code === 'Space') held.handbrake = true;
    else if (!event.repeat && (event.code === 'Enter' || event.code === 'NumpadEnter')) actions |= ACTION_CONFIRM;
    else if (!event.repeat && event.code === 'KeyC') actions |= ACTION_CAR_NEXT;
    else if (!event.repeat && event.code === 'KeyT') actions |= ACTION_TRACK_NEXT;
    else if (!event.repeat && event.code === 'KeyR') actions |= ACTION_RESTART;
    else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code)) held.up = false;
    else if (DOWN.has(event.code)) held.down = false;
    else if (LEFT.has(event.code)) held.left = false;
    else if (RIGHT.has(event.code)) held.right = false;
    else if (event.code === 'Space') held.handbrake = false;
  });
  window.addEventListener('blur', () => {
    held.up = held.down = held.left = held.right = held.handbrake = false;
    pointerDown = false;
  });
  target.addEventListener('pointerdown', (event) => {
    pointerDown = true;
    pointerX = event.clientX;
    actions |= ACTION_CONFIRM;
  });
  target.addEventListener('pointermove', (event) => { pointerX = event.clientX; });
  target.addEventListener('pointerup', () => { pointerDown = false; });

  return {
    /** The driving input for this step, in cars.js shape. */
    drive(carScreenX) {
      let steer = (held.right ? 1 : 0) - (held.left ? 1 : 0);
      if (pointerDown && pointerX >= 0) {
        const dx = pointerX - carScreenX;
        if (Math.abs(dx) > 24) steer = dx > 0 ? 1 : -1;
      }
      return {
        throttle: held.up || pointerDown,
        brake: held.down,
        steer,
        handbrake: held.handbrake,
      };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
