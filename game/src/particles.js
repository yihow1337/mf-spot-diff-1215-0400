// A tiny particle system for the "find" celebration: confetti flecks and a ring spark.
//
// Each panel owns one field. On a correct find the field spawns a burst in scene coordinates, so it
// rides the same zoom/pan transform as the markers. Particles are pure visual sugar and carry no
// game state.

import { css, hsl } from './palette.js';

export class ParticleField {
  constructor() {
    this.parts = [];
    this.rings = [];
  }

  /** Confetti + an expanding ring at (x, y), tinted around `hue`. */
  burst(x, y, hue, strength = 1) {
    const n = Math.round(16 * strength);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.4;
      const speed = 60 + Math.random() * 130 * strength;
      this.parts.push({
        x, y,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed - 40,
        life: 0,
        max: 0.6 + Math.random() * 0.5,
        size: 2.5 + Math.random() * 3.5,
        hue: hue + (Math.random() * 60 - 30),
        spin: Math.random() * 6 - 3,
        rot: Math.random() * Math.PI,
      });
    }
    this.rings.push({ x, y, life: 0, max: 0.5, hue });
  }

  update(dt) {
    for (const p of this.parts) {
      p.life += dt;
      p.vy += 380 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.spin * dt;
    }
    this.parts = this.parts.filter((p) => p.life < p.max);
    for (const r of this.rings) r.life += dt;
    this.rings = this.rings.filter((r) => r.life < r.max);
  }

  draw(ctx) {
    for (const r of this.rings) {
      const t = r.life / r.max;
      ctx.save();
      ctx.globalAlpha = 1 - t;
      ctx.strokeStyle = css(hsl(r.hue, 80, 68));
      ctx.lineWidth = 3 * (1 - t) + 1;
      ctx.beginPath();
      ctx.arc(r.x, r.y, 10 + t * 42, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    for (const p of this.parts) {
      const t = p.life / p.max;
      ctx.save();
      ctx.globalAlpha = 1 - t * t;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = css(hsl(p.hue, 85, 62));
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 1.6);
      ctx.restore();
    }
  }

  get active() {
    return this.parts.length > 0 || this.rings.length > 0;
  }
}
