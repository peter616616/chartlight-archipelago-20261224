// Keyboard and mouse, gathered in one place. main.js asks this module
// "which way is the player steering?" and never touches raw events.

export function createInput(canvas, hooks) {
  const keys = new Set();
  const pressed = new Set();
  const input = {
    keys,
    mouse: { x: 0, y: 0, down: false },
    // One-shot key presses, consumed by the game loop each frame.
    take(code) {
      if (!pressed.has(code)) return false;
      pressed.delete(code);
      return true;
    },
    axis() {
      let x = 0, y = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
      const len = Math.hypot(x, y);
      return len > 0 ? { x: x / len, y: y / len } : { x: 0, y: 0 };
    },
    get running() { return keys.has('ShiftLeft') || keys.has('ShiftRight'); },
    get dashing() { return keys.has('Space'); },
  };

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (!event.repeat) pressed.add(event.code);
    keys.add(event.code);
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => { keys.clear(); pressed.clear(); });

  canvas.addEventListener('pointermove', (event) => {
    input.mouse.x = event.clientX;
    input.mouse.y = event.clientY;
  });
  canvas.addEventListener('pointerdown', (event) => {
    input.mouse.x = event.clientX;
    input.mouse.y = event.clientY;
    input.mouse.down = true;
    hooks.onClick(event.clientX, event.clientY);
  });
  window.addEventListener('pointerup', () => { input.mouse.down = false; });
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    hooks.onZoom(event.deltaY < 0 ? 1.1 : 0.9);
  }, { passive: false });

  return input;
}
