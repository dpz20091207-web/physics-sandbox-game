// tools.js — the build toolbar, the three scored challenges and the score.
// Tower Demolition, Bullseye and Bridge Gap: each is a scene the player
// builds against, with points for the result of their construction.
import { removeBody, applyExplosion, wakeNear } from './engine.js';
import {
  spawnBall, spawnCrate, spawnPlank, spawnWheel, spawnAnchor,
  spawnBomb, spawnBalloon, spawnGoldCrate, spawnCrane, spawnPlatform,
  spawnTower,
} from './spawn.js';

export const TOOLS = [
  { id: 'grab', key: '1', icon: '✋', name: 'Grab', tip: 'Drag parts — fling to throw' },
  { id: 'ball', key: '2', icon: '🔴', name: 'Ball', tip: 'Bouncy rubber ball' },
  { id: 'crate', key: '3', icon: '📦', name: 'Crate', tip: 'Steel crate, good for stacking' },
  { id: 'plank', key: '4', icon: '🪵', name: 'Plank', tip: 'Wood plank — bridge material' },
  { id: 'wheel', key: '5', icon: '🛞', name: 'Wheel', tip: 'Rolls away downhill' },
  { id: 'balloon', key: '6', icon: '🎈', name: 'Balloon', tip: 'Floats up — lift things with it' },
  { id: 'anchor', key: '7', icon: '⚓', name: 'Anchor', tip: 'A bolted block to build on' },
  { id: 'bomb', key: '8', icon: '💣', name: 'Bomb', tip: '3-second fuse, then boom' },
  { id: 'crane', key: '9', icon: '🏗️', name: 'Crane', tip: 'Wrecking-ball crane' },
  { id: 'erase', key: '0', icon: '🧽', name: 'Erase', tip: 'Click a part to remove it' },
];

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createTools(world, fx, audio, view, onScore) {
  const state = {
    challenge: null, // 'tower' | 'target' | 'bridge' | null
    towerBlocks: [],
    towerScored: new Set(),
    targetCrate: null,
    targetWon: false,
    banner: '',
    bannerUntil: 0,
    score: 0,
    best: Number(localStorage.getItem('wreckyard-best') || 0),
  };

  function say(text, ms = 2600) {
    state.banner = text;
    state.bannerUntil = performance.now() + ms;
  }

  function addScore(n, x, y, label) {
    state.score += n;
    if (state.score > state.best) {
      state.best = state.score;
      localStorage.setItem('wreckyard-best', String(state.best));
    }
    if (x !== undefined) fx.floatText(x, y, `+${n}${label ? ' ' + label : ''}`);
    onScore(state.score, state.best);
  }

  function clearField() {
    for (const b of [...world.bodies]) {
      if (b.kind !== 'ground') removeBody(world, b);
    }
    world.ropes.length = 0;
    view.platform = null;
    view.goalZone = null;
    view.ledges = null;
    state.challenge = null;
    state.towerBlocks = [];
    state.towerScored.clear();
    state.targetCrate = null;
    state.targetWon = false;
  }

  function clearChallenge() {
    state.challenge = null;
    state.towerBlocks = [];
    state.towerScored.clear();
    state.targetCrate = null;
    state.targetWon = false;
    view.platform = null;
    view.goalZone = null;
    view.ledges = null;
  }

  // --- Challenge 1: Tower Demolition -------------------------------------
  function buildTowerChallenge(seed = 20261129) {
    clearField();
    state.challenge = 'tower';
    const rnd = mulberry32(seed);
    const platform = spawnPlatform(world, 640, 560, 420);
    view.platform = platform;
    // platform top is 551 (centre 560, 18 thick): the tower stands on it
    state.towerBlocks = spawnTower(world, 640, 551, rnd);
    spawnCrane(world, 180, 680);
    say('🏰 TOWER DEMOLITION — knock every block off the platform!');
  }

  // --- Challenge 2: Bullseye ---------------------------------------------
  function buildTargetChallenge(seed = 77) {
    clearField();
    state.challenge = 'target';
    const rnd = mulberry32(seed);
    // a wall of crates guarding the gold crate
    for (let row = 0; row < 3; row++) {
      for (let i = 0; i < 3; i++) {
        spawnCrate(world, 880 + i * 56, 654 - row * 56, 52);
      }
    }
    state.targetCrate = spawnGoldCrate(world, 880, 654 - 3 * 56 - 30);
    view.goalZone = { x: 190, y: 560, w: 150, h: 120 };
    spawnCrane(world, 1120, 680);
    say('🎯 BULLSEYE — land the gold crate inside the glowing zone!');
  }

  // --- Challenge 3: Bridge Gap --------------------------------------------
  function buildBridgeChallenge(seed = 4242) {
    clearField();
    state.challenge = 'bridge';
    const rnd = mulberry32(seed);
    const left = spawnPlatform(world, 240, 520, 360);
    const right = spawnPlatform(world, 1040, 520, 360);
    view.ledges = { left, right };
    state.targetCrate = spawnGoldCrate(world, 240, 483);
    view.goalZone = { x: 960, y: 400, w: 160, h: 120 };
    // a few loose planks to start with
    spawnPlank(world, 240, 420, 0.1);
    spawnPlank(world, 330, 400, -0.12);
    say('🌉 BRIDGE GAP — span the gap and roll the gold crate across!');
  }

  function spawnTool(toolId, x, y) {
    const gy = 680;
    switch (toolId) {
      case 'ball': return spawnBall(world, x, y);
      case 'crate': return spawnCrate(world, x, y);
      case 'plank': return spawnPlank(world, x, y, (Math.random() - 0.5) * 0.2);
      case 'wheel': return spawnWheel(world, x, y);
      case 'balloon': return spawnBalloon(world, x, y);
      case 'anchor': return spawnAnchor(world, x, Math.min(y, gy - 12));
      case 'bomb': {
        const b = spawnBomb(world, x, y);
        audio.pop();
        return b;
      }
      case 'crane': return spawnCrane(world, x, gy);
      default: return null;
    }
  }

  function eraseAt(x, y) {
    for (let i = world.bodies.length - 1; i >= 0; i--) {
      const b = world.bodies[i];
      if (b.kind === 'ground' || b.kind === 'platform' || b.fixed) continue;
      const hit = b.shape === 'circle'
        ? Math.hypot(x - b.x, y - b.y) <= b.r + 2
        : (() => {
          const c = Math.cos(-b.angle), s = Math.sin(-b.angle);
          const lx = (x - b.x) * c - (y - b.y) * s;
          const ly = (x - b.x) * s + (y - b.y) * c;
          return Math.abs(lx) <= b.w / 2 && Math.abs(ly) <= b.h / 2;
        })();
      if (hit) {
        fx.burst(b.x, b.y, { count: 10, color: '#9aa3ad', speed: 160 });
        removeBody(world, b);
        wakeNear(world, b.x, b.y); // anything resting on it must notice
        audio.pop();
        return true;
      }
    }
    return false;
  }

  function detonateAll() {
    const bombs = world.bodies.filter((b) => b.kind === 'bomb');
    if (!bombs.length) return 0;
    for (const b of bombs) explodeBomb(b);
    return bombs.length;
  }

  function explodeBomb(b) {
    const x = b.x, y = b.y;
    removeBody(world, b);
    applyExplosion(world, x, y, 240, 950);
    fx.burst(x, y, { count: 26, color: '#ff9f1c', speed: 420, size: 7 });
    fx.burst(x, y, { count: 12, color: '#ffea00', speed: 300, size: 4 });
    fx.smoke(x, y, 10);
    fx.ring(x, y, 200);
    fx.addShake(13);
    audio.boom();
  }

  // Called every frame: bomb fuses and challenge scoring.
  function update(dt, now) {
    for (const b of [...world.bodies]) {
      if (b.kind === 'bomb' && b.fuse !== undefined) {
        b.fuse -= dt;
        if (Math.random() < 0.3) {
          fx.burst(b.x + 14, b.y - 20, { count: 1, color: '#ffd166', speed: 90, size: 3 });
        }
        if (b.fuse <= 0) explodeBomb(b);
      }
      if (b.kind === 'balloon' && b.y < 40) {
        // balloons pop at the ceiling
        fx.burst(b.x, b.y, { count: 12, color: '#f2b705', speed: 200 });
        removeBody(world, b);
        audio.pop();
      }
    }
    if (state.challenge === 'tower' && view.platform) {
      const top = view.platform.y - 9;
      let off = 0;
      for (const b of state.towerBlocks) {
        if (state.towerScored.has(b.id)) { off++; continue; }
        const onPlatform = b.y < top + 60 && Math.abs(b.x - view.platform.x) < 230;
        if (!onPlatform) {
          state.towerScored.add(b.id);
          off++;
          addScore(10, b.x, b.y, 'OFF!');
          audio.click();
        }
      }
      if (off === state.towerBlocks.length && state.towerBlocks.length > 0) {
        addScore(100, 640, 300, 'TOWER DOWN!');
        say('🏆 TOWER DOWN! +100 — build another or take the next challenge');
        audio.chime();
        state.challenge = null;
      }
    }
    if ((state.challenge === 'target' || state.challenge === 'bridge')
      && view.goalZone && state.targetCrate && !state.targetWon) {
      const z = view.goalZone, c = state.targetCrate;
      const inside = c.x > z.x && c.x < z.x + z.w && c.y > z.y && c.y < z.y + z.h;
      const slow = Math.hypot(c.vx, c.vy) < 90;
      if (inside && slow) {
        state.targetWon = true;
        const pts = state.challenge === 'bridge' ? 200 : 250;
        addScore(pts, c.x, c.y - 40, state.challenge === 'bridge' ? 'BRIDGED!' : 'BULLSEYE!');
        say(state.challenge === 'bridge'
          ? '🏆 BRIDGED! The gold crate made it across. +200'
          : '🏆 BULLSEYE! Gold crate in the zone. +250');
        audio.chime();
        fx.burst(c.x, c.y, { count: 30, color: '#ffd166', speed: 320 });
        state.challenge = null;
      }
    }
  }

  return {
    state, TOOLS,
    say, addScore,
    clearField, clearChallenge,
    buildTowerChallenge, buildTargetChallenge, buildBridgeChallenge,
    spawnTool, eraseAt, detonateAll, explodeBomb, update,
  };
}
