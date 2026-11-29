// TUMBLEWORKS physics: a small, deterministic 2D rigid-body engine.
// Bodies are circles or rotated rectangles. Gravity, impulse collisions
// with restitution and friction, positional correction, rope constraints
// (the wrecking ball) and a mouse spring joint (grab and fling).

export const TAU = Math.PI * 2;

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let nextBodyId = 1;

export function makeBody(kind, x, y, opts = {}) {
  const body = {
    id: nextBodyId++,
    kind,
    shape: opts.shape || 'circle',
    x, y,
    vx: opts.vx || 0,
    vy: opts.vy || 0,
    angle: opts.angle || 0,
    av: opts.av || 0,
    w: opts.w || 0,
    h: opts.h || 0,
    r: opts.r || 0,
    density: opts.density || 1,
    rest: opts.rest ?? 0.25,
    fric: opts.fric ?? 0.45,
    isStatic: !!opts.isStatic,
    color: opts.color || '#e2725b',
    accent: opts.accent || null,
    dead: false,
    trail: [],
  };
  if (body.shape === 'circle') {
    body.mass = Math.PI * body.r * body.r * body.density;
  } else {
    body.mass = body.w * body.h * body.density;
  }
  body.invMass = body.isStatic ? 0 : 1 / body.mass;
  body.inertia = body.isStatic ? 0 :
    body.shape === 'circle' ? 0.5 * body.mass * body.r * body.r
      : (body.mass * (body.w * body.w + body.h * body.h)) / 12;
  body.invInertia = body.inertia === 0 ? 0 : 1 / body.inertia;
  return body;
}

export function createWorld(width, height) {
  const world = {
    width,
    height,
    gravity: 1500,
    bodies: [],
    constraints: [],
    groundY: height - 46,
    impacts: [], // {x, y, speed} filled during step, read by the renderer
    add(body) {
      if (world.bodies.length >= 130) {
        const old = world.bodies.find((b) => !b.isStatic);
        if (old) old.dead = true;
      }
      world.bodies.push(body);
      return body;
    },
    remove(body) {
      body.dead = true;
    },
    clearDynamic() {
      for (const b of world.bodies) if (!b.isStatic) b.dead = true;
      world.constraints.length = 0;
    },
  };
  return world;
}

// --- collision helpers -------------------------------------------------

function rectCorners(b) {
  const c = Math.cos(b.angle);
  const s = Math.sin(b.angle);
  const hw = b.w / 2;
  const hh = b.h / 2;
  const pts = [];
  for (const [lx, ly] of [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]]) {
    pts.push([b.x + lx * c - ly * s, b.y + lx * s + ly * c]);
  }
  return pts;
}

function projectOnto(points, ax, ay) {
  let min = Infinity;
  let max = -Infinity;
  for (const [px, py] of points) {
    const d = px * ax + py * ay;
    if (d < min) min = d;
    if (d > max) max = d;
  }
  return [min, max];
}

function collideCircleCircle(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const rr = a.r + b.r;
  const d2 = dx * dx + dy * dy;
  if (d2 >= rr * rr || d2 === 0) return null;
  const d = Math.sqrt(d2);
  return { nx: dx / d, ny: dy / d, depth: rr - d, px: a.x + (dx / d) * a.r, py: a.y + (dy / d) * a.r };
}

function collideCircleRect(circle, rect) {
  const c = Math.cos(-rect.angle);
  const s = Math.sin(-rect.angle);
  const dx = circle.x - rect.x;
  const dy = circle.y - rect.y;
  const lx = dx * c - dy * s;
  const ly = dx * s + dy * c;
  const hw = rect.w / 2;
  const hh = rect.h / 2;
  const cx = clamp(lx, -hw, hw);
  const cy = clamp(ly, -hh, hh);
  let nx;
  let ny;
  let depth;
  let px;
  let py;
  if (cx === lx && cy === ly) {
    // Circle center is inside the rectangle: push out along the shallow axis.
    const ox = hw - Math.abs(lx);
    const oy = hh - Math.abs(ly);
    const cc = Math.cos(rect.angle);
    const ss = Math.sin(rect.angle);
    if (ox < oy) {
      const sx = lx < 0 ? -1 : 1;
      nx = cc * sx; ny = ss * sx; depth = ox + circle.r;
      px = rect.x + cc * sx * hw; py = rect.y + ss * sx * hw;
    } else {
      const sy = ly < 0 ? -1 : 1;
      nx = -ss * sy; ny = cc * sy; depth = oy + circle.r;
      px = rect.x - ss * sy * hh; py = rect.y + cc * sy * hh;
    }
    return { nx, ny, depth, px, py };
  }
  const ddx = lx - cx;
  const ddy = ly - cy;
  const d2 = ddx * ddx + ddy * ddy;
  if (d2 >= circle.r * circle.r) return null;
  const d = Math.sqrt(d2);
  const cc = Math.cos(rect.angle);
  const ss = Math.sin(rect.angle);
  nx = (ddx * cc - ddy * ss) / d;
  ny = (ddx * ss + ddy * cc) / d;
  depth = circle.r - d;
  px = rect.x + (cx * cc - cy * ss);
  py = rect.y + (cx * ss + cy * cc);
  return { nx, ny, depth, px, py };
}

function collideRectRect(a, b) {
  const pa = rectCorners(a);
  const pb = rectCorners(b);
  const axes = [];
  for (const ang of [a.angle, a.angle + Math.PI / 2, b.angle, b.angle + Math.PI / 2]) {
    axes.push([Math.cos(ang), Math.sin(ang)]);
  }
  let bestDepth = Infinity;
  let bestNx = 0;
  let bestNy = 0;
  for (const [ax, ay] of axes) {
    const [minA, maxA] = projectOnto(pa, ax, ay);
    const [minB, maxB] = projectOnto(pb, ax, ay);
    const overlap = Math.min(maxA, maxB) - Math.max(minA, minB);
    if (overlap <= 0) return null;
    if (overlap < bestDepth) {
      bestDepth = overlap;
      bestNx = ax;
      bestNy = ay;
    }
  }
  // Face the normal from A toward B.
  if ((b.x - a.x) * bestNx + (b.y - a.y) * bestNy < 0) {
    bestNx = -bestNx;
    bestNy = -bestNy;
  }
  // Contact point: average of the deepest support points on both shapes.
  let sx = 0;
  let sy = 0;
  let count = 0;
  for (const [px, py] of pa) {
    const d = (px - b.x) * bestNx + (py - b.y) * bestNy;
    if (d > -1) { sx += px; sy += py; count++; }
  }
  for (const [px, py] of pb) {
    const d = (px - a.x) * bestNx + (py - a.y) * bestNy;
    if (d < 1) { sx += px; sy += py; count++; }
  }
  const px = count > 0 ? sx / count : (a.x + b.x) / 2;
  const py = count > 0 ? sy / count : (a.y + b.y) / 2;
  return { nx: bestNx, ny: bestNy, depth: bestDepth, px, py };
}

function collide(a, b) {
  if (a.shape === 'circle' && b.shape === 'circle') return collideCircleCircle(a, b);
  if (a.shape === 'circle' && b.shape === 'rect') {
    const hit = collideCircleRect(a, b);
    return hit ? { nx: -hit.nx, ny: -hit.ny, depth: hit.depth, px: hit.px, py: hit.py } : null;
  }
  if (a.shape === 'rect' && b.shape === 'circle') return collideCircleRect(b, a);
  return collideRectRect(a, b);
}

// --- solver ------------------------------------------------------------

function resolveContact(a, b, hit) {
  const { nx, ny, px, py } = hit;
  const rax = px - a.x;
  const ray = py - a.y;
  const rbx = px - b.x;
  const rby = py - b.y;
  const vax = a.vx - a.av * ray;
  const vay = a.vy + a.av * rax;
  const vbx = b.vx - b.av * rby;
  const vby = b.vy + b.av * rbx;
  let vn = (vbx - vax) * nx + (vby - vay) * ny;
  const totalInv = a.invMass + b.invMass;
  if (totalInv === 0) return 0;
  // Positional correction (split by inverse mass, with a little slop).
  const percent = 0.8;
  const slop = 0.5;
  const corr = Math.max(hit.depth - slop, 0) * percent / totalInv;
  a.x -= nx * corr * a.invMass;
  a.y -= ny * corr * a.invMass;
  b.x += nx * corr * b.invMass;
  b.y += ny * corr * b.invMass;
  if (vn >= 0) return 0;
  const rest = Math.max(a.rest, b.rest);
  const e = -vn > 40 ? rest : 0;
  const rnA = rax * ny - ray * nx;
  const rnB = rbx * ny - rby * nx;
  const kn = totalInv + a.invInertia * rnA * rnA + b.invInertia * rnB * rnB;
  let jn = -(1 + e) * vn / kn;
  if (jn < 0) jn = 0;
  const jx = jn * nx;
  const jy = jn * ny;
  a.vx -= jx * a.invMass;
  a.vy -= jy * a.invMass;
  a.av -= a.invInertia * (rax * jy - ray * jx);
  b.vx += jx * b.invMass;
  b.vy += jy * b.invMass;
  b.av += b.invInertia * (rbx * jy - rby * jx);
  // Friction (Coulomb, tangent impulse clamped by mu * jn).
  const tx = -ny;
  const ty = nx;
  const vt = (b.vx - b.av * rby - (a.vx - a.av * ray)) * tx
    + (b.vy + b.av * rbx - (a.vy + a.av * rax)) * ty;
  const rtA = rax * ty - ray * tx;
  const rtB = rbx * ty - rby * tx;
  const kt = totalInv + a.invInertia * rtA * rtA + b.invInertia * rtB * rtB;
  const mu = Math.sqrt(a.fric * b.fric);
  let jt = -vt / kt;
  jt = clamp(jt, -mu * jn, mu * jn);
  a.vx -= jt * tx * a.invMass;
  a.vy -= jt * ty * a.invMass;
  a.av -= a.invInertia * (rax * jt * ty - ray * jt * tx);
  b.vx += jt * tx * b.invMass;
  b.vy += jt * ty * b.invMass;
  b.av += b.invInertia * (rbx * jt * ty - rby * jt * tx);
  return -vn;
}

function solveRope(world, rope) {
  const b = rope.body;
  if (!b || b.dead) return;
  const dx = b.x - rope.ax;
  const dy = b.y - rope.ay;
  const d = Math.hypot(dx, dy);
  if (d <= rope.len || d === 0) return;
  const nx = dx / d;
  const ny = dy / d;
  b.x = rope.ax + nx * rope.len;
  b.y = rope.ay + ny * rope.len;
  const vr = b.vx * nx + b.vy * ny;
  if (vr > 0) {
    b.vx -= nx * vr;
    b.vy -= ny * vr;
  }
}

export function stepWorld(world, dt, mouse) {
  const sub = 3;
  const h = dt / sub;
  world.impacts.length = 0;
  for (let s = 0; s < sub; s++) {
    for (const b of world.bodies) {
      if (b.dead || b.isStatic) continue;
      b.vy += world.gravity * h;
      b.vx *= 0.9995;
      b.vy *= 0.9995;
      b.av *= 0.995;
      if (Math.abs(b.vx) < 1.5) b.vx *= 0.9;
      if (Math.abs(b.vy) < 1.5) b.vy *= 0.9;
      if (Math.abs(b.av) < 0.02) b.av = 0;
      b.x += b.vx * h;
      b.y += b.vy * h;
      b.angle += b.av * h;
    }
    // Mouse spring joint: drag the grabbed body toward the pointer.
    if (mouse && mouse.held && mouse.body && !mouse.body.dead && !mouse.body.isStatic) {
      const b = mouse.body;
      const k = 90;
      const c = 14;
      const fx = (mouse.x - b.x) * k - b.vx * c;
      const fy = (mouse.y - b.y) * k - b.vy * c;
      b.vx += fx * h * 0.6;
      b.vy += fy * h * 0.6;
      b.av *= 0.9;
    }
    for (const rope of world.constraints) solveRope(world, rope);
    // Collisions, two relaxation passes.
    const list = world.bodies;
    for (let iter = 0; iter < 2; iter++) {
      for (let i = 0; i < list.length; i++) {
        const a = list[i];
        if (a.dead) continue;
        for (let j = i + 1; j < list.length; j++) {
          const b = list[j];
          if (b.dead) continue;
          if (a.isStatic && b.isStatic) continue;
          const hit = collide(a, b);
          if (!hit) continue;
          const speed = resolveContact(a, b, hit);
          if (s === 0 && iter === 0 && speed > 260) {
            world.impacts.push({ x: hit.px, y: hit.py, speed });
          }
        }
      }
    }
    // World bounds: floor, side walls, and a ceiling far above.
    for (const b of world.bodies) {
      if (b.dead || b.isStatic) continue;
      const r = b.shape === 'circle' ? b.r : Math.max(b.w, b.h) / 2;
      if (b.y > world.height + 500 || b.x < -500 || b.x > world.width + 500) {
        b.dead = true;
        continue;
      }
      if (b.y + r > world.groundY) {
        b.y = world.groundY - r;
        if (b.vy > 0) {
          if (b.vy > 260) world.impacts.push({ x: b.x, y: world.groundY, speed: b.vy });
          b.vy = -b.vy * 0.25;
          if (Math.abs(b.vy) < 30) b.vy = 0;
          b.vx *= 0.92;
          b.av *= 0.9;
        }
      }
      if (b.x - r < 0) {
        b.x = r;
        if (b.vx < 0) b.vx = -b.vx * 0.3;
      }
      if (b.x + r > world.width) {
        b.x = world.width - r;
        if (b.vx > 0) b.vx = -b.vx * 0.3;
      }
    }
  }
  // Sweep the dead.
  world.bodies = world.bodies.filter((b) => !b.dead);
  world.constraints = world.constraints.filter((c) => c.body && !c.body.dead);
}
