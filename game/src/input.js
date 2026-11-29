// TUMBLEWORKS input: mouse drag and fling with a spring joint, wheel to
// resize the spawn, keyboard shortcuts for every tool.

export function createInput(canvas, hooks) {
  const mouse = { x: 0, y: 0, held: false, body: null, downX: 0, downY: 0 };
  let lastMove = { x: 0, y: 0, t: 0 };
  let velX = 0;
  let velY = 0;

  function toLocal(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (canvas.width / rect.width),
      y: (e.clientY - rect.top) * (canvas.height / rect.height),
    };
  }

  canvas.addEventListener('pointerdown', (e) => {
    const p = toLocal(e);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.downX = p.x;
    mouse.downY = p.y;
    mouse.held = true;
    lastMove = { x: p.x, y: p.y, t: performance.now() };
    canvas.setPointerCapture(e.pointerId);
    hooks.onDown(p.x, p.y, mouse);
  });

  canvas.addEventListener('pointermove', (e) => {
    const p = toLocal(e);
    const now = performance.now();
    const dt = Math.max(1, now - lastMove.t) / 1000;
    velX = (p.x - lastMove.x) / dt;
    velY = (p.y - lastMove.y) / dt;
    lastMove = { x: p.x, y: p.y, t: now };
    mouse.x = p.x;
    mouse.y = p.y;
    hooks.onMove(p.x, p.y, mouse);
  });

  function release(e) {
    if (!mouse.held) return;
    mouse.held = false;
    const p = e ? toLocal(e) : { x: mouse.x, y: mouse.y };
    hooks.onUp(p.x, p.y, mouse, { vx: velX, vy: velY });
    mouse.body = null;
    velX = 0;
    velY = 0;
  }
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', () => release(null));

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    hooks.onWheel(e.deltaY < 0 ? 1 : -1);
  }, { passive: false });

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    hooks.onKey(e.key.toLowerCase());
  });

  return mouse;
}
