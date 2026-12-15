// The five levels, each a builder that turns a seeded RNG + palette into one illustrated scene.
//
// A scene is { key, name, sky:[topColour, bottomColour], backdrop(ctx), items[] }. `backdrop`
// paints the gradient and fixed structure (ground, shelves, glass, caustics); `items` are the
// themed objects, and only those flagged `diffable` can become a spot-the-difference target. The
// differ module (differ.js) consumes `items`; the renderer (render.js) draws backdrop then items.

import { MOTIFS } from './motifs.js';
import { hsl, css, lighten, darken, INK } from './palette.js';

export const SCENE_W = 540;
export const SCENE_H = 624;

let uid = 0;
/** Create one item with sensible defaults; `opts` overrides any field. */
function mk(m, x, y, opts = {}) {
  return {
    id: uid++,
    m,
    x,
    y,
    s: 1,
    rot: 0,
    flip: 1,
    variant: 0,
    fill: hsl(0, 0, 70),
    fill2: hsl(0, 0, 40),
    r: 34,
    diffable: true,
    ...opts,
  };
}

function gradientBackdrop(sky) {
  return (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, SCENE_H);
    g.addColorStop(0, css(sky[0]));
    g.addColorStop(1, css(sky[1]));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, SCENE_W, SCENE_H);
  };
}

// ---- Level 1 · Lantern Market -------------------------------------------------------------
function market(rng, pal) {
  const items = [];
  const stars = Array.from({ length: 26 }, () => ({
    x: rng.range(10, SCENE_W - 10),
    y: rng.range(10, 220),
    r: rng.range(0.7, 2),
  }));
  const backdrop = (ctx) => {
    gradientBackdrop(pal.sky)(ctx);
    ctx.fillStyle = css(hsl(0, 0, 100, 0.8));
    for (const s of stars) {
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    // cobbled ground
    ctx.fillStyle = css(darken(pal.sky[1], 6));
    ctx.fillRect(0, SCENE_H - 86, SCENE_W, 86);
    ctx.strokeStyle = css(hsl(0, 0, 0, 0.18));
    ctx.lineWidth = 1;
    for (let gx = 0; gx < SCENE_W; gx += 36) {
      ctx.beginPath();
      ctx.moveTo(gx + 18, SCENE_H - 86);
      ctx.lineTo(gx, SCENE_H);
      ctx.stroke();
    }
    // stall awnings
    for (let i = 0; i < 3; i++) {
      const sx = 40 + i * 180;
      ctx.fillStyle = css(darken(pal.objects[i % pal.objects.length], 8));
      ctx.fillRect(sx, SCENE_H - 150, 150, 18);
      for (let k = 0; k < 6; k++) {
        ctx.fillStyle = css(k % 2 ? hsl(0, 0, 96) : pal.objects[i % pal.objects.length]);
        ctx.beginPath();
        ctx.moveTo(sx + k * 25, SCENE_H - 132);
        ctx.lineTo(sx + k * 25 + 25, SCENE_H - 132);
        ctx.lineTo(sx + k * 25 + 12.5, SCENE_H - 118);
        ctx.closePath();
        ctx.fill();
      }
    }
  };

  items.push(mk('moon', 448, 72, { s: 1.1, fill: hsl(48, 60, 86), fill2: pal.sky[0], r: 40 }));
  // bunting across the top
  for (let i = 0; i < 2; i++) {
    items.push(mk('bunting', 150 + i * 240, 150, {
      s: 1.1, fill: pal.objects[0], fill2: pal.objects[3], r: 46, diffable: i === 1,
    }));
  }
  // lanterns in a loose grid
  const cols = [70, 165, 270, 375, 470];
  const rows = [240, 330];
  let ci = 0;
  for (const ry of rows) {
    for (const cx of cols) {
      if (rng.chance(0.14)) { ci++; continue; }
      items.push(mk('lantern', cx + rng.range(-8, 8), ry + rng.range(-10, 10), {
        s: rng.range(0.82, 1.08),
        fill: pal.objects[ci % pal.objects.length],
        fill2: pal.accent,
        variant: rng.int(0, 1),
        r: 36,
      }));
      ci++;
    }
  }
  // balloons tied at a stall
  for (let i = 0; i < 3; i++) {
    items.push(mk('balloon', 95 + i * 26, SCENE_H - 180 - i * 10, {
      s: rng.range(0.9, 1.1), fill: pal.objects[(i + 2) % pal.objects.length], fill2: pal.accent, r: 24,
    }));
  }
  // jars / goods on the middle stall
  for (let i = 0; i < 3; i++) {
    items.push(mk('jar', 300 + i * 48, SCENE_H - 118, {
      s: 0.7, fill: pal.objects[(i + 1) % pal.objects.length], fill2: pal.accent, variant: rng.int(0, 2), r: 24,
    }));
  }
  items.push(mk('cat', 150, SCENE_H - 112, { s: 0.9, fill: hsl(28, 30, 30), variant: rng.int(0, 1), r: 30 }));
  return { key: 'market', name: 'Lantern Market', sky: pal.sky, backdrop, items };
}

// ---- Level 2 · Tide Pool ------------------------------------------------------------------
function tide(rng, pal) {
  const items = [];
  const rays = Array.from({ length: 5 }, (_, i) => ({ x: 60 + i * 110 + rng.range(-20, 20), w: rng.range(26, 54) }));
  const bubbles = Array.from({ length: 14 }, () => ({ x: rng.range(20, SCENE_W - 20), y: rng.range(40, SCENE_H - 120), r: rng.range(3, 7) }));
  const backdrop = (ctx) => {
    gradientBackdrop(pal.sky)(ctx);
    // light shafts
    ctx.save();
    ctx.globalAlpha = 0.12;
    ctx.fillStyle = css(hsl(190, 90, 90));
    for (const r of rays) {
      ctx.beginPath();
      ctx.moveTo(r.x, 0);
      ctx.lineTo(r.x + r.w, 0);
      ctx.lineTo(r.x + r.w * 2.4, SCENE_H);
      ctx.lineTo(r.x + r.w * 1.4, SCENE_H);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    // sandy floor
    ctx.fillStyle = css(hsl(44, 56, 70));
    ctx.beginPath();
    ctx.moveTo(0, SCENE_H);
    ctx.lineTo(0, SCENE_H - 70);
    ctx.quadraticCurveTo(SCENE_W / 2, SCENE_H - 110, SCENE_W, SCENE_H - 64);
    ctx.lineTo(SCENE_W, SCENE_H);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = css(hsl(0, 0, 100, 0.5));
    for (const b of bubbles) {
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.strokeStyle = css(hsl(190, 60, 92, 0.5));
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
  };

  // sea floor life
  for (let i = 0; i < 4; i++) {
    items.push(mk('pebble', 60 + i * 140 + rng.range(-20, 20), SCENE_H - 54, {
      s: rng.range(0.8, 1.2), fill: hsl(210, 16, rng.range(44, 60)), r: 26, diffable: i % 2 === 0,
    }));
  }
  for (let i = 0; i < 3; i++) {
    items.push(mk('coral', 70 + i * 190, SCENE_H - 86, {
      s: rng.range(0.9, 1.15), fill: pal.objects[i % pal.objects.length], variant: rng.int(0, 2), r: 36,
    }));
  }
  for (let i = 0; i < 4; i++) {
    items.push(mk('seaweed', 120 + i * 110, SCENE_H - 78, {
      s: rng.range(0.9, 1.3), fill: hsl(150, 56, rng.range(40, 54)), variant: rng.int(0, 1), r: 30, diffable: i % 2 === 1,
    }));
  }
  // fish shoal
  const fishRows = [150, 250, 360];
  let fi = 0;
  for (const fy of fishRows) {
    const n = rng.int(2, 3);
    for (let i = 0; i < n; i++) {
      const flip = rng.chance(0.5) ? 1 : -1;
      items.push(mk('fish', 90 + i * 150 + rng.range(-20, 20), fy + rng.range(-16, 16), {
        s: rng.range(0.78, 1.1), flip, fill: pal.objects[fi % pal.objects.length], variant: rng.int(0, 1), r: 36,
      }));
      fi++;
    }
  }
  items.push(mk('star', 420, SCENE_H - 70, { s: 1.4, fill: hsl(16, 80, 60), variant: 1, r: 30 }));
  items.push(mk('shell', 250, SCENE_H - 60, { s: 0.9, fill: hsl(330, 50, 80), r: 26 }));
  return { key: 'tide', name: 'Tide Pool', sky: pal.sky, backdrop, items };
}

// ---- Level 3 · Glass Garden ---------------------------------------------------------------
function greenhouse(rng, pal) {
  const items = [];
  const shelfY = [SCENE_H - 300, SCENE_H - 150];
  const backdrop = (ctx) => {
    gradientBackdrop(pal.sky)(ctx);
    // glass panes
    ctx.strokeStyle = css(hsl(180, 20, 100, 0.18));
    ctx.lineWidth = 2;
    for (let x = 60; x < SCENE_W; x += 90) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, SCENE_H); ctx.stroke();
    }
    for (let y = 70; y < SCENE_H; y += 110) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(SCENE_W, y); ctx.stroke();
    }
    // roof beams
    ctx.strokeStyle = css(hsl(28, 30, 40, 0.4));
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(0, 40); ctx.lineTo(SCENE_W / 2, 6); ctx.lineTo(SCENE_W, 40); ctx.stroke();
    // wooden shelves
    for (const y of shelfY) {
      ctx.fillStyle = css(hsl(28, 44, 36));
      ctx.fillRect(16, y, SCENE_W - 32, 14);
      ctx.fillStyle = css(darken(hsl(28, 44, 36), 10));
      ctx.fillRect(16, y + 14, SCENE_W - 32, 5);
    }
  };

  // hanging vines from the roof
  for (let i = 0; i < 4; i++) {
    items.push(mk('vine', 70 + i * 130, 70, {
      s: rng.range(0.9, 1.2), fill: hsl(128, 46, 42), fill2: hsl(96, 40, 34), variant: rng.int(0, 2), r: 30, diffable: i !== 1,
    }));
  }
  // pots on shelves
  const potColors = [pal.objects[2], pal.objects[3], pal.objects[4], pal.objects[5] || pal.objects[1]];
  for (let s = 0; s < 2; s++) {
    const y = shelfY[s] - 2;
    for (let i = 0; i < 4; i++) {
      const x = 70 + i * 128 + rng.range(-10, 10);
      const useFlower = rng.chance(0.4);
      items.push(mk(useFlower ? 'flower' : 'plantPot', x, useFlower ? y - 24 : y - 24, {
        s: rng.range(0.9, 1.15),
        fill: useFlower ? potColors[i % potColors.length] : hsl(132, 46, rng.range(40, 50)),
        fill2: useFlower ? hsl(44, 90, 62) : hsl(14, 60, 50),
        variant: rng.int(0, 2),
        r: 34,
      }));
    }
  }
  items.push(mk('wateringCan', 420, SCENE_H - 118, { s: 1, fill: pal.accent, fill2: hsl(0, 0, 90), r: 34 }));
  items.push(mk('mushroom', 90, SCENE_H - 100, { s: 0.9, fill: hsl(10, 74, 58), fill2: hsl(40, 30, 88), variant: rng.int(0, 2), r: 28 }));
  return { key: 'greenhouse', name: 'Glass Garden', sky: pal.sky, backdrop, items };
}

// ---- Level 4 · Dusk Rooftops --------------------------------------------------------------
function rooftops(rng, pal) {
  const items = [];
  const clouds = Array.from({ length: 3 }, (_, i) => ({ x: 80 + i * 180 + rng.range(-30, 30), y: 70 + rng.range(-20, 30) }));
  const backdrop = (ctx) => {
    gradientBackdrop(pal.sky)(ctx);
    // low sun
    ctx.fillStyle = css(hsl(46, 96, 78, 0.85));
    ctx.beginPath(); ctx.arc(120, 140, 44, 0, Math.PI * 2); ctx.fill();
    // ground / street
    ctx.fillStyle = css(darken(pal.sky[1], 18));
    ctx.fillRect(0, SCENE_H - 60, SCENE_W, 60);
  };
  for (const c of clouds) {
    items.push(mk('cloud', c.x, c.y, { s: rng.range(0.8, 1.1), fill: hsl(32, 60, 92, 0.9), r: 30, diffable: false }));
  }
  // row of houses along the bottom
  const hx = [70, 180, 300, 420, 510];
  for (let i = 0; i < hx.length; i++) {
    items.push(mk('house', hx[i], SCENE_H - 150 + rng.range(-6, 6), {
      s: rng.range(0.92, 1.12),
      fill: pal.objects[i % pal.objects.length],
      fill2: darken(pal.objects[(i + 2) % pal.objects.length], 6),
      variant: rng.int(0, 1),
      r: 44,
    }));
  }
  // chimneys w/ smoke on two houses
  items.push(mk('chimneySmoke', 92, SCENE_H - 210, { s: 0.9, fill: hsl(0, 0, 86, 0.8), r: 24, diffable: true }));
  items.push(mk('chimneySmoke', 300, SCENE_H - 214, { s: 1, fill: hsl(0, 0, 86, 0.8), r: 24, diffable: false }));
  // birds in the sky
  for (let i = 0; i < 4; i++) {
    items.push(mk('bird', 200 + i * 80 + rng.range(-20, 20), 180 + rng.range(-40, 40), {
      s: rng.range(0.7, 1), flip: rng.chance(0.5) ? 1 : -1,
      fill: pal.objects[5], fill2: pal.accent, variant: rng.int(0, 1), r: 28,
    }));
  }
  items.push(mk('cat', 468, SCENE_H - 184, { s: 0.85, fill: hsl(28, 40, 28), variant: rng.int(0, 1), r: 30 }));
  items.push(mk('window', 180, SCENE_H - 120, { s: 0.7, fill: hsl(44, 90, 72), fill2: hsl(24, 40, 36), r: 26, diffable: true }));
  return { key: 'rooftops', name: 'Dusk Rooftops', sky: pal.sky, backdrop, items };
}

// ---- Level 5 · Curio Cabinet --------------------------------------------------------------
function cabinet(rng, pal) {
  const items = [];
  const shelves = [150, 300, 450];
  const backdrop = (ctx) => {
    gradientBackdrop(pal.sky)(ctx);
    // wood grain back
    ctx.strokeStyle = css(hsl(26, 40, 20, 0.5));
    ctx.lineWidth = 2;
    for (let y = 20; y < SCENE_H; y += 26) {
      ctx.beginPath();
      ctx.moveTo(0, y + Math.sin(y) * 3);
      ctx.quadraticCurveTo(SCENE_W / 2, y + 6, SCENE_W, y + Math.cos(y) * 3);
      ctx.stroke();
    }
    // shelf planks + frame
    ctx.fillStyle = css(hsl(28, 46, 30));
    for (const y of shelves) ctx.fillRect(10, y, SCENE_W - 20, 16);
    ctx.lineWidth = 12;
    ctx.strokeStyle = css(hsl(28, 46, 26));
    ctx.strokeRect(6, 20, SCENE_W - 12, SCENE_H - 40);
  };

  const curios = ['bottle', 'crystal', 'gear', 'jar', 'book', 'clock'];
  for (let s = 0; s < shelves.length; s++) {
    const y = shelves[s] - 4;
    const n = 5;
    for (let i = 0; i < n; i++) {
      const x = 56 + i * 106 + rng.range(-8, 8);
      const kind = rng.pick(curios);
      const c = pal.objects[(i + s) % pal.objects.length];
      items.push(mk(kind, x, y - 24, {
        s: rng.range(0.82, 1.05),
        fill: c,
        fill2: pal.accent,
        variant: rng.int(0, 5),
        r: 32,
      }));
    }
  }
  // a couple of books lie flat as accents (non-diffable)
  return { key: 'cabinet', name: 'Curio Cabinet', sky: pal.sky, backdrop, items };
}

export const SCENE_BUILDERS = [market, tide, greenhouse, rooftops, cabinet];

/** Build the scene for a level index using the matching palette and a seeded RNG. */
export function buildScene(levelIndex, rng, palette) {
  uid = 0;
  const builder = SCENE_BUILDERS[levelIndex % SCENE_BUILDERS.length];
  return builder(rng, palette);
}
