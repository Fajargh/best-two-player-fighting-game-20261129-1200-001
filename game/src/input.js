// Keyboard and mouse input. Two players share one keyboard:
//   Player 1 (Kestrel): A / D to move, W jump, S block, F jab, G kick, H special.
//   Player 2 (Bram):    Left / Right to move, Up jump, Down block, K jab, L kick, ; special.
// The mouse clicks the title screen's buttons (Start, CPU toggle, How to play) and the
// rematch button. Held keys are read every frame; presses (jab/kick/jump/special) are
// consumed once per step by main.js through takePresses().

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;

/** The per-player key map, kept apart so the two fighters never share a key. */
const KEYS_A = {
  left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS',
  jab: 'KeyF', kick: 'KeyG', special: 'KeyH',
};
const KEYS_B = {
  left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown',
  jab: 'KeyK', kick: 'KeyL', special: 'Semicolon',
};

/** Build the input reader on `canvas` (keyboard) and `element` (mouse clicks). */
export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  const clicks = [];

  function isGameKey(code) {
    return Object.values(KEYS_A).includes(code) || Object.values(KEYS_B).includes(code)
      || code === 'Enter' || code === 'Space' || code === 'Escape' || code === 'KeyP' || code === 'KeyR';
  }

  function onKeyDown(event) {
    if (isGameKey(event.code)) event.preventDefault();
    if (event.repeat) return;
    held.add(event.code);
    pressed.add(event.code);
  }

  function onKeyUp(event) {
    held.delete(event.code);
  }

  function onClick(event) {
    const rect = canvas.getBoundingClientRect();
    clicks.push({
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    });
  }

  function onBlur() {
    held.clear();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('click', onClick);

  function readPlayer(keys) {
    const move = (held.has(keys.right) ? 1 : 0) - (held.has(keys.left) ? 1 : 0);
    return {
      move,
      jump: pressed.has(keys.jump),
      block: held.has(keys.block),
      jab: pressed.has(keys.jab),
      kick: pressed.has(keys.kick),
      special: pressed.has(keys.special),
    };
  }

  return {
    /** The two players' inputs for this step; presses are consumed, held keys are not. */
    takeInputs() {
      const a = readPlayer(KEYS_A);
      const b = readPlayer(KEYS_B);
      pressed.clear();
      return { a, b };
    },
    /** One-shot actions: confirm (Enter/Space/click Start), pause (Esc/P), restart (R). */
    takeActions() {
      let actions = 0;
      if (pressed.has('Enter') || pressed.has('Space')) actions |= ACTION_CONFIRM;
      if (pressed.has('Escape') || pressed.has('KeyP')) actions |= ACTION_PAUSE;
      if (pressed.has('KeyR')) actions |= ACTION_RESTART;
      pressed.clear();
      return actions;
    },
    /** Mouse clicks since the last call, in canvas coordinates. */
    takeClicks() {
      const out = clicks.splice(0, clicks.length);
      return out;
    },
    /** True while the named code is held (used by the title screen's key hints). */
    isHeld(code) {
      return held.has(code);
    },
  };
}
