// input.js — mouse and touch dragging with a spring joint, fling throws,
// right-click to delete, and the keyboard shortcuts for every tool.
import { bodyAt } from './engine.js';

export function createInput(canvas, hooks) {
  // hooks: { onDown(x,y), onDragBody(body,x,y), onUp(), onErase(x,y),
  //          onSpawnTool(toolId,x,y), onKey(key), getTool(), world, isGrabTool() }
  let grabbed = null;      // body held by the spring
  let grabOffset = { x: 0, y: 0 };
  let mouse = { x: 0, y: 0, px: 0, py: 0, vx: 0, vy: 0 };
  let down = false;

  function toWorld(e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) * (canvas.width / r.width),
      y: (e.clientY - r.top) * (canvas.height / r.height),
    };
  }

  // Called every physics step while a body is held: a stiff spring to the
  // pointer, damped, so the part follows the hand with weight.
  function springStep(dt) {
    if (!grabbed) return;
    const b = grabbed;
    if (b.fixed) { grabbed = null; return; }
    const tx = mouse.x - grabOffset.x;
    const ty = mouse.y - grabOffset.y;
    const k = 0.09, damp = 0.86;
    b.vx = (b.vx + (tx - b.x) * k) * damp;
    b.vy = (b.vy + (ty - b.y) * k) * damp;
    b.av *= 0.9;
    b.awake = true;
    b.sleep = 0;
  }

  function fling() {
    if (!grabbed) return;
    grabbed.vx += mouse.vx * 0.9;
    grabbed.vy += mouse.vy * 0.9;
    grabbed = null;
  }

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    hooks.onPointerDown?.();
    const p = toWorld(e);
    mouse.x = p.x; mouse.y = p.y; mouse.px = p.x; mouse.py = p.y;
    down = true;
    canvas.setPointerCapture(e.pointerId);
    if (e.button === 2) { hooks.onErase?.(p.x, p.y); return; }
    const tool = hooks.getTool();
    if (tool === 'grab') {
      const b = bodyAt(hooks.world, p.x, p.y);
      if (b && !b.fixed) {
        grabbed = b;
        grabOffset = { x: p.x - b.x, y: p.y - b.y };
      }
    } else if (tool === 'erase') {
      hooks.onErase?.(p.x, p.y);
    } else {
      hooks.onSpawnTool?.(tool, p.x, p.y);
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    const p = toWorld(e);
    mouse.vx = p.x - mouse.px;
    mouse.vy = p.y - mouse.py;
    mouse.px = p.x; mouse.py = p.y;
    mouse.x = p.x; mouse.y = p.y;
  });

  canvas.addEventListener('pointerup', () => {
    if (!down) return;
    down = false;
    fling();
  });

  canvas.addEventListener('pointercancel', () => {
    down = false;
    grabbed = null;
  });

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (e.key === ' ') e.preventDefault(); // space must not scroll the page
    hooks.onKey?.(e.key.toLowerCase());
  });

  return {
    springStep,
    get held() { return grabbed; },
    release() { grabbed = null; },
  };
}
