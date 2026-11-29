// TUMBLEWORKS tools: the spawn toolbar, the grab-and-fling pointer, the
// wrecking-ball crane, and the two challenges (tower demolition, target)
// with their scoring.

import { mulberry32 } from './physics.js';
import {
  spawnBall, spawnCrate, spawnPlank, spawnWheel, spawnAnchor,
  spawnBomb, spawnGoldCrate, spawnWreckingBall, explode,
} from './shapes.js';

export const TOOLS = [
  { id: 'grab', key: '1', icon: '✋', name: 'Grab' },
  { id: 'ball', key: '2', icon: '⚽', name: 'Ball' },
  { id: 'crate', key: '3', icon: '📦', name: 'Crate' },
  { id: 'plank', key: '4', icon: '🪵', name: 'Plank' },
  { id: 'wheel', key: '5', icon: '🛞', name: 'Wheel' },
  { id: 'anchor', key: '6', icon: '⚓', name: 'Anchor' },
  { id: 'bomb', key: '7', icon: '💣', name: 'Bomb' },
  { id: 'wreck', key: '8', icon: '🏗️', name: 'Wrecker' },
  { id: 'erase', key: '9', icon: '🧽', name: 'Erase' },
];

export function pointInBody(b, x, y) {
  if (b.shape === 'circle') {
    const dx = x - b.x;
    const dy = y - b.y;
    return dx * dx + dy * dy <= b.r * b.r;
  }
  const c = Math.cos(-b.angle);
  const s = Math.sin(-b.angle);
  const dx = x - b.x;
  const dy = y - b.y;
  const lx = dx * c - dy * s;
  const ly = dx * s + dy * c;
  return Math.abs(lx) <= b.w / 2 && Math.abs(ly) <= b.h / 2;
}

export function pickBodyAt(world, x, y) {
  for (let i = world.bodies.length - 1; i >= 0; i--) {
    const b = world.bodies[i];
    if (!b.dead && pointInBody(b, x, y)) return b;
  }
  return null;
}

export function createTools(world, fx, audio, view, onScore) {
  const state = {
    tool: 'grab',
    size: 1,
    score: 0,
    best: 0,
    challenge: null, // 'tower' | 'target' | null
    towerBlocks: [],
    towerTotal: 0,
    towerDown: 0,
    targetWon: false,
    banner: '',
    bannerUntil: 0,
  };

  function showBanner(text, seconds = 2.2) {
    state.banner = text;
    state.bannerUntil = performance.now() + seconds * 1000;
  }

  function addScore(n, x, y, label) {
    state.score += n;
    if (state.score > state.best) state.best = state.score;
    if (x !== undefined) fx.floater(x, y, label || `+${n}`, '#ffd166');
    if (onScore) onScore(state.score, state.best);
  }

  function clearChallenge() {
    for (const b of world.bodies) if (b.kind === 'platform') b.dead = true;
    state.challenge = null;
    state.towerBlocks = [];
    state.towerTotal = 0;
    state.towerDown = 0;
    state.targetWon = false;
    view.platform = null;
    view.goalZone = null;
  }

  function buildTowerChallenge(seed = 20261129) {
    world.clearDynamic();
    clearChallenge();
    state.challenge = 'tower';
    const rnd = mulberry32(seed);
    const px = world.width / 2 - 130;
    const py = world.groundY - 14;
    view.platform = { x: px, y: py, w: 260, h: 14 };
    world.add({ ...platformBody(px, py, 260, 14), kind: 'platform' });
    const blocks = [];
    const baseY = py;
    // Four layers: crates with planks between them.
    for (let layer = 0; layer < 4; layer++) {
      const y = baseY - 23 - layer * 62;
      const n = 3 - Math.min(layer, 2);
      for (let i = 0; i < n; i++) {
        const x = world.width / 2 + (i - (n - 1) / 2) * 52 + (rnd() - 0.5) * 4;
        blocks.push(spawnCrate(world, x, y, 46));
      }
      if (layer < 3) {
        const plank = spawnPlank(world, world.width / 2, baseY - 46 - layer * 62, (rnd() - 0.5) * 0.06);
        plank.w = 200;
        plank.mass = plank.w * plank.h * 0.7;
        plank.invMass = 1 / plank.mass;
        plank.inertia = (plank.mass * (plank.w * plank.w + plank.h * plank.h)) / 12;
        plank.invInertia = 1 / plank.inertia;
        blocks.push(plank);
      }
    }
    state.towerBlocks = blocks;
    state.towerTotal = blocks.length;
    spawnWreckingBall(world, 300, 60, 300);
    showBanner('TOWER CHALLENGE — knock every block off the platform!');
  }

  function platformBody(x, y, w, h) {
    return {
      id: -1, kind: 'platform', shape: 'rect', x: x + w / 2, y: y + h / 2,
      vx: 0, vy: 0, angle: 0, av: 0, w, h, r: 0, mass: 0, invMass: 0,
      inertia: 0, invInertia: 0, rest: 0.1, fric: 0.7, isStatic: true,
      color: '#8a5a24', accent: '#a06a2e', dead: false, trail: [],
    };
  }

  function buildTargetChallenge(seed = 77) {
    world.clearDynamic();
    clearChallenge();
    state.challenge = 'target';
    const rnd = mulberry32(seed);
    // Ledge on the left, goal zone on the right.
    world.add(platformBody(60, world.groundY - 150, 170, 14));
    view.platform = null;
    view.goalZone = { x: world.width - 200, y: world.groundY - 130, w: 170, h: 130 };
    const gold = spawnGoldCrate(world, 145, world.groundY - 185);
    state.targetCrate = gold;
    // A few crates to build a ramp with.
    spawnCrate(world, 330, world.groundY - 23, 46);
    spawnCrate(world, 382, world.groundY - 23, 46);
    spawnPlank(world, 356, world.groundY - 60, -0.35 + rnd() * 0.1);
    spawnBall(world, 520, world.groundY - 60, 22);
    showBanner('TARGET — get the golden crate into the green zone!');
  }

  function spawnForTool(tool, x, y) {
    const s = state.size;
    switch (tool) {
      case 'ball': return spawnBall(world, x, y, Math.round(14 + 12 * s));
      case 'crate': return spawnCrate(world, x, y, Math.round(34 + 16 * s));
      case 'plank': return spawnPlank(world, x, y, 0);
      case 'wheel': return spawnWheel(world, x, y, Math.round(18 + 12 * s));
      case 'anchor': return spawnAnchor(world, x, y);
      case 'bomb': return spawnBomb(world, x, y);
      default: return null;
    }
  }

  function placeWrecker(x) {
    // Remove the old crane, then hang a fresh wrecking ball.
    for (const c of world.constraints) if (c.body) c.body.dead = true;
    world.constraints.length = 0;
    const ax = Math.max(140, Math.min(world.width - 140, x));
    spawnWreckingBall(world, ax, 56, 300);
    fx.floater(ax, 110, 'WRECKER READY — drag the ball, let go!', '#ffd166');
  }

  function detonateBombs() {
    let any = false;
    for (const b of [...world.bodies]) {
      if (b.kind === 'bomb' && !b.dead) {
        b.dead = true;
        explode(world, b.x, b.y, 210, 1250, (x, y, r) => {
          fx.sparks(x, y, 34);
          fx.addShake(0.55);
          audio.boom();
        });
        any = true;
      }
    }
    return any;
  }

  function update(dt, now) {
    // Bomb fuses tick down, then blow.
    for (const b of [...world.bodies]) {
      if (b.kind === 'bomb' && !b.dead && b.fuse !== undefined) {
        b.fuse -= dt;
        if (b.fuse <= 0) {
          b.dead = true;
          explode(world, b.x, b.y, 210, 1250, (x, y, r) => {
            fx.sparks(x, y, 34);
            fx.addShake(0.55);
            audio.boom();
          });
        }
      }
    }
    // Tower scoring: a block counts once it leaves the platform.
    if (state.challenge === 'tower' && view.platform) {
      const p = view.platform;
      for (const b of state.towerBlocks) {
        if (b.dead || b.scored) continue;
        const off = b.x < p.x - 12 || b.x > p.x + p.w + 12 || b.y > world.groundY + 40;
        if (off) {
          b.scored = true;
          state.towerDown++;
          addScore(10, b.x, Math.min(b.y, world.groundY - 30), '+10');
          audio.pop(300);
          if (state.towerDown >= state.towerTotal) {
            showBanner(`TOWER DOWN! ${state.towerDown}/${state.towerTotal} blocks — nice wrecking!`, 3);
            fx.confetti(world.width / 2, 220, 70);
            audio.win();
          }
        }
      }
    }
    // Target scoring: the golden crate inside the goal zone wins.
    if (state.challenge === 'target' && view.goalZone && state.targetCrate && !state.targetWon) {
      const g = state.targetCrate;
      const z = view.goalZone;
      if (!g.dead && g.x > z.x && g.x < z.x + z.w && g.y > z.y && g.y < z.y + z.h) {
        state.targetWon = true;
        addScore(50, g.x, g.y - 40, '+50 TARGET!');
        fx.confetti(g.x, g.y, 80);
        fx.addShake(0.3);
        showBanner('TARGET HIT! +50 — build a better ramp and do it again!', 3);
        audio.win();
      }
    }
    if (state.banner && now > state.bannerUntil) state.banner = '';
  }

  return {
    state,
    showBanner,
    addScore,
    clearChallenge,
    buildTowerChallenge,
    buildTargetChallenge,
    detonateBombs,
    update,
    setTool(id) {
      state.tool = id;
    },
    adjustSize(delta) {
      state.size = Math.max(0, Math.min(2, state.size + delta * 0.25));
    },
    onDown(x, y, mouse) {
      const tool = state.tool;
      if (tool === 'grab') {
        const b = pickBodyAt(world, x, y);
        if (b && !b.isStatic) mouse.body = b;
        return;
      }
      if (tool === 'erase') {
        const b = pickBodyAt(world, x, y);
        if (b && !b.isStatic) {
          b.dead = true;
          fx.dust(b.x, b.y, 8);
        }
        return;
      }
      if (tool === 'wreck') {
        placeWrecker(x);
        return;
      }
      const spawned = spawnForTool(tool, x, y);
      if (spawned) {
        mouse.body = spawned;
        fx.dust(x, y, 3);
      }
    },
    onUp(x, y, mouse, fling) {
      if (mouse.body && !mouse.body.dead && !mouse.body.isStatic && fling) {
        mouse.body.vx += fling.vx * 0.3;
        mouse.body.vy += fling.vy * 0.3;
      }
      mouse.body = null;
    },
  };
}
