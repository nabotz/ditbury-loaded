// Keyboard and mouse, read once per simulation step. Screenshot mode and tests drive the same
// controls through `input.script`, so a scripted chase uses the exact code path a player does.

const BINDINGS = {
  forward: ['KeyW', 'ArrowUp'],
  back: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  sprint: ['ShiftLeft', 'ShiftRight'],
  walk: ['AltLeft', 'ControlLeft'],
  jump: ['Space'],
  handbrake: ['Space'],
  enterExit: ['KeyF', 'Enter'],
  interact: ['KeyE'],
  horn: ['KeyH'],
  lookBack: ['KeyC'],
  pause: ['Escape', 'KeyP'],
  map: ['KeyM'],
  phone: ['KeyT'],
  fire: ['Mouse0'],
  aim: ['Mouse2'],
  reload: ['KeyR'],
  nextWeapon: ['KeyQ'],
  slot1: ['Digit1'],
  slot2: ['Digit2'],
  slot3: ['Digit3'],
  slot4: ['Digit4'],
};

export function createInput(target) {
  const down = new Set();
  const pressed = new Set();
  const input = {
    mouseDX: 0,
    mouseDY: 0,
    wheel: 0,
    mouseDown: false,
    locked: false,
    script: null, // { forward, back, left, right, sprint, handbrake, ... } overrides keys when set
    held(action) {
      if (input.script && action in input.script) return !!input.script[action];
      return BINDINGS[action].some((code) => down.has(code));
    },
    tapped(action) {
      if (input.script && input.script['tap:' + action]) {
        delete input.script['tap:' + action]; // a scripted tap fires once
        return true;
      }
      return BINDINGS[action].some((code) => pressed.has(code));
    },
    axisX() { return (input.held('right') ? 1 : 0) - (input.held('left') ? 1 : 0); },
    axisY() { return (input.held('forward') ? 1 : 0) - (input.held('back') ? 1 : 0); },
    endStep() { pressed.clear(); input.wheel = 0; },
    takeMouse() {
      const d = [input.mouseDX, input.mouseDY];
      input.mouseDX = 0;
      input.mouseDY = 0;
      return d;
    },
  };

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    down.add(e.code);
    pressed.add(e.code);
    if (e.code === 'Space' || e.code.startsWith('Arrow') || e.code === 'AltLeft') e.preventDefault();
  });
  window.addEventListener('keyup', (e) => down.delete(e.code));
  window.addEventListener('blur', () => down.clear());
  // mouse buttons are keys too ('Mouse0' left, 'Mouse2' right), so fire and aim bind like keys
  target.addEventListener('mousedown', (e) => {
    input.mouseDown = true;
    down.add(`Mouse${e.button}`);
    pressed.add(`Mouse${e.button}`);
    if (!input.locked && target.requestPointerLock) target.requestPointerLock()?.catch?.(() => {});
  });
  window.addEventListener('mouseup', (e) => {
    input.mouseDown = false;
    down.delete(`Mouse${e.button}`);
  });
  target.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('pointerlockchange', () => {
    input.locked = document.pointerLockElement === target;
  });
  window.addEventListener('mousemove', (e) => {
    if (!input.locked) return;
    input.mouseDX += e.movementX;
    input.mouseDY += e.movementY;
  });
  window.addEventListener('wheel', (e) => { input.wheel += Math.sign(e.deltaY); }, { passive: true });
  return input;
}
