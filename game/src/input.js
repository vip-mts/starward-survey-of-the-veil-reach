// input.js — keyboard and mouse. W/Up thrusts, A/D or Left/Right turn,
// S brakes, Space holds a scan steady, E scans, M mutes. Clicking a planet
// or site on the map sets the autopilot; clicking the SCAN button starts a
// scan; clicking anywhere else clears the autopilot.

export function makeInput() {
  return {
    thrust: false,
    brake: false,
    turn: 0, // -1 left, +1 right
    keys: new Set(),
    mouse: { x: 0, y: 0, down: false, clicked: false, clickedX: 0, clickedY: 0 },
    pressed: new Set(), // keys pressed since last frame (edge-triggered)
  };
}

export function bindInput(input, canvas, onFirstGesture) {
  let gestured = false;
  const gesture = () => {
    if (!gestured) { gestured = true; onFirstGesture(); }
  };

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') e.preventDefault();
    if (e.repeat) return;
    input.keys.add(e.code);
    input.pressed.add(e.code);
    gesture();
    refreshHeld(input);
  });
  window.addEventListener('keyup', (e) => {
    input.keys.delete(e.code);
    refreshHeld(input);
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
    refreshHeld(input);
  });

  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouse.x = e.clientX - r.left;
    input.mouse.y = e.clientY - r.top;
  });
  canvas.addEventListener('mousedown', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouse.down = true;
    input.mouse.clicked = true;
    input.mouse.clickedX = e.clientX - r.left;
    input.mouse.clickedY = e.clientY - r.top;
    gesture();
  });
  window.addEventListener('mouseup', () => { input.mouse.down = false; });
}

function refreshHeld(input) {
  input.thrust = input.keys.has('KeyW') || input.keys.has('ArrowUp');
  input.brake = input.keys.has('KeyS') || input.keys.has('ArrowDown');
  const left = input.keys.has('KeyA') || input.keys.has('ArrowLeft');
  const right = input.keys.has('KeyD') || input.keys.has('ArrowRight');
  input.turn = (right ? 1 : 0) - (left ? 1 : 0);
}

export function consumePress(input, code) {
  if (input.pressed.has(code)) {
    input.pressed.delete(code);
    return true;
  }
  return false;
}

export function endFrameInput(input) {
  input.pressed.clear();
  input.mouse.clicked = false;
}
