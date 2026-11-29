// TUMBLEWORKS renderer: sky, hills and ground, then every body with a
// material look, rope, particles, goal zone and floating score text.

export function drawScene(ctx, world, fx, view, time) {
  const W = world.width;
  const H = world.height;
  const shake = fx.shakeOffset();
  ctx.save();
  ctx.translate(shake.x, shake.y);

  // Sky.
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#7ec8e3');
  sky.addColorStop(0.55, '#a8d8ea');
  sky.addColorStop(1, '#fdeec9');
  ctx.fillStyle = sky;
  ctx.fillRect(-20, -20, W + 40, H + 40);

  // Sun with a soft glow.
  ctx.save();
  ctx.globalAlpha = 0.9;
  const glow = ctx.createRadialGradient(1120, 92, 8, 1120, 92, 90);
  glow.addColorStop(0, 'rgba(255, 236, 160, 0.95)');
  glow.addColorStop(1, 'rgba(255, 236, 160, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(1000, -20, 240, 220);
  ctx.fillStyle = '#ffdf6b';
  ctx.beginPath();
  ctx.arc(1120, 92, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Drifting clouds.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 4; i++) {
    const cx = ((i * 340 + time * 12) % (W + 260)) - 130;
    const cy = 56 + i * 34;
    cloud(ctx, cx, cy, 1 - (i % 2) * 0.25);
  }

  // Distant hills.
  ctx.fillStyle = '#8fbf7f';
  hill(ctx, W, H, 0, 430, 150, '#9ccb8d');
  hill(ctx, W, H, 320, 470, 190, '#86b874');

  // Goal zone, when a target challenge is running.
  if (view.goalZone) {
    const z = view.goalZone;
    ctx.save();
    ctx.fillStyle = 'rgba(6, 214, 160, 0.16)';
    ctx.strokeStyle = '#06d6a0';
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 8]);
    ctx.fillRect(z.x, z.y, z.w, z.h);
    ctx.strokeRect(z.x, z.y, z.w, z.h);
    ctx.setLineDash([]);
    ctx.fillStyle = '#059669';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('TARGET ZONE', z.x + z.w / 2, z.y - 10);
    ctx.restore();
  }

  // Ground: dirt with a grass cap.
  ctx.fillStyle = '#7a5230';
  ctx.fillRect(0, world.groundY + 22, W, H - world.groundY - 22);
  ctx.fillStyle = '#5d9b4a';
  ctx.fillRect(0, world.groundY, W, 24);
  ctx.fillStyle = '#6faf57';
  for (let x = 0; x < W; x += 46) {
    ctx.beginPath();
    ctx.moveTo(x, world.groundY);
    ctx.lineTo(x + 8, world.groundY - 9);
    ctx.lineTo(x + 16, world.groundY);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.fillRect(0, world.groundY + 22, W, 4);

  // Challenge platform.
  if (view.platform) {
    const p = view.platform;
    ctx.fillStyle = '#8a5a24';
    ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.fillStyle = '#a06a2e';
    ctx.fillRect(p.x, p.y, p.w, 6);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    for (let x = p.x + 14; x < p.x + p.w; x += 34) {
      ctx.fillRect(x, p.y + 8, 3, p.h - 10);
    }
  }

  // Wrecking-ball crane and rope.
  for (const rope of world.constraints) {
    const b = rope.body;
    if (!b || b.dead) continue;
    ctx.save();
    ctx.strokeStyle = '#3a3f4a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(rope.ax, rope.ay);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.fillStyle = '#f5c542';
    ctx.beginPath();
    ctx.arc(rope.ax, rope.ay, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3a3f4a';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
    // Crane arm.
    ctx.save();
    ctx.strokeStyle = '#e8a13c';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(rope.ax - 150, 0);
    ctx.lineTo(rope.ax, rope.ay);
    ctx.stroke();
    ctx.restore();
  }

  // Bodies.
  for (const b of world.bodies) {
    if (b.dead) continue;
    drawBody(ctx, b, time);
  }

  // Particles.
  for (const p of fx.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Floating score text.
  ctx.textAlign = 'center';
  for (const f of fx.floaters) {
    ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

function cloud(ctx, x, y, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.beginPath();
  ctx.arc(0, 0, 22, 0, Math.PI * 2);
  ctx.arc(24, -8, 26, 0, Math.PI * 2);
  ctx.arc(52, 0, 20, 0, Math.PI * 2);
  ctx.arc(26, 8, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function hill(ctx, W, H, off, base, amp, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 40) {
    const y = base - Math.sin((x + off) / 260) * amp * 0.4 - Math.sin((x + off) / 90) * 12;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();
}

function drawBody(ctx, b, time) {
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.angle);
  if (b.shape === 'circle') {
    drawCircleBody(ctx, b, time);
  } else {
    drawRectBody(ctx, b, time);
  }
  ctx.restore();
  // Motion trail for fast balls.
  if (b.kind === 'ball' && b.trail.length > 1) {
    ctx.save();
    ctx.strokeStyle = 'rgba(226,114,91,0.4)';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(b.trail[0][0], b.trail[0][1]);
    for (const [tx, ty] of b.trail) ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.restore();
  }
}

function drawCircleBody(ctx, b, time) {
  const r = b.r;
  const grad = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
  grad.addColorStop(0, b.accent || '#ffffff');
  grad.addColorStop(0.55, b.color);
  grad.addColorStop(1, shade(b.color, -28));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.stroke();
  if (b.kind === 'wheel') {
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * (r - 4), Math.sin(a) * (r - 4));
      ctx.stroke();
    }
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
    ctx.fill();
  }
  if (b.kind === 'bomb') {
    ctx.strokeStyle = '#f5c542';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.quadraticCurveTo(r * 0.5, -r * 1.5, r * 0.7, -r * 1.1);
    ctx.stroke();
    const flick = 3 + Math.sin(time * 18) * 2;
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(r * 0.7, -r * 1.1, flick, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.arc(-r * 0.35, -r * 0.4, r * 0.18, 0, Math.PI * 2);
    ctx.fill();
  }
  if (b.kind === 'heavy') {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.font = `bold ${Math.round(r * 0.7)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('2t', 0, 1);
  }
}

function drawRectBody(ctx, b) {
  const w = b.w;
  const h = b.h;
  ctx.fillStyle = b.color;
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.strokeRect(-w / 2, -h / 2, w, h);
  if (b.kind === 'crate') {
    ctx.strokeStyle = b.accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-w / 2 + 4, -h / 2 + 4);
    ctx.lineTo(w / 2 - 4, h / 2 - 4);
    ctx.moveTo(w / 2 - 4, -h / 2 + 4);
    ctx.lineTo(-w / 2 + 4, h / 2 - 4);
    ctx.stroke();
    ctx.fillStyle = b.accent;
    for (const [cx, cy] of [[-w / 2 + 7, -h / 2 + 7], [w / 2 - 7, -h / 2 + 7], [-w / 2 + 7, h / 2 - 7], [w / 2 - 7, h / 2 - 7]]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (b.kind === 'plank') {
    ctx.strokeStyle = 'rgba(138,90,36,0.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-w / 2 + 8, -2);
    ctx.lineTo(w / 2 - 8, -2);
    ctx.moveTo(-w / 2 + 8, 3);
    ctx.lineTo(w / 2 - 8, 3);
    ctx.stroke();
  }
  if (b.kind === 'anchor') {
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(-w / 2 + 6, -h / 2 + 5, w - 12, 5);
    ctx.fillStyle = '#374151';
    for (const cx of [-w / 2 + 12, w / 2 - 12]) {
      ctx.beginPath();
      ctx.arc(cx, 0, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (b.kind === 'gold') {
    ctx.fillStyle = '#fff3b0';
    ctx.font = `bold ${Math.round(h * 0.62)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('★', 0, 1);
  }
}

function shade(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amount));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amount));
  const bl = Math.max(0, Math.min(255, (n & 255) + amount));
  return `rgb(${r},${g},${bl})`;
}
