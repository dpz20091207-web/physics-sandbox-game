// particles.js — debris chips, sparks, smoke and shockwave rings.
// Pure visual feedback: nothing here touches the physics.
export function createEffects() {
  const parts = [];
  const rings = [];
  const floats = []; // floating score text
  let shake = 0;

  function burst(x, y, opts = {}) {
    const n = opts.count ?? 14;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (opts.speed ?? 260) * (0.3 + Math.random() * 0.9);
      parts.push({
        x, y,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (opts.up ?? 60),
        life: 0.5 + Math.random() * 0.6, age: 0,
        size: 2 + Math.random() * (opts.size ?? 5),
        color: opts.color ?? '#ffb347',
        gravity: opts.gravity ?? 900,
        shape: opts.shape ?? 'chip',
      });
    }
  }

  function smoke(x, y, n = 8) {
    for (let i = 0; i < n; i++) {
      parts.push({
        x: x + (Math.random() - 0.5) * 30, y: y + (Math.random() - 0.5) * 20,
        vx: (Math.random() - 0.5) * 60, vy: -40 - Math.random() * 60,
        life: 0.9 + Math.random() * 0.7, age: 0,
        size: 10 + Math.random() * 16, color: '#9aa3ad',
        gravity: -60, shape: 'smoke',
      });
    }
  }

  function ring(x, y, maxR = 160) {
    rings.push({ x, y, r: 8, maxR, age: 0, life: 0.45 });
  }

  function floatText(x, y, text, color = '#ffd166') {
    floats.push({ x, y, text, color, age: 0, life: 1.1 });
  }

  function addShake(amount) {
    shake = Math.min(18, shake + amount);
  }

  function update(dt) {
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.age += dt;
      if (p.age >= p.life) { parts.splice(i, 1); continue; }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i];
      r.age += dt;
      r.r = 8 + (r.maxR - 8) * (r.age / r.life);
      if (r.age >= r.life) rings.splice(i, 1);
    }
    for (let i = floats.length - 1; i >= 0; i--) {
      const f = floats[i];
      f.age += dt;
      f.y -= 34 * dt;
      if (f.age >= f.life) floats.splice(i, 1);
    }
    shake = Math.max(0, shake - 26 * dt);
  }

  function draw(ctx) {
    for (const p of parts) {
      const t = 1 - p.age / p.life;
      if (p.shape === 'smoke') {
        ctx.globalAlpha = t * 0.35;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1 + p.age), 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.globalAlpha = t;
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size * 0.7);
      }
    }
    ctx.globalAlpha = 1;
    for (const r of rings) {
      const t = 1 - r.age / r.life;
      ctx.globalAlpha = t * 0.8;
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 4 * t + 1;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    for (const f of floats) {
      const t = 1 - f.age / f.life;
      ctx.globalAlpha = Math.min(1, t * 2);
      ctx.fillStyle = f.color;
      ctx.font = 'bold 22px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  return { burst, smoke, ring, floatText, addShake, update, draw, get shake() { return shake; } };
}
