// input.js — keyboard and mouse for Starlight Charter. Keys drive thrust and steering;
// the mouse sets a course (autopilot) and picks a body to inspect. Every action key is
// edge-triggered once per press so scan, land and rescue never double-fire.

export function createInput() {
  return {
    up: false,
    down: false,
    left: false,
    right: false,
    scanPressed: false,
    landPressed: false,
    rescuePressed: false,
    pausePressed: false,
    confirmPressed: false,
    mutePressed: false,
    mouseX: 0,
    mouseY: 0,
    mouseClicked: false,
    clickWorldX: 0,
    clickWorldY: 0,
  };
}

const KEY_MAP = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
};

export function bindInput(input, canvas, toWorld) {
  const held = new Set();

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const mapped = KEY_MAP[event.code];
    if (mapped) {
      input[mapped] = true;
      held.add(event.code);
      event.preventDefault();
    }
    if (event.code === 'KeyE') input.scanPressed = true;
    if (event.code === 'KeyF') input.landPressed = true;
    if (event.code === 'KeyR') input.rescuePressed = true;
    if (event.code === 'KeyP' || event.code === 'Escape') input.pausePressed = true;
    if (event.code === 'Enter' || event.code === 'Space') input.confirmPressed = true;
    if (event.code === 'KeyM') input.mutePressed = true;
  });

  window.addEventListener('keyup', (event) => {
    const mapped = KEY_MAP[event.code];
    if (mapped) {
      held.delete(event.code);
      const stillHeld = [...held].some((code) => KEY_MAP[code] === mapped);
      if (!stillHeld) input[mapped] = false;
    }
  });

  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = event.clientX - rect.left;
    input.mouseY = event.clientY - rect.top;
  });

  canvas.addEventListener('click', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const world = toWorld(x, y, rect.width, rect.height);
    input.mouseClicked = true;
    input.clickWorldX = world.x;
    input.clickWorldY = world.y;
  });

  window.addEventListener('blur', () => {
    input.up = false;
    input.down = false;
    input.left = false;
    input.right = false;
  });
}

export function consumeEdges(input) {
  const edges = {
    scan: input.scanPressed,
    land: input.landPressed,
    rescue: input.rescuePressed,
    pause: input.pausePressed,
    confirm: input.confirmPressed,
    mute: input.mutePressed,
    click: input.mouseClicked,
  };
  input.scanPressed = false;
  input.landPressed = false;
  input.rescuePressed = false;
  input.pausePressed = false;
  input.confirmPressed = false;
  input.mutePressed = false;
  input.mouseClicked = false;
  return edges;
}
