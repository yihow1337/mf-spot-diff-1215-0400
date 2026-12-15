// Difference generation: turn one scene's item list into a left/right pair plus the hit regions.
//
// The left panel is the scene as built. The right panel is a clone with N items mutated. Four
// families of change are used — colour, a missing object, a changed shape (variant / size / flip)
// and a moved object — and the picker guarantees a spread across them so no level is all one trick.
// Every difference records where to draw its marker on each panel and how big its click target is.

import { Rng } from './rng.js';
import { shiftHue, lighten, darken, hsl } from './palette.js';
import { SCENE_W, SCENE_H } from './scenes.js';

const FLIP_MOTIFS = new Set(['fish', 'bird', 'cat', 'balloon', 'wateringCan']);
// Motifs whose `variant` visibly changes the drawn shape.
const RESHAPE_MOTIFS = new Set([
  'lantern', 'fish', 'bird', 'house', 'bottle', 'flower', 'mushroom', 'clock',
  'gear', 'plantPot', 'vine', 'seaweed', 'cat', 'star', 'coral', 'jar',
]);

function centerDist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

/** Which mutation families this item can support. */
function feasibleKinds(item) {
  const kinds = ['color', 'remove'];
  if (RESHAPE_MOTIFS.has(item.m) || FLIP_MOTIFS.has(item.m)) kinds.push('shape');
  kinds.push('shape'); // size change works for everything, so 'shape' is always available
  kinds.push('move');
  return kinds;
}

/** Produce a recoloured copy of a colour that is clearly different but still tasteful.
 *  `difficulty` (0 easy → 1 hard) narrows the shift so later levels hide the change more. */
function recolor(rng, c, difficulty) {
  if (c.s < 22) {
    // near-grey: a hue shift would not read, so change lightness and add some saturation
    const dir = c.l > 50 ? -1 : 1;
    const l = clamp(c.l + dir * (30 - difficulty * 12), 16, 84);
    return hsl(rng.range(0, 360), 40, l, c.a);
  }
  const lo = 38 - difficulty * 10; // 38 → 28
  const hi = 150 - difficulty * 70; // 150 → 80
  const amount = rng.range(lo, hi) * (rng.chance(0.5) ? 1 : -1);
  return shiftHue(c, amount, rng.range(-10, 10));
}

/** Apply one mutation to a cloned item, returning the marker geometry it creates. */
function applyMutation(rng, item, kind, difficulty) {
  const base = clamp((item.r || 34) * (item.s || 1), 22, 48);
  const center = { x: item.x, y: item.y };

  if (kind === 'color') {
    const which = rng.chance(0.5) ? 'fill' : 'fill2';
    item[which] = recolor(rng, item[which], difficulty);
    return { leftPos: center, rightPos: center, radius: base };
  }

  if (kind === 'remove') {
    item.removed = true;
    return { leftPos: center, rightPos: center, radius: base };
  }

  if (kind === 'move') {
    const ang = rng.range(0, Math.PI * 2);
    const dist = rng.range(16, 30) - difficulty * 6; // subtler nudges later on
    const nx = clamp(item.x + Math.cos(ang) * dist, 40, SCENE_W - 40);
    const ny = clamp(item.y + Math.sin(ang) * dist, 40, SCENE_H - 40);
    const left = center;
    const right = { x: nx, y: ny };
    item.x = nx;
    item.y = ny;
    const span = centerDist(left, right);
    return { leftPos: left, rightPos: right, radius: base + span / 2 };
  }

  // kind === 'shape': choose a sub-move the motif actually shows
  const options = [];
  if (RESHAPE_MOTIFS.has(item.m)) options.push('variant');
  if (FLIP_MOTIFS.has(item.m)) options.push('flip');
  options.push('size');
  const pick = rng.pick(options);
  if (pick === 'variant') {
    const next = (item.variant + 1 + rng.int(0, 3)) % 6;
    item.variant = next === item.variant ? (next + 1) % 6 : next;
  } else if (pick === 'flip') {
    item.flip = (item.flip || 1) * -1;
  } else {
    const factor = rng.chance(0.5) ? rng.range(1.26, 1.45) : rng.range(0.62, 0.78);
    item.s = (item.s || 1) * factor;
  }
  const grown = clamp((item.r || 34) * (item.s || 1), 22, 52);
  return { leftPos: center, rightPos: center, radius: Math.max(base, grown) };
}

/**
 * Pick target items spaced far enough apart that their markers never merge.
 * Prefers larger, non-overlapping items; falls back to any diffable item if needed.
 */
function pickTargets(rng, items, want, minGap) {
  const pool = rng.shuffle(items.filter((it) => it.diffable !== false));
  const chosen = [];
  for (const it of pool) {
    if (chosen.length >= want) break;
    if (chosen.every((c) => centerDist(c, it) >= minGap)) chosen.push(it);
  }
  // relax the gap if we could not place enough
  if (chosen.length < want) {
    for (const it of pool) {
      if (chosen.length >= want) break;
      if (!chosen.includes(it) && chosen.every((c) => centerDist(c, it) >= minGap * 0.6)) chosen.push(it);
    }
  }
  return chosen;
}

/** Assign kinds so the four families are represented before any repeats. */
function assignKinds(rng, targets) {
  const families = rng.shuffle(['color', 'remove', 'shape', 'move']);
  const assigned = [];
  for (let i = 0; i < targets.length; i++) {
    const want = families[i % families.length];
    const feasible = feasibleKinds(targets[i]);
    assigned.push(feasible.includes(want) ? want : rng.pick(feasible));
  }
  return assigned;
}

/**
 * Generate the left items, right items and diff list for a scene.
 * `seed` makes the whole puzzle reproducible; `count` is the desired number of differences.
 */
export function generateDifferences(scene, seed, count, difficulty = 0) {
  const rng = new Rng(seed);
  const leftItems = scene.items;
  const targets = pickTargets(rng, leftItems, count, 64);
  const kinds = assignKinds(rng, targets);

  // The right panel starts as an independent clone of every item.
  const rightItems = leftItems.map((it) => ({ ...it, fill: { ...it.fill }, fill2: { ...it.fill2 } }));
  const byId = new Map(rightItems.map((it) => [it.id, it]));

  const diffs = [];
  for (let i = 0; i < targets.length; i++) {
    const clone = byId.get(targets[i].id);
    const geom = applyMutation(rng, clone, kinds[i], difficulty);
    diffs.push({
      id: targets[i].id,
      kind: kinds[i],
      leftPos: geom.leftPos,
      rightPos: geom.rightPos,
      radius: geom.radius,
      found: false,
    });
  }

  // Draw order: removed items simply vanish from the right list.
  const rightDrawn = rightItems.filter((it) => !it.removed);
  return { leftItems, rightItems: rightDrawn, diffs };
}
