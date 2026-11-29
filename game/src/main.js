// TUMBLEWORKS — a physics sandbox. Bootstrap, game loop, toolbar wiring,
// challenges, and the self-running scenes the screenshots are taken from.

import { createWorld, stepWorld, mulberry32 } from './physics.js';
import { createEffects } from './particles.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { drawScene } from './render.js';
import { TOOLS, createTools } from './tools.js';
import {
  spawnBall as mkBall, spawnCrate as mkCrate, spawnPlank as mkPlank,
  spawnWheel as mkWheel, spawnAnchor as mkAnchor, spawnBomb as mkBomb,
} from './shapes.js';

const WORLD_W = 1280;
const WORLD_H = 720;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

// Fit the 1280x720 game canvas into whatever space the stage has,
// preserving aspect ratio (real windows are rarely exactly 1280x720).
function fitCanvas() {
  const stage = document.getElementById('stage');
  const r = stage.getBoundingClientRect();
  const scale = Math.min(r.width / 1280, r.height / 720);
  const w = Math.floor(1280 * scale);
  const h = Math.floor(720 * scale);
  canvas.style.width = w + 'px';
  canvas.style.height = h + 'px';
  canvas.style.left = Math.floor((r.width - w) / 2) + 'px';
  canvas.style.top = Math.floor((r.height - h) / 2) + 'px';
}
window.addEventListener('resize', fitCanvas);
fitCanvas();
canvas.width = WORLD_W;
canvas.height = WORLD_H;

const world = createWorld(WORLD_W, WORLD_H);
const fx = createEffects();
const audio = createAudio();
const view = { platform: null, goalZone: null };
const scoreEl = document.getElementById('score');
const bestEl = document.getElementById('best');
const bannerEl = document.getElementById('banner');
const hintEl = document.getElementById('hint');

const tools = createTools(world, fx, audio, view, (score, best) => {
  scoreEl.textContent = `SCORE ${score}`;
  bestEl.textContent = `BEST ${best}`;
});

// --- toolbar -----------------------------------------------------------
const toolbarEl = document.getElementById('toolbar');
for (const t of TOOLS) {
  const btn = document.createElement('button');
  btn.className = 'tool' + (t.id === 'grab' ? ' active' : '');
  btn.dataset.tool = t.id;
  btn.title = `${t.name}  [${t.key}]`;
  btn.innerHTML = `<span class="ico">${t.icon}</span><span class="lbl">${t.name}</span><span class="key">${t.key}</span>`;
  btn.addEventListener('click', () => {
    audio.unlock();
    selectTool(t.id);
  });
  toolbarEl.appendChild(btn);
}

function selectTool(id) {
  tools.setTool(id);
  for (const b of toolbarEl.querySelectorAll('.tool')) {
    b.classList.toggle('active', b.dataset.tool === id);
  }
  hintEl.textContent = HINTS[id] || '';
}

const HINTS = {
  grab: 'Drag any part to move it — fling it to throw!',
  ball: 'Click to drop a bouncy ball. Scroll to change its size.',
  crate: 'Click to drop a wooden crate. Stack them high!',
  plank: 'Click to drop a plank. Bridge gaps, build roofs.',
  wheel: 'Click to drop a wheel. It loves to roll downhill.',
  anchor: 'Click to place a solid anchor block. It never moves.',
  bomb: 'Click to plant a bomb — it blows in 1.5 seconds!',
  wreck: 'Click to hang a wrecking ball from a crane.',
  erase: 'Click a part to remove it.',
};

// --- top bar -----------------------------------------------------------
const gravityLevels = [
  { label: '🌍 1.0×', mult: 1 },
  { label: '🌙 0.5×', mult: 0.5 },
  { label: '🪐 1.6×', mult: 1.6 },
];
let gravityIdx = 0;
let paused = false;

function wireButton(id, fn) {
  document.getElementById(id).addEventListener('click', () => {
    audio.unlock();
    fn();
  });
}

wireButton('btn-tower', () => tools.buildTowerChallenge(20261129));
wireButton('btn-target', () => tools.buildTargetChallenge(77));
wireButton('btn-bomb', () => {
  if (!tools.detonateBombs()) {
    tools.showBanner('No bombs planted — pick the Bomb tool and click somewhere!');
  }
});
wireButton('btn-gravity', () => {
  gravityIdx = (gravityIdx + 1) % gravityLevels.length;
  const g = gravityLevels[gravityIdx];
  world.gravity = 1500 * g.mult;
  document.getElementById('btn-gravity').textContent = g.label;
});
wireButton('btn-pause', () => {
  paused = !paused;
  document.getElementById('btn-pause').textContent = paused ? '▶️ Play' : '⏸️ Pause';
});
wireButton('btn-clear', () => {
  world.clearDynamic();
  tools.clearChallenge();
  tools.state.score = 0;
  scoreEl.textContent = 'SCORE 0';
  fx.particles.length = 0;
});
wireButton('btn-sound', () => {
  const muted = audio.toggleMute();
  document.getElementById('btn-sound').textContent = muted ? '🔇 Muted' : '🔊 Sound';
});

// --- input -------------------------------------------------------------
const mouse = createInput(canvas, {
  onDown(x, y) {
    audio.unlock();
    tools.onDown(x, y, mouse);
  },
  onMove() {},
  onUp(x, y, m, fling) {
    tools.onUp(x, y, m, fling);
  },
  onWheel(delta) {
    tools.adjustSize(delta);
  },
  onKey(key) {
    const tool = TOOLS.find((t) => t.key === key);
    if (tool) { selectTool(tool.id); return; }
    if (key === ' ') { tools.detonateBombs(); }
    if (key === 'c') { document.getElementById('btn-clear').click(); }
    if (key === 'p') { document.getElementById('btn-pause').click(); }
    if (key === 't') { tools.buildTowerChallenge(20261129); }
    if (key === 'g') { document.getElementById('btn-gravity').click(); }
  },
});

// --- game loop ---------------------------------------------------------
let lastTime = performance.now();
let acc = 0;
const STEP = 1 / 60;
let lastThud = 0;

function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  if (paused) {
    drawScene(ctx, world, fx, view, now / 1000);
    drawBanner(now);
    return;
  }
  acc += dt;
  while (acc >= STEP) {
    stepWorld(world, STEP, mouse);
    tools.update(STEP, now);
    acc -= STEP;
  }
  // Impact feedback: dust, sound, shake.
  for (const hit of world.impacts) {
    if (hit.speed > 500) fx.addShake(Math.min(0.4, (hit.speed - 500) / 1800));
    if (hit.speed > 300) fx.dust(hit.x, hit.y, 3);
    if (hit.speed > 320 && now - lastThud > 90) {
      lastThud = now;
      if (hit.speed > 700) audio.thud(hit.speed);
      else audio.pop(hit.speed);
    }
  }
  // Ball trails for fast balls.
  for (const b of world.bodies) {
    if (b.kind === 'ball') {
      const speed = Math.hypot(b.vx, b.vy);
      if (speed > 480) {
        b.trail.push([b.x, b.y]);
        if (b.trail.length > 12) b.trail.shift();
      } else if (b.trail.length > 0) {
        b.trail.shift();
      }
    }
  }
  fx.update(dt);
  drawScene(ctx, world, fx, view, now / 1000);
  drawBanner(now);
}

function drawBanner(now) {
  const text = tools.state.banner;
  if (text && now < tools.state.bannerUntil) {
    bannerEl.textContent = text;
    bannerEl.style.opacity = '1';
  } else {
    bannerEl.style.opacity = '0';
  }
}

// --- starter scene: a lived-in sandbox on first open -------------------
function starterScene() {
  const rnd = mulberry32(42);
  mkCrate(world, 620, world.groundY - 23, 46);
  mkCrate(world, 668, world.groundY - 23, 46);
  mkCrate(world, 644, world.groundY - 69, 46);
  mkPlank(world, 644, world.groundY - 100, (rnd() - 0.5) * 0.1);
  mkBall(world, 420, world.groundY - 120, 24);
  mkWheel(world, 880, world.groundY - 26, 26);
  mkWheel(world, 940, world.groundY - 26, 26);
  mkPlank(world, 910, world.groundY - 62, 0);
  mkAnchor(world, 1080, world.groundY - 17, 120, 34);
  mkCrate(world, 180, world.groundY - 23, 46);
  tools.showBanner('Pick a tool and build something — or try a challenge!', 4);
}

// --- screenshot scenes (driven by ?scene=, deterministic builds) -------
function runScene(name) {
  if (name === 'tower') {
    tools.buildTowerChallenge(20261129);
    // Pull the wrecking ball back, then let it fly at the tower.
    setTimeout(() => {
      const rope = world.constraints[0];
      if (!rope || !rope.body) return;
      const b = rope.body;
      b.x = rope.ax - 250;
      b.y = rope.ay + 130;
      b.vx = 420;
      b.vy = 0;
    }, 350);
  } else if (name === 'blast') {
    world.clearDynamic();
    tools.clearChallenge();
    const cx = 640;
    const gy = world.groundY;
    for (let row = 0; row < 3; row++) {
      const n = 4 - row;
      for (let i = 0; i < n; i++) {
        mkCrate(world, cx + (i - (n - 1) / 2) * 50, gy - 23 - row * 48, 46);
      }
    }
    mkBall(world, cx - 190, gy - 100, 22);
    mkWheel(world, cx + 210, gy - 26, 26);
    setTimeout(() => {
      const bomb = mkBomb(world, cx, gy - 90);
      bomb.fuse = 1.0;
    }, 400);
  } else if (name === 'bridge') {
    world.clearDynamic();
    tools.clearChallenge();
    mkAnchor(world, 300, world.groundY - 60, 90, 120);
    mkAnchor(world, 980, world.groundY - 60, 90, 120);
    mkPlank(world, 480, world.groundY - 132, 0.02);
    mkPlank(world, 640, world.groundY - 132, -0.02);
    mkPlank(world, 800, world.groundY - 132, 0.01);
    const w1 = mkWheel(world, 560, world.groundY - 170, 24);
    const w2 = mkWheel(world, 640, world.groundY - 170, 24);
    const deck = mkPlank(world, 600, world.groundY - 200, 0);
    deck.w = 130;
    const ball = mkBall(world, 200, world.groundY - 160, 22);
    ball.vx = 320;
    ball.vy = -60;
    void w1; void w2; void deck;
  } else if (name === 'play') {
    world.clearDynamic();
    tools.clearChallenge();
    const rnd = mulberry32(99);
    for (let i = 0; i < 14; i++) {
      const x = 120 + rnd() * 1040;
      const y = 120 + rnd() * 320;
      const pick = rnd();
      if (pick < 0.35) mkBall(world, x, y, 16 + rnd() * 14);
      else if (pick < 0.65) mkCrate(world, x, y, 38 + rnd() * 16);
      else if (pick < 0.85) mkPlank(world, x, y, (rnd() - 0.5) * 0.8);
      else mkWheel(world, x, y, 20 + rnd() * 10);
    }
    const ball = mkBall(world, 640, 140, 24);
    ball.vx = 260;
    ball.vy = 60;
    mkAnchor(world, 1080, world.groundY - 17, 120, 34);
  }
}

// --- boot --------------------------------------------------------------
const params = new URLSearchParams(location.search);
const scene = params.get('scene');
if (scene) runScene(scene);
else starterScene();
selectTool('grab');
requestAnimationFrame(frame);

// Test hooks for the headless play-test.
window.__tumbleworks = { world, tools, fx, view };
