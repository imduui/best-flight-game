// Keyboard and mouse: arrows steer, W/S work the throttle, Space
// drops the flaps, the mouse steers by position, click starts.
// Every key the game uses is listed here and nowhere else.

export function makeInput() {
  return {
    keys: new Set(),
    mouseX: 0.5, // 0..1 across the screen
    mouseY: 0.5,
    mouseActive: false,
    clicked: false,
    pressed: new Set(), // keys pressed since last read
  };
}

export function bindInput(input, canvas) {
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
      e.preventDefault();
    }
    if (!e.repeat) input.pressed.add(e.key.toLowerCase());
    input.keys.add(e.key.toLowerCase());
  });
  window.addEventListener('keyup', (e) => {
    input.keys.delete(e.key.toLowerCase());
  });
  window.addEventListener('blur', () => input.keys.clear());
  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = (e.clientX - rect.left) / rect.width;
    input.mouseY = (e.clientY - rect.top) / rect.height;
    input.mouseActive = true;
  });
  canvas.addEventListener('mousedown', () => {
    input.clicked = true;
    input.mouseActive = true;
  });
  canvas.addEventListener('mouseleave', () => {
    input.mouseActive = false;
  });
}

// Read the stick this frame. Returns pitch/roll in -1..1, throttle
// delta, and one-shot flags. Keyboard wins; the mouse steers gently
// when it has moved recently and no arrow key is held.
export function readStick(input) {
  const k = input.keys;
  let pitch = 0;
  let roll = 0;
  if (k.has('arrowup')) pitch += 1;
  if (k.has('arrowdown')) pitch -= 1;
  if (k.has('arrowleft')) roll -= 1;
  if (k.has('arrowright')) roll += 1;
  if (pitch === 0 && roll === 0 && input.mouseActive) {
    roll = (input.mouseX - 0.5) * 1.6;
    pitch = -(input.mouseY - 0.5) * 1.6;
  }
  let throttle = 0;
  if (k.has('w')) throttle += 1;
  if (k.has('s')) throttle -= 1;
  const flaps = k.has(' ');
  const out = {
    pitch: Math.max(-1, Math.min(1, pitch)),
    roll: Math.max(-1, Math.min(1, roll)),
    throttle,
    flaps,
    pause: takePressed(input, 'p'),
    mute: takePressed(input, 'm'),
    restart: takePressed(input, 'r'),
    start: takePressed(input, 'enter') || input.clicked,
  };
  input.clicked = false;
  input.pressed.clear();
  return out;
}

function takePressed(input, key) {
  return input.pressed.has(key);
}
