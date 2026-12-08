// Keyboard + mouse input. Keys are tracked by code; the mouse position is
// kept in canvas pixels (1280x720 space) and the aim point on the court.
// Clicking a teammate selects them as the pass receiver.
export function createInput(canvas) {
  const input = {
    keys: new Set(),
    mouse: { x: 640, y: 360, down: false, clicked: false, clickX: 0, clickY: 0 },
    pressed: new Set(), // keys pressed since the last consume
  };
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) input.pressed.add(e.code);
    input.keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => input.keys.delete(e.code));
  window.addEventListener('blur', () => { input.keys.clear(); });
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouse.x = (e.clientX - r.left) * (1280 / r.width);
    input.mouse.y = (e.clientY - r.top) * (720 / r.height);
  });
  canvas.addEventListener('mousedown', (e) => {
    input.mouse.down = true;
    input.mouse.clicked = true;
    const r = canvas.getBoundingClientRect();
    input.mouse.clickX = (e.clientX - r.left) * (1280 / r.width);
    input.mouse.clickY = (e.clientY - r.top) * (720 / r.height);
  });
  window.addEventListener('mouseup', () => { input.mouse.down = false; });
  return input;
}

export function down(input, ...codes) { return codes.some((c) => input.keys.has(c)); }
export function wasPressed(input, code) {
  if (input.pressed.has(code)) { input.pressed.delete(code); return true; }
  return false;
}
export function endFrame(input) { input.pressed.clear(); input.mouse.clicked = false; }
