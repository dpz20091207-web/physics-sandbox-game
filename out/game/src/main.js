// main.js — WRECKYARD wiring: the loop, the toolbar, the top bar, the
// challenges, the impact feedback and the self-running screenshot scenes.
import { createWorld, stepWorld, addBody } from './engine.js';
import { createEffects } from './particles.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { createTools, TOOLS, mulberry32 } from './tools.js';
import { createRenderer } from './render.js';
import {
  spawnBall, spawnCrate, spawnPlank, spawnWheel, spawnBalloon,
  spawnBomb, spawnGoldCrate, spawnCrane, spawnGround, spawnPlatform, spawnTower,
} from './spawn.js';

window.addEventListener('error', (e) => {
  document.title = 'ERR:' + (e.message || 'unknown');
});

const WORLD_W = 1280;
const WORLD_H = 720;
const GROUND_Y = 680;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const scoreEl = document.getElementById('score');
const bestEl = document.getElementById('best');
const bannerEl = document.getElementById('banner');
const hintEl = document.getElementById('hint');

const world = createWorld(WORLD_W, WORLD_H);
const fx = createEffects();
const audio = createAudio();
const view = { platform: null, goalZone: null, ledges: null };
const tools = createTools(world, fx, audio, view, (score, best) => {
  scoreEl.textContent = 'SCORE ' + score;
  bestEl.textContent = 'BEST ' + best;
});
const render = createRenderer(canvas);

spawnGround(world, GROUND_Y);

// ---- toolbar -------------------------------------------------------------
let selectedTool = 'grab';
const toolbarEl = document.getElementById('toolbar');
for (const t of TOOLS) {
  const btn = document.createElement('button');
  btn.className = 'tool';
  btn.dataset.tool = t.id;
  btn.title = `${t.name} — ${t.tip}`;
  btn.innerHTML = `<span class="tool-icon">${t.icon}</span><span class="tool-name">${t.name}</span><span class="tool-key">${t.key}</span>`;
  btn.addEventListener('click', () => { selectTool(t.id); audio.unlock(); audio.click(); });
  toolbarEl.appendChild(btn);
}
function selectTool(id) {
  selectedTool = id;
  for (const b of toolbarEl.querySelectorAll('.tool')) {
    b.classList.toggle('active', b.dataset.tool === id);
  }
  const t = TOOLS.find((x) => x.id === id);
  hintEl.textContent = t ? `${t.name} — ${t.tip}` : '';
}
selectTool('grab');

// ---- top bar ---------------------------------------------------------------
const gravityLevels = [0.5, 1, 2];
let gravityIdx = 1;
let paused = false;

function wireButton(id, fn) {
  const el = document.getElementById(id);
  if (el) el.addEventListener('click', () => { audio.unlock(); fn(); });
}
wireButton('btn-tower', () => tools.buildTowerChallenge(20261129));
wireButton('btn-target', () => tools.buildTargetChallenge(77));
wireButton('btn-bridge', () => tools.buildBridgeChallenge(4242));
wireButton('btn-bomb', () => {
  const n = tools.detonateAll();
  if (n === 0) tools.say('No bombs on the field — place one with the Bomb tool');
});
wireButton('btn-gravity', () => {
  gravityIdx = (gravityIdx + 1) % gravityLevels.length;
  world.gravity = 1500 * gravityLevels[gravityIdx];
  document.getElementById('btn-gravity').textContent = `🌍 ${gravityLevels[gravityIdx].toFixed(1)}×`;
});
wireButton('btn-pause', () => {
  paused = !paused;
  document.getElementById('btn-pause').textContent = paused ? '▶️ Resume' : '⏸️ Pause';
});
wireButton('btn-sound', () => {
  const muted = audio.toggleMute();
  document.getElementById('btn-sound').textContent = muted ? '🔇 Muted' : '🔊 Sound';
});
wireButton('btn-clear', () => {
  tools.clearField();
  input.release();
  starterScene();
  tools.say('Yard cleared — fresh parts, fresh chaos');
});

// ---- pointer + keys --------------------------------------------------------
const input = createInput(canvas, {
  world,
  getTool: () => selectedTool,
  onPointerDown: () => audio.unlock(),
  onSpawnTool: (tool, x, y) => {
    const b = tools.spawnTool(tool, x, y);
    if (b) {
      fx.burst(x, y, { count: 6, color: '#9fb7d8', speed: 120, size: 3 });
      audio.click();
    }
    if (tool === 'crane') tools.say('🏗️ Crane up! The wrecking ball swings on its own');
  },
  onErase: (x, y) => tools.eraseAt(x, y),
  onKey: (key) => {
    const tool = TOOLS.find((t) => t.key === key);
    if (tool) { selectTool(tool.id); return; }
    if (key === 'g') document.getElementById('btn-gravity').click();
    if (key === 'p') document.getElementById('btn-pause').click();
    if (key === 'c') document.getElementById('btn-clear').click();
    if (key === ' ') tools.detonateAll();
    if (key === 'm') document.getElementById('btn-sound').click();
  },
});

// ---- impact feedback -------------------------------------------------------
function onHit(a, b, closing, x, y) {
  if (closing < 220) return;
  const metal = a.material === 'metal' || b.material === 'metal'
    || a.material === 'steel' || b.material === 'steel';
  audio.thud(closing, metal);
  if (closing > 420) {
    fx.burst(x, y, { count: 5, color: metal ? '#c8ccd2' : '#ffb347', speed: 200, size: 3 });
    if (closing > 650) fx.addShake(3);
  }
}

// ---- scenes ------------------------------------------------------------------
function starterScene() {
  const rnd = mulberry32(20261129);
  for (let i = 0; i < 4; i++) spawnCrate(world, 500 + i * 60, 654 - (i % 2) * 56, 52);
  spawnPlank(world, 560, 560, 0.05);
  spawnBall(world, 380, 620, 26);
  spawnBall(world, 900, 600, 20);
  spawnWheel(world, 760, 640, 30);
  spawnBalloon(world, 1050, 420);
  spawnCrane(world, 180, GROUND_Y);
  spawnPlatform(world, 1050, 560, 260);
  spawnTower(world, 1050, 551, rnd);
}

function shotScene(name) {
  if (name === 'tower') {
    tools.buildTowerChallenge(20261129);
    const ball = spawnBall(world, 150, 300, 30);
    ball.vx = 620; ball.vy = 60;
    return 150; // fast-forward steps: ball mid-flight, tower starting to fall
  }
  if (name === 'crane') {
    tools.clearField();
    for (let row = 0; row < 4; row++) {
      for (let i = 0; i < 3; i++) spawnCrate(world, 830 + i * 56, 654 - row * 56, 52);
    }
    spawnPlank(world, 886, 654 - 4 * 56 - 8, 0);
    const crane = spawnCrane(world, 300, GROUND_Y);
    crane.ball.vx = 420;
    tools.say('🏗️ WRECKING BALL — smash the wall!');
    return 165;
  }
  if (name === 'bridge') {
    tools.buildBridgeChallenge(4242);
    // the challenge ships two loose starter planks above the left ledge —
    // in a display shot they fall and smash the finished bridge, so take
    // them out before building it
    for (let i = world.bodies.length - 1; i >= 0; i--) {
      if (world.bodies[i].kind === 'plank') world.bodies.splice(i, 1);
    }
    // a finished bridge, mid-crossing: two crate piers in the gap, each
    // capped with a flat plank, carry three planks from ledge to ledge,
    // gold crate rolling across. Every piece rests on two supports at the
    // same height — a plank held up at one end only is a cantilever and
    // tips the moment anything touches it.
    // Built asleep, like the tower: frozen until the player disturbs it.
    const frozen = [];
    for (const px of [560, 720]) {
      for (const y of [654, 600, 546]) frozen.push(spawnCrate(world, px, y, 52));
      frozen.push(spawnPlank(world, px, 512, 0)); // flat cap, top at 504
    }
    frozen.push(spawnPlank(world, 490, 503, 0.01));
    frozen.push(spawnPlank(world, 640, 503, -0.01));
    frozen.push(spawnPlank(world, 790, 503, 0.01));
    frozen.push(spawnGoldCrate(world, 640, 471));
    // freeze the challenge's own gold crate too — this is a display shot
    for (const b of world.bodies) if (b.kind === 'gold') frozen.push(b);
    for (const b of frozen) { b.awake = false; b.sleep = 100; }
    spawnBall(world, 1100, 430, 22);
    return 90;
  }
  // free play
  tools.clearField();
  starterScene();
  spawnBomb(world, 700, 500);
  const ball = spawnBall(world, 250, 260, 28);
  ball.vx = 500; ball.vy = 120;
  return 150;
}

function fastForward(steps) {
  for (let i = 0; i < steps; i++) {
    input.springStep(1 / 60);
    stepWorld(world, 1 / 60, onHit);
    tools.update(1 / 60, performance.now());
    fx.update(1 / 60);
  }
}

// ---- main loop ----------------------------------------------------------------
const STEP = 1 / 60;
let last = performance.now();
let acc = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!paused) {
    acc += dt;
    let n = 0;
    while (acc >= STEP && n < 3) {
      input.springStep(STEP);
      stepWorld(world, STEP, onHit);
      tools.update(STEP, now);
      fx.update(STEP);
      acc -= STEP;
      n++;
    }
    if (n === 3) acc = 0;
  }
  drawBanner(now);
  render.draw(world, view, fx, now);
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

// ---- canvas fit ---------------------------------------------------------------
function fitCanvas() {
  const stage = document.getElementById('stage');
  const r = stage.getBoundingClientRect();
  const scale = Math.min(r.width / 1280, r.height / 720);
  const w = Math.floor(1280 * scale);
  const h = Math.floor(720 * scale);
  canvas.style.width = w + 'px';
  canvas.style.height = h + 'px';
}
window.addEventListener('resize', fitCanvas);

// ---- boot ----------------------------------------------------------------------
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) {
  const steps = shotScene(shot);
  fastForward(steps);
} else {
  starterScene();
  tools.say('👋 Welcome to WRECKYARD — grab a part, build something, break it');
}
scoreEl.textContent = 'SCORE 0';
bestEl.textContent = 'BEST ' + tools.state.best;
fitCanvas();
requestAnimationFrame(frame);
