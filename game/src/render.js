// Rendering: rasterise a scene once, then paint the live overlays every frame.
//
// A scene's artwork never changes during a level, so each panel's items are drawn once onto an
// offscreen canvas and blitted. Only the overlays — found-difference markers, the hint ring, the
// keyboard crosshair and wrong-click flashes — are redrawn each frame, which keeps the loop cheap
// and lets the markers pulse smoothly.

import { MOTIFS } from './motifs.js';
import { css, hsl } from './palette.js';
import { SCENE_W, SCENE_H } from './scenes.js';

// Floating / sky motifs cast no contact shadow (a disc behind them looks like a dark halo).
const NO_SHADOW = new Set(['moon', 'cloud', 'star', 'bunting', 'bird', 'bubble']);

/** Draw one item in its own transformed space. */
function drawItem(ctx, item) {
  ctx.save();
  ctx.translate(item.x, item.y);
  if (item.rot) ctx.rotate(item.rot);
  const s = item.s || 1;
  ctx.scale(s * (item.flip || 1), s);
  const motif = MOTIFS[item.m];
  if (motif) motif(ctx, item);
  ctx.restore();
}

/** Create an offscreen canvas with the scene's backdrop and items drawn, at device resolution. */
export function rasteriseScene(scene, items, dpr) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(SCENE_W * dpr);
  canvas.height = Math.round(SCENE_H * dpr);
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  scene.backdrop(ctx);
  // soft depth: draw from back (smaller y) to front (larger y)
  const ordered = items.slice().sort((a, b) => a.y - b.y);
  for (const it of ordered) {
    // a soft contact shadow for grounded objects (sky objects float, so they get none)
    if (!NO_SHADOW.has(it.m)) {
      ctx.save();
      ctx.globalAlpha = 0.16;
      ctx.translate(3, 7);
      ctx.filter = 'blur(2px)';
      drawShadow(ctx, it);
      ctx.restore();
    }
    drawItem(ctx, it);
  }
  // inner vignette so the panel reads as a framed picture
  const vg = ctx.createRadialGradient(SCENE_W / 2, SCENE_H / 2, SCENE_H * 0.35, SCENE_W / 2, SCENE_H / 2, SCENE_H * 0.72);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, SCENE_W, SCENE_H);
  return canvas;
}

function drawShadow(ctx, item) {
  ctx.save();
  ctx.translate(item.x, item.y);
  const s = item.s || 1;
  ctx.scale(s * (item.flip || 1), s);
  ctx.beginPath();
  ctx.arc(0, 0, (item.r || 30) * 0.7, 0, Math.PI * 2);
  ctx.fillStyle = '#000';
  ctx.fill();
  ctx.restore();
}

/** A found-difference marker: a glowing ring with a short pop when first revealed. */
export function drawMarker(ctx, x, y, radius, age, accent, index) {
  const pop = age < 0.42 ? 1 + (0.42 - age) * 1.6 : 1;
  const pulse = 1 + Math.sin(age * 3) * 0.03;
  const r = radius * pop * pulse;
  ctx.save();
  ctx.shadowColor = css(hsl(accent.h, accent.s, 70, 0.9));
  ctx.shadowBlur = 16;
  ctx.strokeStyle = css(hsl(accent.h, accent.s, 62));
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = css(hsl(accent.h, accent.s, 60, 0.12));
  ctx.fill();
  // ticked badge
  ctx.fillStyle = css(hsl(accent.h, accent.s, 58));
  ctx.beginPath();
  ctx.arc(x + r * 0.72, y - r * 0.72, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + r * 0.72 - 4, y - r * 0.72);
  ctx.lineTo(x + r * 0.72 - 1, y - r * 0.72 + 3.5);
  ctx.lineTo(x + r * 0.72 + 4.5, y - r * 0.72 - 4);
  ctx.stroke();
  ctx.restore();
}

/** The hint ring: a dashed, rotating circle that fades out over its lifetime. */
export function drawHintRing(ctx, x, y, radius, elapsed, life) {
  const t = elapsed / life;
  if (t >= 1) return;
  const alpha = t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85;
  const r = radius + 10 + Math.sin(elapsed * 4) * 4;
  ctx.save();
  ctx.globalAlpha = Math.max(0, alpha);
  ctx.strokeStyle = css(hsl(52, 100, 70));
  ctx.lineWidth = 3;
  ctx.setLineDash([9, 7]);
  ctx.lineDashOffset = -elapsed * 40;
  ctx.shadowColor = css(hsl(52, 100, 70, 0.9));
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/** The keyboard crosshair on the active panel. */
export function drawCrosshair(ctx, x, y, accent) {
  ctx.save();
  ctx.strokeStyle = css(hsl(accent.h, accent.s, 70, 0.95));
  ctx.fillStyle = css(hsl(accent.h, accent.s, 70, 0.12));
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 22, y); ctx.lineTo(x - 8, y);
  ctx.moveTo(x + 8, y); ctx.lineTo(x + 22, y);
  ctx.moveTo(x, y - 22); ctx.lineTo(x, y - 8);
  ctx.moveTo(x, y + 8); ctx.lineTo(x, y + 22);
  ctx.stroke();
  ctx.restore();
}

/** A fading red cross where the player clicked wrongly. */
export function drawWrongMark(ctx, x, y, age, life) {
  const t = age / life;
  if (t >= 1) return;
  ctx.save();
  ctx.globalAlpha = 1 - t;
  ctx.strokeStyle = css(hsl(2, 86, 60));
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  const r = 12 + t * 6;
  ctx.beginPath();
  ctx.moveTo(x - r, y - r); ctx.lineTo(x + r, y + r);
  ctx.moveTo(x + r, y - r); ctx.lineTo(x - r, y + r);
  ctx.stroke();
  ctx.restore();
}
