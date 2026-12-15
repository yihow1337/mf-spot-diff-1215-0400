// The motif library: every themed object a scene can draw, as a function of a single item.
//
// A motif draws in LOCAL space around the origin (0, 0); the renderer applies the item's position,
// rotation, scale and horizontal flip before calling it. That keeps each drawing simple and lets a
// "position", "scale" or "flip" difference work on any motif without special-casing.
//
// An item carries: m (motif name), x, y, s (scale), rot, flip (1 | -1), r (hit/marker radius),
// fill + fill2 (colour objects), variant (small integer picking a shape sub-form), and seed-derived
// extras some motifs read (rows, petals, …). Mutating any of fill/variant/s/x/y/flip produces a
// fair, legible difference.

import { css, lighten, darken, INK, hsl } from './palette.js';

function fillCircle(ctx, x, y, r, color) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = css(color);
  ctx.fill();
}

function fillEllipse(ctx, x, y, rx, ry, color, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  ctx.fillStyle = css(color);
  ctx.fill();
}

function roundRectPath(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function fillRoundRect(ctx, x, y, w, h, r, color) {
  roundRectPath(ctx, x, y, w, h, r);
  ctx.fillStyle = css(color);
  ctx.fill();
}

function polyPath(ctx, cx, cy, r, sides, rot) {
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const a = rot + (i / sides) * Math.PI * 2;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function starPath(ctx, cx, cy, outer, inner, points, rot) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = rot + (i / (points * 2)) * Math.PI * 2;
    const rad = i % 2 === 0 ? outer : inner;
    const px = cx + Math.cos(a) * rad;
    const py = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function stroke(ctx, color, w) {
  ctx.strokeStyle = css(color);
  ctx.lineWidth = w;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();
}

// ---- individual motifs --------------------------------------------------------------------

function lantern(ctx, it) {
  const rounded = it.variant % 2 === 0;
  // hanging cord
  stroke(line(ctx, 0, -46, 0, -30), INK, 2);
  ctx.fillStyle = css(INK);
  ctx.fillRect(-7, -32, 14, 6);
  const body = it.fill;
  if (rounded) {
    fillEllipse(ctx, 0, 0, 22, 27, body);
  } else {
    fillRoundRect(ctx, -20, -26, 40, 52, 10, body);
  }
  // glow panel
  fillEllipse(ctx, 0, 0, 12, 18, lighten(body, 26));
  fillEllipse(ctx, -4, -6, 5, 8, lighten(body, 40));
  // ribs
  ctx.strokeStyle = css(darken(body, 18));
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-18, 0); ctx.lineTo(18, 0);
  ctx.moveTo(0, -24); ctx.lineTo(0, 24);
  ctx.stroke();
  ctx.fillStyle = css(darken(body, 24));
  ctx.fillRect(-9, 26, 18, 6);
  // tassel
  stroke(line(ctx, 0, 32, 0, 44), it.fill2, 3);
}

function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  return ctx;
}

function fish(ctx, it) {
  const body = it.fill;
  // tail
  ctx.beginPath();
  ctx.moveTo(26, 0);
  ctx.lineTo(44, -16);
  ctx.lineTo(40, 0);
  ctx.lineTo(44, 16);
  ctx.closePath();
  ctx.fillStyle = css(darken(body, 10));
  ctx.fill();
  // body
  fillEllipse(ctx, 0, 0, 30, 18, body);
  // top fin (variant changes its shape)
  ctx.beginPath();
  if (it.variant % 2 === 0) {
    ctx.moveTo(-6, -16); ctx.quadraticCurveTo(0, -30, 12, -16);
  } else {
    ctx.moveTo(-8, -16); ctx.lineTo(2, -28); ctx.lineTo(12, -16);
  }
  ctx.closePath();
  ctx.fillStyle = css(darken(body, 8));
  ctx.fill();
  fillEllipse(ctx, -4, 4, 20, 9, lighten(body, 18));
  // eye
  fillCircle(ctx, -18, -3, 5, hsl(0, 0, 100));
  fillCircle(ctx, -18, -3, 2.4, INK);
  // gill
  ctx.strokeStyle = css(darken(body, 16));
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(-8, 0, 10, -1.1, 1.1);
  ctx.stroke();
}

function book(ctx, it) {
  const w = 20, h = 56;
  fillRoundRect(ctx, -w / 2, -h / 2, w, h, 3, it.fill);
  // spine bands
  ctx.fillStyle = css(darken(it.fill, 16));
  ctx.fillRect(-w / 2, -h / 2 + 8, w, 4);
  ctx.fillRect(-w / 2, h / 2 - 12, w, 4);
  // title plate
  fillRoundRect(ctx, -w / 2 + 3, -8, w - 6, 16, 2, it.fill2);
  ctx.fillStyle = css(lighten(it.fill2, 30));
  ctx.fillRect(-w / 2 + 6, -4, w - 12, 2.5);
  ctx.fillRect(-w / 2 + 6, 1, w - 12, 2.5);
}

function plantPot(ctx, it) {
  // pot
  ctx.beginPath();
  ctx.moveTo(-20, 6);
  ctx.lineTo(20, 6);
  ctx.lineTo(15, 34);
  ctx.lineTo(-15, 34);
  ctx.closePath();
  ctx.fillStyle = css(it.fill2);
  ctx.fill();
  ctx.fillStyle = css(darken(it.fill2, 10));
  ctx.fillRect(-22, 0, 44, 8);
  // leaves fan — count from variant
  const leaves = 4 + (it.variant % 3);
  for (let i = 0; i < leaves; i++) {
    const a = -Math.PI / 2 + (i - (leaves - 1) / 2) * 0.42;
    ctx.save();
    ctx.translate(0, 4);
    ctx.rotate(a + Math.PI / 2);
    fillEllipse(ctx, 0, -22, 7, 22, i % 2 ? lighten(it.fill, 10) : it.fill);
    ctx.restore();
  }
  fillEllipse(ctx, 0, -18, 6, 18, lighten(it.fill, 16));
}

function flower(ctx, it) {
  const petals = 5 + (it.variant % 3);
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * Math.PI * 2;
    ctx.save();
    ctx.rotate(a);
    fillEllipse(ctx, 0, -14, 7, 13, it.fill);
    ctx.restore();
  }
  fillCircle(ctx, 0, 0, 8, it.fill2);
  fillCircle(ctx, -2, -2, 3, lighten(it.fill2, 24));
}

function star(ctx, it) {
  const pts = 4 + (it.variant % 3);
  starPath(ctx, 0, 0, 16, 7, pts + 1, -Math.PI / 2);
  ctx.fillStyle = css(it.fill);
  ctx.fill();
  starPath(ctx, 0, 0, 8, 3.4, pts + 1, -Math.PI / 2);
  ctx.fillStyle = css(lighten(it.fill, 30));
  ctx.fill();
}

function moon(ctx, it) {
  fillCircle(ctx, 0, 0, 34, it.fill);
  fillCircle(ctx, 10, -4, 30, it.fill2);
  // craters
  fillCircle(ctx, -8, 6, 5, darken(it.fill, 8));
  fillCircle(ctx, -16, -8, 3.5, darken(it.fill, 8));
  fillCircle(ctx, -2, 16, 3, darken(it.fill, 8));
}

function cloud(ctx, it) {
  const c = it.fill;
  fillCircle(ctx, -18, 4, 16, c);
  fillCircle(ctx, 0, -6, 20, c);
  fillCircle(ctx, 20, 4, 16, c);
  fillRoundRect(ctx, -30, 2, 60, 16, 8, c);
  fillCircle(ctx, 6, 0, 10, lighten(c, 8));
}

function bird(ctx, it) {
  const c = it.fill;
  // body
  fillEllipse(ctx, 0, 0, 16, 11, c);
  // head
  fillCircle(ctx, 13, -6, 8, c);
  // beak
  ctx.beginPath();
  ctx.moveTo(20, -7); ctx.lineTo(28, -5); ctx.lineTo(20, -2);
  ctx.closePath();
  ctx.fillStyle = css(it.fill2);
  ctx.fill();
  // wing (variant: up or down)
  ctx.beginPath();
  if (it.variant % 2 === 0) {
    ctx.moveTo(-2, -2); ctx.quadraticCurveTo(-12, -18, -20, -6);
  } else {
    ctx.moveTo(-2, 2); ctx.quadraticCurveTo(-12, 16, -20, 6);
  }
  ctx.quadraticCurveTo(-8, 2, -2, 0);
  ctx.closePath();
  ctx.fillStyle = css(darken(c, 12));
  ctx.fill();
  fillCircle(ctx, 15, -7, 1.8, INK);
  // tail
  ctx.beginPath();
  ctx.moveTo(-14, -2); ctx.lineTo(-26, -6); ctx.lineTo(-16, 3);
  ctx.closePath();
  ctx.fillStyle = css(darken(c, 10));
  ctx.fill();
}

function house(ctx, it) {
  const w = 54, h = 64;
  fillRoundRect(ctx, -w / 2, -h / 2 + 18, w, h - 18, 3, it.fill);
  // roof (variant: gable vs. flat-top)
  ctx.beginPath();
  if (it.variant % 2 === 0) {
    ctx.moveTo(-w / 2 - 4, -h / 2 + 18);
    ctx.lineTo(0, -h / 2 - 6);
    ctx.lineTo(w / 2 + 4, -h / 2 + 18);
  } else {
    ctx.moveTo(-w / 2 - 4, -h / 2 + 18);
    ctx.lineTo(-w / 2 + 6, -h / 2);
    ctx.lineTo(w / 2 - 6, -h / 2);
    ctx.lineTo(w / 2 + 4, -h / 2 + 18);
  }
  ctx.closePath();
  ctx.fillStyle = css(it.fill2);
  ctx.fill();
  // windows
  const wc = lighten(hsl(44, 90, 70), 0);
  fillRoundRect(ctx, -w / 2 + 8, -6, 14, 16, 2, wc);
  fillRoundRect(ctx, w / 2 - 22, -6, 14, 16, 2, wc);
  ctx.strokeStyle = css(darken(it.fill, 14));
  ctx.lineWidth = 1.5;
  ctx.strokeRect(-w / 2 + 8, -6, 14, 16);
  ctx.strokeRect(w / 2 - 22, -6, 14, 16);
  // door
  fillRoundRect(ctx, -7, 10, 14, 22, 3, darken(it.fill, 18));
}

function window(ctx, it) {
  const w = 36, h = 46;
  fillRoundRect(ctx, -w / 2, -h / 2, w, h, 4, it.fill2);
  fillRoundRect(ctx, -w / 2 + 4, -h / 2 + 4, w - 8, h - 8, 2, it.fill);
  ctx.strokeStyle = css(it.fill2);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -h / 2 + 4); ctx.lineTo(0, h / 2 - 4);
  ctx.moveTo(-w / 2 + 4, 0); ctx.lineTo(w / 2 - 4, 0);
  ctx.stroke();
  // shutter highlight
  fillRoundRect(ctx, -w / 2 + 6, -h / 2 + 6, 8, h - 12, 2, lighten(it.fill, 16));
}

function bottle(ctx, it) {
  // neck
  ctx.fillStyle = css(it.fill);
  ctx.fillRect(-5, -34, 10, 14);
  // body (variant: round vs. flask)
  ctx.beginPath();
  if (it.variant % 2 === 0) {
    ctx.moveTo(-14, -20);
    ctx.quadraticCurveTo(-18, 24, 0, 24);
    ctx.quadraticCurveTo(18, 24, 14, -20);
    ctx.closePath();
  } else {
    ctx.moveTo(-6, -20);
    ctx.lineTo(-16, 22);
    ctx.lineTo(16, 22);
    ctx.lineTo(6, -20);
    ctx.closePath();
  }
  ctx.fillStyle = css(it.fill);
  ctx.fill();
  // liquid
  ctx.save();
  ctx.clip();
  ctx.fillStyle = css(it.fill2);
  ctx.fillRect(-20, 4, 40, 24);
  ctx.restore();
  // cork + shine
  fillRoundRect(ctx, -6, -40, 12, 8, 2, hsl(30, 44, 42));
  ctx.fillStyle = css(hsl(0, 0, 100, 0.4));
  ctx.fillRect(-10, -10, 3, 24);
}

function crystal(ctx, it) {
  const c = it.fill;
  ctx.beginPath();
  ctx.moveTo(0, -30);
  ctx.lineTo(12, -6);
  ctx.lineTo(8, 28);
  ctx.lineTo(-8, 28);
  ctx.lineTo(-12, -6);
  ctx.closePath();
  ctx.fillStyle = css(c);
  ctx.fill();
  // facet
  ctx.beginPath();
  ctx.moveTo(0, -30); ctx.lineTo(0, 28); ctx.lineTo(-12, -6);
  ctx.closePath();
  ctx.fillStyle = css(lighten(c, 16));
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0, -30); ctx.lineTo(12, -6); ctx.lineTo(0, 28);
  ctx.closePath();
  ctx.fillStyle = css(darken(c, 12));
  ctx.fill();
}

function gear(ctx, it) {
  const teeth = 8 + (it.variant % 3) * 2;
  const r = 22, tr = 28;
  ctx.beginPath();
  for (let i = 0; i < teeth; i++) {
    const a0 = (i / teeth) * Math.PI * 2;
    const a1 = ((i + 0.5) / teeth) * Math.PI * 2;
    ctx.lineTo(Math.cos(a0) * tr, Math.sin(a0) * tr);
    ctx.lineTo(Math.cos(a0 + 0.001) * tr, Math.sin(a0 + 0.001) * tr);
    ctx.lineTo(Math.cos(a1) * r, Math.sin(a1) * r);
    ctx.lineTo(Math.cos(a1 + (Math.PI * 2) / teeth - 0.001) * r, Math.sin(a1 + (Math.PI * 2) / teeth - 0.001) * r);
  }
  ctx.closePath();
  ctx.fillStyle = css(it.fill);
  ctx.fill();
  fillCircle(ctx, 0, 0, 12, darken(it.fill, 14));
  fillCircle(ctx, 0, 0, 5, it.fill2);
}

function mushroom(ctx, it) {
  // stem
  fillRoundRect(ctx, -6, 0, 12, 22, 4, it.fill2);
  // cap
  ctx.beginPath();
  ctx.moveTo(-22, 2);
  ctx.quadraticCurveTo(0, -26, 22, 2);
  ctx.closePath();
  ctx.fillStyle = css(it.fill);
  ctx.fill();
  // spots — count from variant
  const spots = 3 + (it.variant % 3);
  ctx.fillStyle = css(lighten(it.fill, 34));
  for (let i = 0; i < spots; i++) {
    const a = -0.9 + (i / Math.max(1, spots - 1)) * 1.8;
    fillCircle(ctx, Math.sin(a) * 12, -6 + Math.cos(a) * 4, 3, lighten(it.fill, 34));
  }
}

function shell(ctx, it) {
  const c = it.fill;
  const ribs = 6;
  for (let i = 0; i <= ribs; i++) {
    const a = -Math.PI + (i / ribs) * Math.PI;
    ctx.beginPath();
    ctx.moveTo(0, 16);
    ctx.lineTo(Math.cos(a) * 22, 16 + Math.sin(a) * 26);
    ctx.lineTo(Math.cos(a + Math.PI / ribs) * 22, 16 + Math.sin(a + Math.PI / ribs) * 26);
    ctx.closePath();
    ctx.fillStyle = css(i % 2 ? c : lighten(c, 10));
    ctx.fill();
  }
  fillCircle(ctx, 0, 16, 4, darken(c, 10));
}

function coral(ctx, it) {
  const c = it.fill;
  ctx.strokeStyle = css(c);
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  const branches = 3 + (it.variant % 3);
  for (let i = 0; i < branches; i++) {
    const a = -Math.PI / 2 + (i - (branches - 1) / 2) * 0.5;
    ctx.beginPath();
    ctx.moveTo(0, 28);
    ctx.quadraticCurveTo(Math.sin(a) * 14, 0, Math.sin(a) * 26, -26);
    ctx.stroke();
  }
  ctx.strokeStyle = css(lighten(c, 16));
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 28);
  ctx.lineTo(0, -10);
  ctx.stroke();
}

function bubble(ctx, it) {
  ctx.beginPath();
  ctx.arc(0, 0, it.r || 9, 0, Math.PI * 2);
  ctx.strokeStyle = css(lighten(it.fill, 20));
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = css(hsl(it.fill.h, 40, 90, 0.18));
  ctx.fill();
  fillCircle(ctx, -(it.r || 9) * 0.3, -(it.r || 9) * 0.3, (it.r || 9) * 0.3, hsl(0, 0, 100, 0.6));
}

function balloon(ctx, it) {
  fillEllipse(ctx, 0, 0, 18, 22, it.fill);
  fillEllipse(ctx, -5, -6, 5, 7, lighten(it.fill, 26));
  ctx.beginPath();
  ctx.moveTo(-3, 21); ctx.lineTo(3, 21); ctx.lineTo(0, 26);
  ctx.closePath();
  ctx.fillStyle = css(darken(it.fill, 10));
  ctx.fill();
  stroke(line(ctx, 0, 26, 5, 54), it.fill2, 1.5);
}

function cat(ctx, it) {
  const c = it.fill;
  // tail (variant: up/curled vs. down)
  ctx.strokeStyle = css(c);
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(18, 6);
  if (it.variant % 2 === 0) ctx.quadraticCurveTo(38, 0, 34, -22);
  else ctx.quadraticCurveTo(36, 18, 44, 10);
  ctx.stroke();
  // body
  fillEllipse(ctx, 0, 6, 22, 14, c);
  // head
  fillCircle(ctx, -14, -8, 12, c);
  // ears
  ctx.fillStyle = css(c);
  ctx.beginPath();
  ctx.moveTo(-22, -16); ctx.lineTo(-24, -28); ctx.lineTo(-14, -20); ctx.closePath();
  ctx.moveTo(-8, -18); ctx.lineTo(-4, -28); ctx.lineTo(-2, -16); ctx.closePath();
  ctx.fill();
  fillCircle(ctx, -17, -9, 2, INK);
  fillCircle(ctx, -9, -9, 2, INK);
}

function bunting(ctx, it) {
  // a short string of flags; count/colour from fields
  const flags = 4;
  ctx.strokeStyle = css(INK);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-44, -6);
  ctx.quadraticCurveTo(0, 8, 44, -6);
  ctx.stroke();
  for (let i = 0; i < flags; i++) {
    const t = i / (flags - 1);
    const x = -44 + t * 88;
    const y = -6 + Math.sin(t * Math.PI) * 14 * 0 + (0.5 - Math.abs(t - 0.5)) * 14;
    ctx.beginPath();
    ctx.moveTo(x - 7, y);
    ctx.lineTo(x + 7, y);
    ctx.lineTo(x, y + 16);
    ctx.closePath();
    ctx.fillStyle = css(i % 2 ? it.fill : it.fill2);
    ctx.fill();
  }
}

function jar(ctx, it) {
  fillRoundRect(ctx, -18, -20, 36, 48, 8, it.fill);
  // lid
  fillRoundRect(ctx, -16, -30, 32, 12, 4, it.fill2);
  // contents line
  ctx.save();
  roundRectPath(ctx, -18, -20, 36, 48, 8);
  ctx.clip();
  ctx.fillStyle = css(darken(it.fill, 20));
  const fillLevel = 10 + (it.variant % 3) * 8;
  ctx.fillRect(-20, 28 - fillLevel, 40, fillLevel);
  ctx.restore();
  ctx.fillStyle = css(hsl(0, 0, 100, 0.35));
  ctx.fillRect(-12, -14, 4, 34);
}

function clock(ctx, it) {
  fillCircle(ctx, 0, 0, 26, it.fill2);
  fillCircle(ctx, 0, 0, 22, it.fill);
  ctx.strokeStyle = css(INK);
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  // hands — angle from variant
  const a = (it.variant % 12) / 12 * Math.PI * 2 - Math.PI / 2;
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 12, Math.sin(a) * 12);
  ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a - 1.6) * 16, Math.sin(a - 1.6) * 16);
  ctx.stroke();
  fillCircle(ctx, 0, 0, 2.5, INK);
  for (let i = 0; i < 12; i++) {
    const t = (i / 12) * Math.PI * 2;
    fillCircle(ctx, Math.cos(t) * 18, Math.sin(t) * 18, 1.1, INK);
  }
}

function seaweed(ctx, it) {
  ctx.strokeStyle = css(it.fill);
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  const sway = (it.variant % 2 === 0) ? 1 : -1;
  ctx.beginPath();
  ctx.moveTo(0, 40);
  ctx.quadraticCurveTo(14 * sway, 16, -6 * sway, -8);
  ctx.quadraticCurveTo(-18 * sway, -28, 4 * sway, -46);
  ctx.stroke();
}

function pebble(ctx, it) {
  fillEllipse(ctx, 0, 0, 20, 13, it.fill);
  fillEllipse(ctx, -5, -3, 8, 5, lighten(it.fill, 12));
}

function vine(ctx, it) {
  ctx.strokeStyle = css(it.fill2);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -40);
  ctx.lineTo(0, 30);
  ctx.stroke();
  const leaves = 5 + (it.variant % 3);
  for (let i = 0; i < leaves; i++) {
    const y = -36 + i * (66 / leaves);
    const side = i % 2 === 0 ? 1 : -1;
    ctx.save();
    ctx.translate(0, y);
    ctx.rotate(side * 0.7);
    fillEllipse(ctx, side * 8, 0, 9, 5, it.fill);
    ctx.restore();
  }
}

function wateringCan(ctx, it) {
  fillRoundRect(ctx, -18, -8, 34, 28, 6, it.fill);
  // spout
  ctx.beginPath();
  ctx.moveTo(14, -4); ctx.lineTo(34, -18); ctx.lineTo(38, -12); ctx.lineTo(16, 4);
  ctx.closePath();
  ctx.fillStyle = css(it.fill);
  ctx.fill();
  fillCircle(ctx, 36, -15, 5, it.fill2);
  // handle
  ctx.strokeStyle = css(darken(it.fill, 14));
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(-2, -12, 12, Math.PI, Math.PI * 2);
  ctx.stroke();
}

function chimneySmoke(ctx, it) {
  const c = it.fill;
  fillCircle(ctx, 0, 10, 8, c);
  fillCircle(ctx, 6, -4, 10, c);
  fillCircle(ctx, -4, -18, 12, c);
  fillCircle(ctx, 4, -32, 9, lighten(c, 6));
}

export const MOTIFS = {
  lantern, fish, book, plantPot, flower, star, moon, cloud, bird, house,
  window, bottle, crystal, gear, mushroom, shell, coral, bubble, balloon,
  cat, bunting, jar, clock, seaweed, pebble, vine, wateringCan, chimneySmoke,
};
