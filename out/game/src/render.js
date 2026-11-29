// render.js — draws the yard: dusk sky, crane skyline, textured materials,
// ropes, the glowing goal zone and every body with weight and shine.
export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function drawBackground() {
    const g = ctx.createLinearGradient(0, 0, 0, 720);
    g.addColorStop(0, '#171c2b');
    g.addColorStop(0.55, '#2a2a3a');
    g.addColorStop(0.78, '#57402e');
    g.addColorStop(1, '#1d1f26');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1280, 720);
    // stars
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    for (let i = 0; i < 40; i++) {
      const x = (i * 373) % 1280, y = (i * 197) % 220;
      ctx.fillRect(x, y, 2, 2);
    }
    // distant skyline + cranes
    ctx.fillStyle = '#20242f';
    const skyline = [[0, 420, 90, 260], [100, 470, 70, 210], [190, 440, 110, 240], [980, 450, 120, 230], [1120, 480, 80, 200], [1210, 430, 70, 250]];
    for (const [x, y, w, h] of skyline) ctx.fillRect(x, y, w, 720 - y);
    ctx.strokeStyle = '#20242f';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(330, 680); ctx.lineTo(330, 300); ctx.lineTo(560, 300);
    ctx.moveTo(330, 300); ctx.lineTo(330, 360); ctx.lineTo(420, 300);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(700, 680); ctx.lineTo(700, 380); ctx.lineTo(900, 380);
    ctx.stroke();
    // moon
    ctx.fillStyle = '#f5e9c8';
    ctx.beginPath(); ctx.arc(1080, 110, 34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e2d3a4';
    ctx.beginPath(); ctx.arc(1068, 102, 8, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(1092, 122, 6, 0, Math.PI * 2); ctx.fill();
    // floor grid + hazard edge
    ctx.fillStyle = '#23272e';
    ctx.fillRect(0, 680, 1280, 40);
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= 1280; x += 64) {
      ctx.beginPath(); ctx.moveTo(x, 680); ctx.lineTo(x, 720); ctx.stroke();
    }
    ctx.fillStyle = '#f5b301';
    for (let x = 0; x < 1280; x += 48) {
      ctx.save();
      ctx.translate(x + 24, 682);
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-14, -4, 28, 8);
      ctx.restore();
    }
    ctx.fillStyle = '#23272e';
    for (let x = 24; x < 1280; x += 48) {
      ctx.save();
      ctx.translate(x + 24, 682);
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-14, -4, 28, 8);
      ctx.restore();
    }
  }

  function drawGoalZone(zone, now) {
    if (!zone) return;
    const pulse = 0.55 + 0.25 * Math.sin(now / 280);
    ctx.save();
    ctx.strokeStyle = `rgba(245,179,1,${pulse})`;
    ctx.lineWidth = 3;
    ctx.setLineDash([12, 8]);
    ctx.strokeRect(zone.x, zone.y, zone.w, zone.h);
    ctx.setLineDash([]);
    ctx.fillStyle = `rgba(245,179,1,${pulse * 0.14})`;
    ctx.fillRect(zone.x, zone.y, zone.w, zone.h);
    ctx.fillStyle = '#f5b301';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('★ GOAL ★', zone.x + zone.w / 2, zone.y + 30);
    ctx.restore();
  }

  function drawRopes(world) {
    ctx.save();
    ctx.strokeStyle = '#d8c9a3';
    ctx.lineWidth = 3;
    for (const r of world.ropes) {
      const ax = r.a ? r.a.x : r.ax, ay = r.a ? r.a.y : r.ay;
      const bx = r.b ? r.b.x : r.bx, by = r.b ? r.b.y : r.by;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      // a little sag in the middle
      const mx = (ax + bx) / 2, my = (ay + by) / 2 + 6;
      ctx.quadraticCurveTo(mx, my, bx, by);
      ctx.stroke();
    }
    ctx.restore();
  }

  function woodGrain(b) {
    ctx.strokeStyle = 'rgba(90,55,15,0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-b.w / 2 + 8, -3);
    ctx.lineTo(b.w / 2 - 8, -3);
    ctx.moveTo(-b.w / 2 + 8, 3);
    ctx.lineTo(b.w / 2 - 8, 3);
    ctx.stroke();
  }

  function metalRivets(b) {
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    const hw = b.w / 2 - 7, hh = b.h / 2 - 7;
    for (const [x, y] of [[-hw, -hh], [hw, -hh], [-hw, hh], [hw, hh]]) {
      ctx.beginPath(); ctx.arc(x, y, 2.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(-b.w / 2 + 4, -b.h / 2 + 4, b.w - 8, b.h - 8);
  }

  function drawBody(b) {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.angle);
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 4;
    if (b.shape === 'circle') {
      const grad = ctx.createRadialGradient(-b.r * 0.35, -b.r * 0.4, b.r * 0.1, 0, 0, b.r);
      grad.addColorStop(0, lighten(b.color, 0.45));
      grad.addColorStop(1, b.color);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowColor = 'transparent';
      if (b.kind === 'wheel') {
        ctx.fillStyle = '#4a4f58';
        ctx.beginPath(); ctx.arc(0, 0, b.r * 0.45, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#c8ccd2';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-b.r * 0.45, 0); ctx.lineTo(b.r * 0.45, 0);
        ctx.moveTo(0, -b.r * 0.45); ctx.lineTo(0, b.r * 0.45);
        ctx.stroke();
      } else if (b.kind === 'bomb') {
        ctx.fillStyle = '#3a3f47';
        ctx.beginPath(); ctx.arc(0, -b.r * 0.8, 5, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(0, -b.r * 0.9); ctx.quadraticCurveTo(8, -b.r * 1.4, 14, -b.r * 1.2); ctx.stroke();
        ctx.fillStyle = Math.floor(performance.now() / 120) % 2 ? '#ff9f1c' : '#ffe066';
        ctx.beginPath(); ctx.arc(14, -b.r * 1.2, 3.5, 0, Math.PI * 2); ctx.fill();
      } else if (b.kind === 'balloon') {
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.beginPath(); ctx.ellipse(-b.r * 0.3, -b.r * 0.35, b.r * 0.28, b.r * 0.18, -0.5, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#8a6d2f';
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(0, b.r * 0.9); ctx.lineTo(0, b.r * 1.5); ctx.stroke();
      } else if (b.kind === 'wreckball') {
        ctx.strokeStyle = 'rgba(255,255,255,0.25)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, b.r * 0.7, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, b.r * 0.4, 0, Math.PI * 2); ctx.stroke();
      } else {
        // rubber ball seam
        ctx.strokeStyle = 'rgba(255,255,255,0.5)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, b.r * 0.62, 0.4, 2.2); ctx.stroke();
      }
    } else {
      ctx.fillStyle = b.color;
      roundRect(-b.w / 2, -b.h / 2, b.w, b.h, 4);
      ctx.fill();
      ctx.shadowColor = 'transparent';
      if (b.material === 'wood') woodGrain(b);
      if (b.material === 'metal' || b.material === 'steel') metalRivets(b);
      if (b.kind === 'gold') {
        ctx.fillStyle = '#fff3c4';
        ctx.font = `bold ${Math.min(30, b.w * 0.5)}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('★', 0, 1);
        ctx.textBaseline = 'alphabetic';
      }
      if (b.kind === 'anchor') {
        ctx.fillStyle = '#c8ccd2';
        ctx.font = 'bold 15px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('⚓', 0, 1);
        ctx.textBaseline = 'alphabetic';
      }
    }
    ctx.restore();
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function lighten(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    const r = Math.min(255, ((n >> 16) & 255) + 255 * amt);
    const g = Math.min(255, ((n >> 8) & 255) + 255 * amt);
    const b = Math.min(255, (n & 255) + 255 * amt);
    return `rgb(${r | 0},${g | 0},${b | 0})`;
  }

  function draw(world, view, fx, now) {
    ctx.clearRect(0, 0, 1280, 720);
    const s = fx.shake;
    ctx.save();
    if (s > 0.3) ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
    drawBackground();
    drawGoalZone(view.goalZone, now);
    drawRopes(world);
    // ground bodies draw first, then the rest by id (stable order)
    const bodies = [...world.bodies].sort((a, b) => (a.kind === 'ground' ? -1 : 1) - (b.kind === 'ground' ? -1 : 1));
    for (const b of bodies) {
      if (b.kind === 'ground') continue; // floor is painted in the background
      drawBody(b);
    }
    fx.draw(ctx);
    ctx.restore();
  }

  return { draw };
}
