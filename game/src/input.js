// Keyboard and mouse, read fresh every frame. The game is played with both:
// WASD or arrows thrust the ship, the mouse aims the autopilot, E scans,
// Space mines, P pauses, M mutes, R restarts, Enter launches.

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    mouse: { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 },
    pressed: new Set(),   // keys pressed since the last frame was read
  };
  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) event.preventDefault();
    if (!event.repeat) input.pressed.add(event.key.toLowerCase());
    input.keys.add(event.key.toLowerCase());
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.key.toLowerCase());
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
  });
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = event.clientX - rect.left;
    input.mouse.y = event.clientY - rect.top;
  });
  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.clickX = event.clientX - rect.left;
    input.mouse.clickY = event.clientY - rect.top;
    input.mouse.clicked = true;
  });
  return input;
}

/** True while the key is held down. */
export function keyDown(input, key) {
  return input.keys.has(key);
}

/** True once, on the frame the key was pressed. Consumes the press. */
export function keyPressed(input, key) {
  if (input.pressed.has(key)) {
    input.pressed.delete(key);
    return true;
  }
  return false;
}

/** True once, on the frame the mouse was clicked. Consumes the click. */
export function mouseClicked(input) {
  if (input.mouse.clicked) {
    input.mouse.clicked = false;
    return true;
  }
  return false;
}

/** Forget this frame's one-shot presses (called at the end of each frame). */
export function endFrame(input) {
  input.pressed.clear();
}
