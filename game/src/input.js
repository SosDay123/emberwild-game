// Keyboard and mouse input: a live set of held keys, edge-triggered presses,
// and a click-to-move target in world coordinates. The game reads this, never
// the DOM events directly, so the screenshot autopilot can drive the same
// interface by writing into it.

export function createInput() {
  return {
    held: new Set(),
    pressed: new Set(),
    /** World position the player walks toward after a mouse click, or null. */
    clickTarget: null,
    mouseX: 0,
    mouseY: 0,
  };
}

/** Keys the game treats as movement, in both WASD and arrow form. */
export const MOVE_KEYS = {
  w: [0, -1], a: [-1, 0], s: [0, 1], d: [1, 0],
  ArrowUp: [0, -1], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowRight: [1, 0],
};

/**
 * Attach DOM listeners to `canvas` and fill `input`. `toWorld` converts a
 * client point to world coordinates (the canvas is scaled to fit the window).
 */
export function bindInput(input, canvas, toWorld) {
  const key = (event) => event.key.length === 1 ? event.key.toLowerCase() : event.key;
  window.addEventListener('keydown', (event) => {
    const k = key(event);
    if (k === ' ' || k.startsWith('Arrow')) event.preventDefault();
    if (!input.held.has(k)) input.pressed.add(k);
    input.held.add(k);
  });
  window.addEventListener('keyup', (event) => {
    input.held.delete(key(event));
  });
  window.addEventListener('blur', () => {
    input.held.clear();
    input.clickTarget = null;
  });
  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = event.clientX - rect.left;
    input.mouseY = event.clientY - rect.top;
    input.clickTarget = toWorld(input.mouseX, input.mouseY);
  });
}

/** The movement vector from the held keys, normalised, or [0, 0]. */
export function moveVector(input) {
  let x = 0;
  let y = 0;
  for (const k of input.held) {
    const dir = MOVE_KEYS[k];
    if (dir) {
      x += dir[0];
      y += dir[1];
    }
  }
  if (x === 0 && y === 0) return [0, 0];
  const length = Math.sqrt(x * x + y * y);
  return [x / length, y / length];
}

/** True once for the frame the key went down, then consumed. */
export function wasPressed(input, k) {
  return input.pressed.has(k);
}

/** Clear the edge-triggered presses at the end of a frame. */
export function endFrame(input) {
  input.pressed.clear();
}
