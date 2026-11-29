// TUMBLEWORKS effects: impact dust, explosion sparks, floating score text
// and the screen shake that sells every hit.

export function createEffects() {
  return {
    particles: [],
    floaters: [],
    trauma: 0,
    addShake(amount) {
      this.trauma = Math.min(1, this.trauma + amount);
    },
    shakeOffset() {
      const t = this.trauma * this.trauma;
      return {
        x: (Math.random() * 2 - 1) * 14 * t,
        y: (Math.random() * 2 - 1) * 11 * t,
      };
    },
    burst(x, y, count, colors, speed, life, size, gravity = 900) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const v = speed * (0.3 + Math.random() * 0.7);
        this.particles.push({
          x, y,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v - speed * 0.25,
          life: life * (0.5 + Math.random() * 0.5),
          maxLife: life,
          size: size * (0.6 + Math.random() * 0.8),
          color: colors[(Math.random() * colors.length) | 0],
          gravity,
        });
      }
      if (this.particles.length > 420) this.particles.splice(0, this.particles.length - 420);
    },
    dust(x, y, count = 6) {
      this.burst(x, y, count, ['#d8c9a3', '#cbb98d', '#e8dcc0'], 120, 0.6, 5, 260);
    },
    sparks(x, y, count = 26) {
      this.burst(x, y, count, ['#ffd166', '#ff9f1c', '#fff3b0', '#ff6b35'], 520, 0.7, 4, 700);
    },
    confetti(x, y, count = 60) {
      this.burst(x, y, count, ['#ef476f', '#ffd166', '#06d6a0', '#118ab2', '#f78c6b'], 420, 1.4, 6, 500);
    },
    floater(x, y, text, color = '#ffffff') {
      this.floaters.push({ x, y, text, color, life: 1.1, maxLife: 1.1 });
    },
    update(dt) {
      this.trauma = Math.max(0, this.trauma - dt * 1.6);
      for (const p of this.particles) {
        p.vy += p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.985;
        p.life -= dt;
      }
      this.particles = this.particles.filter((p) => p.life > 0);
      for (const f of this.floaters) {
        f.y -= 46 * dt;
        f.life -= dt;
      }
      this.floaters = this.floaters.filter((f) => f.life > 0);
    },
  };
}
