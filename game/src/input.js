// Embervale input: keyboard + mouse, in one plain state object the game
// reads each step. The autopilot in shots.js writes the same fields, so a
// staged screenshot plays through the exact code a human plays through.
export function createInput() {
  return {
    up: false,
    down: false,
    left: false,
    right: false,
    action: false, // E held: gather
    swing: false, // Space or click: axe swing (consumed by the game)
    buildToggle: false, // B pressed (consumed)
    eat: false, // 1 pressed (consumed)
    torch: false, // 2 pressed (consumed)
    recipeKey: 0, // 1-4 pressed while the build menu is open (consumed)
    pause: false, // P pressed (consumed)
    mute: false, // M pressed (consumed)
    restart: false, // R pressed (consumed)
    anyKey: false, // any key pressed (consumed; wakes audio / starts game)
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
    mouseClicked: false, // consumed by the game
  };
}

const KEYMAP = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  KeyE: 'action',
};

export function attachInput(input, canvas) {
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    input.anyKey = true;
    const dir = KEYMAP[e.code];
    if (dir) { input[dir] = true; e.preventDefault(); return; }
    if (e.code === 'Space') { input.swing = true; e.preventDefault(); }
    else if (e.code === 'KeyB') input.buildToggle = true;
    else if (e.code === 'Digit1') { input.eat = true; input.recipeKey = 1; }
    else if (e.code === 'Digit2') { input.torch = true; input.recipeKey = 2; }
    else if (e.code === 'Digit3') input.recipeKey = 3;
    else if (e.code === 'Digit4') input.recipeKey = 4;
    else if (e.code === 'KeyP' || e.code === 'Escape') input.pause = true;
    else if (e.code === 'KeyM') input.mute = true;
    else if (e.code === 'KeyR') input.restart = true;
  });
  window.addEventListener('keyup', (e) => {
    const dir = KEYMAP[e.code];
    if (dir) input[dir] = false;
  });
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouseX = (e.clientX - r.left) * (canvas.width / r.width);
    input.mouseY = (e.clientY - r.top) * (canvas.height / r.height);
  });
  canvas.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    input.mouseDown = true;
    input.mouseClicked = true;
    input.swing = true;
    const r = canvas.getBoundingClientRect();
    input.mouseX = (e.clientX - r.left) * (canvas.width / r.width);
    input.mouseY = (e.clientY - r.top) * (canvas.height / r.height);
  });
  window.addEventListener('mouseup', () => { input.mouseDown = false; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}

export function consume(input, field) {
  const v = input[field];
  input[field] = false;
  return v;
}
