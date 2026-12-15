// Seeded, deterministic pseudo-random number generator.
//
// The whole game — scene layout, which objects become differences, and how they mutate — is
// derived from a single integer seed so a given seed always produces the same puzzle. That makes
// the screenshots reproducible and lets a level be re-created exactly on restart.

/** Hash a string into a 32-bit unsigned integer (FNV-1a). Used to seed from text. */
export function hashString(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Mix a base seed with a channel number so sibling streams (layout vs. diffs) never line up. */
export function mixSeed(seed, channel) {
  let h = (seed ^ Math.imul(channel + 1, 0x9e3779b9)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  h = Math.imul(h ^ (h >>> 13), 0x45d9f3b);
  return (h ^ (h >>> 16)) >>> 0;
}

/** A small, fast, well-distributed PRNG (mulberry32) wrapped with convenience helpers. */
export class Rng {
  constructor(seed) {
    this.state = (seed >>> 0) || 1;
  }

  /** Next float in [0, 1). */
  next() {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Float in [min, max). */
  range(min, max) {
    return min + (max - min) * this.next();
  }

  /** Integer in [min, max] inclusive. */
  int(min, max) {
    return Math.floor(this.range(min, max + 1));
  }

  /** True with probability p. */
  chance(p) {
    return this.next() < p;
  }

  /** Pick one element of an array. */
  pick(items) {
    return items[Math.floor(this.next() * items.length)];
  }

  /** A copy of the array in shuffled order (Fisher–Yates), leaving the input untouched. */
  shuffle(items) {
    const out = items.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      const tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }
}
