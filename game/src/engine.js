// engine.js — WRECKYARD's hand-written rigid-body engine.
// Circles and rectangles, gravity, SAT collisions, impulse + friction,
// distance/rope constraints and a mouse spring joint. No libraries.
let nextId = 1;

export function createWorld(width, height) {
  return {
    width, height,
    gravity: 1500,          // px / s^2
    bodies: [],
    ropes: [],              // distance constraints {a, b, ax, ay, bx, by, rest, rope}
    airDrag: 0.12,          // per-second velocity damping factor
    angularDrag: 0.25,
    sleepSpeed: 7,
    sleepFrames: 45,
  };
}

export function makeCircle(x, y, r, opts = {}) {
  const density = opts.density ?? 0.0012;
  const mass = Math.PI * r * r * density;
  return {
    id: nextId++, kind: opts.kind ?? 'ball', shape: 'circle',
    x, y, angle: opts.angle ?? 0, r,
    vx: 0, vy: 0, av: 0,
    mass, invMass: opts.static ? 0 : 1 / mass,
    inertia: 0.5 * mass * r * r, invInertia: 0,
    restitution: opts.restitution ?? 0.35,
    friction: opts.friction ?? 0.4,
    gravityScale: opts.gravityScale ?? 1,
    color: opts.color ?? '#e14b4b',
    material: opts.material ?? 'rubber',
    fixed: !!opts.static,
    sleep: 0, awake: true,
    born: performance.now(),
  };
}

export function makeRect(x, y, w, h, opts = {}) {
  const density = opts.density ?? 0.0011;
  const mass = w * h * density;
  const b = {
    id: nextId++, kind: opts.kind ?? 'crate', shape: 'rect',
    x, y, angle: opts.angle ?? 0, w, h,
    vx: 0, vy: 0, av: 0,
    mass, invMass: opts.static ? 0 : 1 / mass,
    inertia: (mass * (w * w + h * h)) / 12, invInertia: 0,
    restitution: opts.restitution ?? 0.15,
    friction: opts.friction ?? 0.6,
    gravityScale: opts.gravityScale ?? 1,
    color: opts.color ?? '#c98a3d',
    material: opts.material ?? 'wood',
    fixed: !!opts.static,
    sleep: 0, awake: true,
    born: performance.now(),
  };
  b.invInertia = b.fixed ? 0 : 1 / b.inertia;
  return b;
}

export function addBody(world, body) {
  if (body.shape === 'circle') body.invInertia = body.fixed ? 0 : 1 / body.inertia;
  world.bodies.push(body);
  return body;
}

export function removeBody(world, body) {
  const i = world.bodies.indexOf(body);
  if (i >= 0) world.bodies.splice(i, 1);
  world.ropes = world.ropes.filter((r) => r.a !== body && r.b !== body);
}

// A distance constraint. `a`/`b` are bodies, or null for a fixed world point
// (then ax/ay is the world point). rope=true means it only pulls, never pushes.
export function addRope(world, a, b, ax, ay, bx, by, rest, rope = true) {
  const c = { a, b, ax, ay, bx, by, rest, rope, stiffness: 0.9 };
  world.ropes.push(c);
  return c;
}

function worldPoint(body, lx, ly) {
  if (!body) return { x: lx, y: ly };
  const c = Math.cos(body.angle), s = Math.sin(body.angle);
  return { x: body.x + lx * c - ly * s, y: body.y + lx * s + ly * c };
}

function applyImpulse(body, ix, iy, px, py) {
  if (!body || body.invMass === 0) return;
  // A zero impulse changes nothing and must not wake a sleeping body:
  // the friction pass calls this for every contact point, even one with no
  // tangential motion, and waking a frozen bridge/tower on a zero impulse
  // lets gravity sag the whole scene before the player touches it.
  if (ix === 0 && iy === 0) return;
  body.vx += ix * body.invMass;
  body.vy += iy * body.invMass;
  const rx = px - body.x, ry = py - body.y;
  body.av += body.invInertia * (rx * iy - ry * ix);
  body.awake = true;
  body.sleep = 0;
}

function solveRopes(world) {
  for (const r of world.ropes) {
    const pa = worldPoint(r.a, r.ax, r.ay);
    const pb = worldPoint(r.b, r.bx, r.by);
    let dx = pb.x - pa.x, dy = pb.y - pa.y;
    const dist = Math.hypot(dx, dy) || 0.0001;
    if (r.rope && dist <= r.rest) continue; // slack rope does nothing
    dx /= dist; dy /= dist;
    const diff = (dist - r.rest) * r.stiffness;
    const ima = r.a ? r.a.invMass : 0;
    const imb = r.b ? r.b.invMass : 0;
    const sum = ima + imb;
    if (sum === 0) continue;
    if (r.a) { r.a.x += dx * diff * (ima / sum); r.a.y += dy * diff * (ima / sum); }
    if (r.b) { r.b.x -= dx * diff * (imb / sum); r.b.y -= dy * diff * (imb / sum); }
  }
}

function rectCorners(b) {
  const c = Math.cos(b.angle), s = Math.sin(b.angle);
  const hw = b.w / 2, hh = b.h / 2;
  return [
    { x: b.x + (-hw * c - -hh * s), y: b.y + (-hw * s + -hh * c) },
    { x: b.x + (hw * c - -hh * s), y: b.y + (hw * s + -hh * c) },
    { x: b.x + (hw * c - hh * s), y: b.y + (hw * s + hh * c) },
    { x: b.x + (-hw * c - hh * s), y: b.y + (-hw * s + hh * c) },
  ];
}

function project(corners, ax, ay) {
  let min = Infinity, max = -Infinity;
  for (const p of corners) {
    const d = p.x * ax + p.y * ay;
    if (d < min) min = d;
    if (d > max) max = d;
  }
  return { min, max };
}

function circleRectContact(circle, rect) {
  const c = Math.cos(-rect.angle), s = Math.sin(-rect.angle);
  const dx = circle.x - rect.x, dy = circle.y - rect.y;
  const lx = dx * c - dy * s, ly = dx * s + dy * c;
  const qx = Math.max(-rect.w / 2, Math.min(rect.w / 2, lx));
  const qy = Math.max(-rect.h / 2, Math.min(rect.h / 2, ly));
  const cc = Math.cos(rect.angle), ss = Math.sin(rect.angle);
  const closest = { x: rect.x + qx * cc - qy * ss, y: rect.y + qx * ss + qy * cc };
  let nx = circle.x - closest.x, ny = circle.y - closest.y;
  let dist = Math.hypot(nx, ny);
  if (dist > circle.r) return null;
  if (dist < 0.0001) {
    // centre inside the rect: push out along the smallest penetration axis
    const px = rect.w / 2 - Math.abs(lx), py = rect.h / 2 - Math.abs(ly);
    if (px < py) { nx = Math.sign(lx || 1) * cc; ny = Math.sign(lx || 1) * ss; dist = -px; }
    else { nx = -Math.sign(ly || 1) * ss; ny = Math.sign(ly || 1) * cc; dist = -py; }
    return { nx, ny, depth: -dist, px: circle.x, py: circle.y };
  }
  nx /= dist; ny /= dist;
  return { nx, ny, depth: circle.r - dist, px: closest.x, py: closest.y };
}

function rectRectContact(a, b) {
  const axes = [];
  for (const r of [a, b]) {
    const c = Math.cos(r.angle), s = Math.sin(r.angle);
    axes.push({ x: c, y: s });
    axes.push({ x: -s, y: c });
  }
  const ca = rectCorners(a), cb = rectCorners(b);
  let best = null;
  for (const ax of axes) {
    const pa = project(ca, ax.x, ax.y), pb = project(cb, ax.x, ax.y);
    const overlap = Math.min(pa.max, pb.max) - Math.max(pa.min, pb.min);
    if (overlap <= 0) return null;
    if (!best || overlap < best.depth) best = { nx: ax.x, ny: ax.y, depth: overlap };
  }
  // normal must point from a to b
  const dx = b.x - a.x, dy = b.y - a.y;
  if (dx * best.nx + dy * best.ny < 0) { best.nx = -best.nx; best.ny = -best.ny; }
  // A nearly axis-aligned normal is snapped exactly: a plank resting almost
  // flat must push straight down, or its tilt leaks sideways force into the
  // stack and the whole tower shears itself apart. The bar is 26 degrees:
  // a crate leaning that far is already falling, and anything flatter must
  // never shove its neighbours sideways.
  if (Math.abs(best.nx) > 0.9) { best.nx = Math.sign(best.nx); best.ny = 0; }
  else if (Math.abs(best.ny) > 0.9) { best.nx = 0; best.ny = Math.sign(best.ny); }

  // Face contact: two points at the ends of the overlap segment, so a box
  // resting on a face gets a restoring torque instead of spinning off one
  // centred point. A short overlap (edge or corner hit) gets one point.
  const points = [];
  const minX = (cs) => Math.min(...cs.map((p) => p.x));
  const maxX = (cs) => Math.max(...cs.map((p) => p.x));
  const minY = (cs) => Math.min(...cs.map((p) => p.y));
  const maxY = (cs) => Math.max(...cs.map((p) => p.y));
  if (best.ny !== 0) {
    const lo = Math.max(minX(ca), minX(cb));
    const hi = Math.min(maxX(ca), maxX(cb));
    // interface height: where the upper body's bottom meets the lower's top
    const py = best.ny > 0 ? (maxY(ca) + minY(cb)) / 2 : (minY(ca) + maxY(cb)) / 2;
    if (hi - lo > 14) {
      points.push({ px: lo + 4, py }, { px: hi - 4, py });
    } else {
      points.push({ px: (lo + hi) / 2, py });
    }
  } else {
    const lo = Math.max(minY(ca), minY(cb));
    const hi = Math.min(maxY(ca), maxY(cb));
    const px = best.nx > 0 ? (maxX(ca) + minX(cb)) / 2 : (minX(ca) + maxX(cb)) / 2;
    if (hi - lo > 14) {
      points.push({ px, py: lo + 4 }, { px, py: hi - 4 });
    } else {
      points.push({ px, py: (lo + hi) / 2 });
    }
  }
  return { nx: best.nx, ny: best.ny, depth: best.depth, points };
}

function collidePair(a, b, onHit, correctPos) {
  let m = null;
  if (a.shape === 'circle' && b.shape === 'circle') {
    const dx = b.x - a.x, dy = b.y - a.y;
    const dist = Math.hypot(dx, dy);
    const min = a.r + b.r;
    if (dist >= min || dist < 0.0001) return;
    m = { nx: dx / dist, ny: dy / dist, depth: min - dist, points: [{ px: (a.x + b.x) / 2, py: (a.y + b.y) / 2 }] };
  } else if (a.shape === 'circle' && b.shape === 'rect') {
    const c = circleRectContact(a, b);
    if (!c) return;
    m = { nx: -c.nx, ny: -c.ny, depth: c.depth, points: [{ px: c.px, py: c.py }] };
  } else if (a.shape === 'rect' && b.shape === 'circle') {
    const c = circleRectContact(b, a);
    if (!c) return;
    m = { nx: c.nx, ny: c.ny, depth: c.depth, points: [{ px: c.px, py: c.py }] };
  } else {
    m = rectRectContact(a, b);
    if (!m) return;
  }
  resolveManifold(a, b, m, onHit, correctPos);
}

function resolveManifold(a, b, m, onHit, correctPos) {
  const ima = a.invMass, imb = b.invMass;
  const sum = ima + imb;
  if (sum === 0) return;
  // Positional correction once per step per pair, not once per solver pass:
  // eight passes of 80% correction fling a resting stack apart and the
  // bodies jitter in place at 30-60 px/s forever, never sleeping.
  if (correctPos) {
    const slop = 0.4, percent = 0.8;
    const corr = (Math.max(m.depth - slop, 0) / sum) * percent;
    if (!a.fixed) { a.x -= m.nx * corr * ima; a.y -= m.ny * corr * ima; }
    if (!b.fixed) { b.x += m.nx * corr * imb; b.y += m.ny * corr * imb; }
  }

  let hardest = 0, hx = 0, hy = 0;
  // Closing speeds are read before the solve zeroes them (they drive the
  // impact sounds and particles).
  for (const pt of m.points) {
    const closing = pointClosing(a, b, { nx: m.nx, ny: m.ny, px: pt.px, py: pt.py });
    if (closing > hardest) { hardest = closing; hx = pt.px; hy = pt.py; }
  }
  // A face contact is a coupled pair: the two points' impulses spin the
  // bodies, and each point's spin changes the other's closing speed, so a
  // one-point-at-a-time solve only ever removes half the fall speed and a
  // resting stack sinks and shears. Solve the two points together as one
  // 2x2 system (a block solver); a single point falls back to the scalar
  // formula. Friction stays a sequential pass afterwards.
  const jns = solveNormals(a, b, m);
  for (let i = 0; i < m.points.length; i++) {
    const pt = m.points[i];
    const c = { nx: m.nx, ny: m.ny, px: pt.px, py: pt.py };
    resolveFriction(a, b, c, jns[i]);
  }
  if (onHit && hardest > 0) onHit(a, b, hardest, hx, hy);
}

// Relative normal velocity at a point (negative = closing).
function pointClosing(a, b, c) {
  const rax = c.px - a.x, ray = c.py - a.y;
  const rbx = c.px - b.x, rby = c.py - b.y;
  const vax = a.vx - a.av * ray, vay = a.vy + a.av * rax;
  const vbx = b.vx - b.av * rby, vby = b.vy + b.av * rbx;
  return -((vbx - vax) * c.nx + (vby - vay) * c.ny);
}

function pointNormal(a, b, c) {
  const rax = c.px - a.x, ray = c.py - a.y;
  const rbx = c.px - b.x, rby = c.py - b.y;
  const raCn = rax * c.ny - ray * c.nx;
  const rbCn = rbx * c.ny - rby * c.nx;
  return { raCn, rbCn, kn: a.invMass + b.invMass + a.invInertia * raCn * raCn + b.invInertia * rbCn * rbCn };
}

// Solve every point's normal impulse at once. Returns |jn| per point.
function solveNormals(a, b, m) {
  const pts = m.points.map((pt) => ({ nx: m.nx, ny: m.ny, px: pt.px, py: pt.py }));
  const vn0 = pts.map((c) => -pointClosing(a, b, c)); // negative when closing
  const rest = pts.map((c) => (pointClosing(a, b, c) > 60 ? Math.max(a.restitution, b.restitution) : 0));
  if (pts.length === 1) {
    const c = pts[0];
    if (vn0[0] >= 0) return [0];
    const { kn } = pointNormal(a, b, c);
    const jn = -(1 + rest[0]) * vn0[0] / kn;
    applyImpulse(a, -jn * c.nx, -jn * c.ny, c.px, c.py);
    applyImpulse(b, jn * c.nx, jn * c.ny, c.px, c.py);
    return [jn];
  }
  // Two-point block solve: K * j = -(1 + rest) * vn0, K_ii the point's own
  // effective mass, K_ij the rotational coupling between the points.
  const n0 = pointNormal(a, b, pts[0]);
  const n1 = pointNormal(a, b, pts[1]);
  // The coupling between the points includes the shared translation: an
  // impulse at one point moves the whole body, which the other point feels.
  // (Leaving it out double-counts the push and launches resting boxes.)
  const k12 = (a.invMass + b.invMass)
    + a.invInertia * n0.raCn * n1.raCn + b.invInertia * n0.rbCn * n1.rbCn;
  const k11 = n0.kn, k22 = n1.kn;
  const rhs0 = -(1 + rest[0]) * vn0[0], rhs1 = -(1 + rest[1]) * vn0[1];
  const det = k11 * k22 - k12 * k12;
  let j0 = 0, j1 = 0;
  if (Math.abs(det) > 1e-9) {
    j0 = (rhs0 * k22 - rhs1 * k12) / det;
    j1 = (k11 * rhs1 - k12 * rhs0) / det;
  }
  // Impulses only push: a negative one means that corner is separating, so
  // drop it and solve the other point alone.
  if (j0 < 0) { j0 = 0; j1 = rhs1 / k22; }
  if (j1 < 0) { j1 = 0; j0 = rhs0 / k11; }
  if (j0 < 0) j0 = 0;
  if (j1 < 0) j1 = 0;
  applyImpulse(a, -j0 * pts[0].nx, -j0 * pts[0].ny, pts[0].px, pts[0].py);
  applyImpulse(b, j0 * pts[0].nx, j0 * pts[0].ny, pts[0].px, pts[0].py);
  applyImpulse(a, -j1 * pts[1].nx, -j1 * pts[1].ny, pts[1].px, pts[1].py);
  applyImpulse(b, j1 * pts[1].nx, j1 * pts[1].ny, pts[1].px, pts[1].py);
  return [j0, j1];
}

// One contact point's friction impulse, clamped by mu * |jn|.
function resolveFriction(a, b, c, jn) {
  const rax = c.px - a.x, ray = c.py - a.y;
  const rbx = c.px - b.x, rby = c.py - b.y;
  const tx = -c.ny, ty = c.nx;
  const rvx = (b.vx - b.av * rby) - (a.vx - a.av * ray);
  const rvy = (b.vy + b.av * rbx) - (a.vy + a.av * rax);
  const vt = rvx * tx + rvy * ty;
  const raCt = rax * ty - ray * tx;
  const rbCt = rbx * ty - rby * tx;
  const kt = a.invMass + b.invMass + a.invInertia * raCt * raCt + b.invInertia * rbCt * rbCt;
  const mu = Math.sqrt(a.friction * b.friction);
  let jt = -vt / kt;
  jt = Math.max(-mu * jn, Math.min(mu * jn, jt));
  applyImpulse(a, -jt * tx, -jt * ty, c.px, c.py);
  applyImpulse(b, jt * tx, jt * ty, c.px, c.py);
}

export function stepWorld(world, dt, onHit) {
  const bodies = world.bodies;
  for (const b of bodies) {
    if (b.fixed) continue;
    if (!b.awake) continue;
    b.vy += world.gravity * b.gravityScale * dt;
    const drag = Math.exp(-world.airDrag * dt);
    b.vx *= drag; b.vy *= drag;
    b.av *= Math.exp(-world.angularDrag * dt);
    // A body that is nearly still settles fast: strong extra damping below
    // 30 px/s kills the slow creep that otherwise shears a tall stack apart
    // one hundredth of a radian at a time. A moving part never feels it.
    const speed0 = Math.hypot(b.vx, b.vy);
    if (speed0 < 30) { b.vx *= 0.97; b.vy *= 0.97; }
    if (Math.abs(b.av) < 0.5) b.av *= 0.85;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.angle += b.av * dt;
    // world bounds: floor, walls, ceiling (soft)
    if (b.shape === 'circle') {
      if (b.y + b.r > world.height) { b.y = world.height - b.r; if (b.vy > 0) b.vy = -b.vy * b.restitution; }
      if (b.y - b.r < 0) { b.y = b.r; if (b.vy < 0) b.vy = -b.vy * b.restitution; }
      if (b.x - b.r < 0) { b.x = b.r; if (b.vx < 0) b.vx = -b.vx * b.restitution; }
      if (b.x + b.r > world.width) { b.x = world.width - b.r; if (b.vx > 0) b.vx = -b.vx * b.restitution; }
    } else {
      const corners = rectCorners(b);
      let minX = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const p of corners) {
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.y > maxY) maxY = p.y;
      }
      if (maxY > world.height) {
        b.y -= maxY - world.height;
        if (b.vy > 0) { b.vy = -b.vy * b.restitution; b.av *= 0.7; }
      }
      if (minX < 0) { b.x -= minX; if (b.vx < 0) b.vx = -b.vx * b.restitution; }
      if (maxX > world.width) { b.x -= maxX - world.width; if (b.vx > 0) b.vx = -b.vx * b.restitution; }
    }
  }
  for (let i = 0; i < 3; i++) solveRopes(world);
  // Broadphase: skip pairs whose bounding boxes cannot touch. Boxes carry a
  // small margin: positional correction moves bodies a few pixels mid-step.
  const M = 4;
  const boxes = bodies.map((b) => {
    if (b.shape === 'circle') return { minX: b.x - b.r - M, maxX: b.x + b.r + M, minY: b.y - b.r - M, maxY: b.y + b.r + M };
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const p of rectCorners(b)) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
    return { minX: minX - M, maxX: maxX + M, minY: minY - M, maxY: maxY + M };
  });
  // Stacked bodies only converge when every contact in the chain is solved
  // in the same step: the ground stops the bottom crate, the crate above
  // pushes it down again, and so on. Eight passes halve the residual each
  // time; two left a resting stack sinking at a steady 8 px/s.
  for (let i = 0; i < 8; i++) {
    for (let a = 0; a < bodies.length; a++) {
      for (let b = a + 1; b < bodies.length; b++) {
        if (bodies[a].fixed && bodies[b].fixed) continue;
        // Two sleeping bodies are frozen by construction — a plank seated
        // a few pixels into its pier, a tower resting exactly on its
        // platform. Resolving their overlap would wake and torque them.
        if (!bodies[a].awake && !bodies[b].awake) continue;
        const ba = boxes[a], bb = boxes[b];
        if (ba.maxX < bb.minX || bb.maxX < ba.minX || ba.maxY < bb.minY || bb.maxY < ba.minY) continue;
        collidePair(bodies[a], bodies[b], i === 0 ? onHit : null, i === 0);
      }
    }
  }
  // Sleep: still bodies rest so towers stay put. The bar is generous —
  // a body creeping at solver-residual speed counts as still — because a
  // sleeping body is woken by any impulse, any grab, and any fast body
  // nearby (below), so a stack freezes solid until the player disturbs it.
  for (const b of bodies) {
    if (b.fixed) continue;
    const speed = Math.hypot(b.vx, b.vy);
    if (speed < 45 && Math.abs(b.av) < 0.3) {
      if (++b.sleep > 25) { b.vx = 0; b.vy = 0; b.av = 0; b.awake = false; }
    } else {
      b.sleep = 0; b.awake = true;
    }
  }
  // Proximity wake: a fast body nearby wakes sleepers, so an explosion,
  // a flung ball or a dragged support never leaves a crate floating.
  for (const s of bodies) {
    if (s.fixed || s.awake) continue;
    for (const o of bodies) {
      if (o === s || !o.awake) continue;
      if (Math.hypot(o.vx, o.vy) < 60 && Math.abs(o.av) < 1) continue;
      if (Math.abs(o.x - s.x) < 130 && Math.abs(o.y - s.y) < 130) {
        s.awake = true; s.sleep = 0;
        break;
      }
    }
  }
}

// Wake every body near a point (used when a part is erased outright).
export function wakeNear(world, x, y, radius = 160) {
  for (const b of world.bodies) {
    if (b.fixed) continue;
    if (Math.hypot(b.x - x, b.y - y) < radius) { b.awake = true; b.sleep = 0; }
  }
}

// Radial blast: every body in range takes an impulse away from the centre.
export function applyExplosion(world, x, y, radius, power) {
  for (const b of world.bodies) {
    if (b.fixed) continue;
    const dx = b.x - x, dy = b.y - y;
    const d = Math.hypot(dx, dy);
    if (d > radius) continue;
    const fall = 1 - d / radius;
    const imp = power * fall * b.mass;
    // a body dead-centre gets blown straight up (direction is undefined there)
    const nx = d < 8 ? 0 : dx / d, ny = d < 8 ? -1 : dy / d;
    b.vx += nx * imp * b.invMass;
    b.vy += ny * imp * b.invMass - 160 * fall;
    b.av += (Math.random() - 0.5) * 6 * fall;
    b.awake = true; b.sleep = 0;
  }
}

export function bodyAt(world, x, y) {
  for (let i = world.bodies.length - 1; i >= 0; i--) {
    const b = world.bodies[i];
    if (b.fixed && b.kind === 'ground') continue;
    if (b.shape === 'circle') {
      if (Math.hypot(x - b.x, y - b.y) <= b.r + 2) return b;
    } else {
      const c = Math.cos(-b.angle), s = Math.sin(-b.angle);
      const lx = (x - b.x) * c - (y - b.y) * s;
      const ly = (x - b.x) * s + (y - b.y) * c;
      if (Math.abs(lx) <= b.w / 2 + 2 && Math.abs(ly) <= b.h / 2 + 2) return b;
    }
  }
  return null;
}
