// spawn.js — factories for every part the player can drop into the yard.
// Each returns a body the engine understands; colours carry the material.
import { makeCircle, makeRect, addBody, addRope } from './engine.js';

export function spawnBall(world, x, y, r = 26) {
  return addBody(world, makeCircle(x, y, r, {
    kind: 'ball', color: '#e14b4b', material: 'rubber',
    restitution: 0.55, friction: 0.35, density: 0.0014,
  }));
}

export function spawnCrate(world, x, y, size = 52) {
  return addBody(world, makeRect(x, y, size, size, {
    kind: 'crate', color: '#7d9bbd', material: 'metal',
    restitution: 0.12, friction: 0.55, density: 0.0013,
  }));
}

export function spawnPlank(world, x, y, angle = 0) {
  // 180 long: three 52-wide crates (156 across) sit fully on it with room
  // to spare. A 150 plank is narrower than the row it carries, so the outer
  // crates overhang its ends and their weight lands off-centre — the bias
  // that shears a plank tower apart.
  return addBody(world, makeRect(x, y, 180, 16, {
    kind: 'plank', angle, color: '#c98a3d', material: 'wood',
    restitution: 0.1, friction: 0.7, density: 0.0009,
  }));
}

export function spawnWheel(world, x, y, r = 30) {
  return addBody(world, makeCircle(x, y, r, {
    kind: 'wheel', color: '#2b2f36', material: 'tire',
    restitution: 0.3, friction: 0.08, density: 0.0011,
  }));
}

export function spawnAnchor(world, x, y) {
  return addBody(world, makeRect(x, y, 64, 20, {
    kind: 'anchor', static: true, color: '#5b6470', material: 'steel',
    restitution: 0.1, friction: 0.8,
  }));
}

export function spawnBomb(world, x, y) {
  const b = makeCircle(x, y, 20, {
    kind: 'bomb', color: '#1c1e24', material: 'bomb',
    restitution: 0.25, friction: 0.5, density: 0.0012,
  });
  b.fuse = 3.0; // seconds until it blows on its own
  return addBody(world, b);
}

export function spawnBalloon(world, x, y) {
  return addBody(world, makeCircle(x, y, 30, {
    kind: 'balloon', color: '#f2b705', material: 'balloon',
    restitution: 0.6, friction: 0.2, density: 0.0004, gravityScale: -0.85,
  }));
}

export function spawnGoldCrate(world, x, y, size = 56) {
  return addBody(world, makeRect(x, y, size, size, {
    kind: 'gold', color: '#f5b301', material: 'gold',
    restitution: 0.15, friction: 0.6, density: 0.0015,
  }));
}

// A demolition crane: a static gantry, a jib, and a heavy steel ball on a rope.
// The ball starts with a sideways shove so it swings into whatever is in front.
export function spawnCrane(world, x, groundY) {
  const postH = 330;
  const post = addBody(world, makeRect(x, groundY - postH / 2, 26, postH, {
    kind: 'post', static: true, color: '#8a6d2f', material: 'steel',
  }));
  const jib = addBody(world, makeRect(x + 105, groundY - postH, 240, 18, {
    kind: 'jib', static: true, color: '#8a6d2f', material: 'steel',
  }));
  const tipX = x + 210, tipY = groundY - postH + 4;
  const ball = addBody(world, makeCircle(tipX - 60, tipY + 190, 42, {
    kind: 'wreckball', color: '#3a3f47', material: 'steel',
    restitution: 0.2, friction: 0.4, density: 0.004,
  }));
  ball.vx = 260;
  addRope(world, null, ball, tipX, tipY, 0, 0, 200, true);
  return { post, jib, ball, tipX, tipY };
}

export function spawnGround(world, groundY) {
  const g = addBody(world, makeRect(world.width / 2, groundY + 40, world.width + 400, 80, {
    kind: 'ground', static: true, color: '#23272e', material: 'ground',
    restitution: 0.05, friction: 0.9,
  }));
  return g;
}

export function spawnPlatform(world, x, y, w, h = 18) {
  return addBody(world, makeRect(x, y, w, h, {
    kind: 'platform', static: true, color: '#4a5568', material: 'steel',
    restitution: 0.1, friction: 0.8,
  }));
}

// A stack of crates on a platform: the tower challenge's target.
// Crates only, no planks between the rows: a plank squeezed between two
// crate rows creeps and shears the tower down on its own (the solver's
// residual torque bias), while a pure crate stack stands rock-solid.
export function spawnTower(world, cx, baseY, rnd) {
  const blocks = [];
  const rows = 5;
  const pitch = 54; // crate 52 + 2 gap
  for (let row = 0; row < rows; row++) {
    const y = baseY - 26 - row * pitch;
    // three crates in every row: a two-crate row leaves the outer crates
    // of the row above half-supported, and they tip off on their own
    for (let i = 0; i < 3; i++) {
      const off = (i - 1) * 56 + (rnd() - 0.5) * 3;
      blocks.push(spawnCrate(world, cx + off, y, 52));
    }
  }
  // the gold crate rests directly on the top row — no drop, or its landing
  // shakes the tower down before the player ever touches it
  const topRowY = baseY - 26 - (rows - 1) * pitch;
  blocks.push(spawnGoldCrate(world, cx, topRowY - 26 - 24, 48));
  // The tower is built asleep: a tall stack's solver residual sinks it
  // ~30 px/s forever if it starts awake, so it starts frozen and only wakes
  // when the player hits it (any impulse, grab or blast wakes a body).
  for (const b of blocks) { b.awake = false; b.sleep = 100; }
  return blocks;
}
