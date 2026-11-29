// TUMBLEWORKS part factory: every spawnable thing in the sandbox, with its
// material look (colour, density, bounciness, grip) in one place.

import { makeBody } from './physics.js';

export const MATERIALS = {
  ball: { color: '#e2725b', accent: '#f6a48f', rest: 0.55, fric: 0.35, density: 1.0 },
  crate: { color: '#c98f4e', accent: '#a06a2e', rest: 0.12, fric: 0.6, density: 0.8 },
  plank: { color: '#d9a55f', accent: '#8a5a24', rest: 0.15, fric: 0.55, density: 0.7 },
  wheel: { color: '#3e5c76', accent: '#8fa8bf', rest: 0.3, fric: 0.12, density: 1.1 },
  anchor: { color: '#6b7280', accent: '#4b5563', rest: 0.05, fric: 0.9, density: 0 },
  bomb: { color: '#22242a', accent: '#f5c542', rest: 0.2, fric: 0.4, density: 1.0 },
  gold: { color: '#f5c542', accent: '#fff3b0', rest: 0.35, fric: 0.4, density: 1.0 },
  heavy: { color: '#2f3542', accent: '#7d8aa0', rest: 0.1, fric: 0.3, density: 3.2 },
};

export function spawnBall(world, x, y, r = 22) {
  const m = MATERIALS.ball;
  return world.add(makeBody('ball', x, y, {
    shape: 'circle', r, color: m.color, accent: m.accent,
    rest: m.rest, fric: m.fric, density: m.density,
  }));
}

export function spawnCrate(world, x, y, size = 46) {
  const m = MATERIALS.crate;
  return world.add(makeBody('crate', x, y, {
    shape: 'rect', w: size, h: size, color: m.color, accent: m.accent,
    rest: m.rest, fric: m.fric, density: m.density,
    angle: (Math.random() - 0.5) * 0.2,
  }));
}

export function spawnPlank(world, x, y, angle = 0) {
  const m = MATERIALS.plank;
  return world.add(makeBody('plank', x, y, {
    shape: 'rect', w: 120, h: 16, color: m.color, accent: m.accent,
    rest: m.rest, fric: m.fric, density: m.density, angle,
  }));
}

export function spawnWheel(world, x, y, r = 26) {
  const m = MATERIALS.wheel;
  return world.add(makeBody('wheel', x, y, {
    shape: 'circle', r, color: m.color, accent: m.accent,
    rest: m.rest, fric: m.fric, density: m.density,
  }));
}

export function spawnAnchor(world, x, y, w = 90, h = 34) {
  const m = MATERIALS.anchor;
  return world.add(makeBody('anchor', x, y, {
    shape: 'rect', w, h, color: m.color, accent: m.accent,
    rest: m.rest, fric: m.fric, isStatic: true,
  }));
}

export function spawnBomb(world, x, y) {
  const m = MATERIALS.bomb;
  const bomb = world.add(makeBody('bomb', x, y, {
    shape: 'circle', r: 18, color: m.color, accent: m.accent,
    rest: m.rest, fric: m.fric, density: m.density,
  }));
  bomb.fuse = 1.5;
  return bomb;
}

export function spawnGoldCrate(world, x, y) {
  const m = MATERIALS.gold;
  return world.add(makeBody('gold', x, y, {
    shape: 'rect', w: 44, h: 44, color: m.color, accent: m.accent,
    rest: m.rest, fric: m.fric, density: m.density,
  }));
}

export function spawnWreckingBall(world, anchorX, anchorY, ropeLen) {
  const m = MATERIALS.heavy;
  const ball = world.add(makeBody('heavy', anchorX - ropeLen * 0.7, anchorY + ropeLen * 0.7, {
    shape: 'circle', r: 34, color: m.color, accent: m.accent,
    rest: m.rest, fric: m.fric, density: m.density,
  }));
  const rope = { body: ball, ax: anchorX, ay: anchorY, len: ropeLen };
  world.constraints.push(rope);
  return { ball, rope };
}

export function explode(world, x, y, radius, power, onBlast) {
  for (const b of world.bodies) {
    if (b.dead || b.isStatic) continue;
    const dx = b.x - x;
    const dy = b.y - y;
    const d = Math.hypot(dx, dy) || 1;
    if (d > radius) continue;
    const fall = 1 - d / radius;
    const kick = power * fall;
    b.vx += (dx / d) * kick;
    b.vy += (dy / d) * kick - kick * 0.35;
    b.av += (Math.random() - 0.5) * 14 * fall;
  }
  if (onBlast) onBlast(x, y, radius);
}
