// Colour helpers and the per-level palettes.
//
// Colours are kept as {h, s, l} triples so a "recolour" difference can shift hue or lightness by a
// fair, noticeable-but-not-garish amount, and so shading (lighter rim, darker underside) stays
// consistent across every motif.

/** Build an HSL colour object. */
export function hsl(h, s, l, a = 1) {
  return { h: ((h % 360) + 360) % 360, s, l, a };
}

/** Render a colour object to a CSS string. */
export function css(c) {
  if (c.a !== undefined && c.a < 1) return `hsla(${c.h.toFixed(1)}, ${c.s}%, ${c.l}%, ${c.a})`;
  return `hsl(${c.h.toFixed(1)}, ${c.s}%, ${c.l}%)`;
}

/** A lighter variant (for highlights / rims). */
export function lighten(c, amount) {
  return hsl(c.h, Math.max(0, c.s - amount * 0.3), Math.min(100, c.l + amount), c.a);
}

/** A darker variant (for shadows / undersides). */
export function darken(c, amount) {
  return hsl(c.h, Math.min(100, c.s + amount * 0.2), Math.max(0, c.l - amount), c.a);
}

/** Rotate hue and nudge lightness — used to make a recolour difference clearly "another colour". */
export function shiftHue(c, degrees, lightnessDelta = 0) {
  return hsl(c.h + degrees, c.s, Math.max(6, Math.min(94, c.l + lightnessDelta)), c.a);
}

/** Linear blend of two colour objects (ignores hue wrap; fine for nearby hues). */
export function mix(a, b, t) {
  return hsl(a.h + (b.h - a.h) * t, a.s + (b.s - a.s) * t, a.l + (b.l - a.l) * t, (a.a ?? 1) + ((b.a ?? 1) - (a.a ?? 1)) * t);
}

// A warm/cool pair of ink tones every scene can draw outlines and small print with.
export const INK = hsl(222, 28, 16);
export const INK_SOFT = hsl(222, 20, 30);

/**
 * Each level has its own mood: a vertical backdrop gradient (top → bottom), an accent used for
 * glows and the HUD, and a small spread of object colours the scene builder draws from.
 */
export const PALETTES = [
  {
    key: 'market',
    name: 'Lantern Market',
    sky: [hsl(255, 42, 20), hsl(284, 48, 14)],
    glow: hsl(42, 95, 62),
    accent: hsl(37, 92, 60),
    objects: [hsl(6, 78, 58), hsl(40, 92, 60), hsl(162, 54, 52), hsl(205, 70, 60), hsl(330, 66, 66)],
  },
  {
    key: 'tide',
    name: 'Tide Pool',
    sky: [hsl(192, 70, 40), hsl(210, 72, 20)],
    glow: hsl(170, 80, 70),
    accent: hsl(174, 72, 58),
    objects: [hsl(28, 88, 60), hsl(50, 92, 62), hsl(338, 70, 66), hsl(282, 54, 66), hsl(150, 62, 56), hsl(8, 80, 62)],
  },
  {
    key: 'greenhouse',
    name: 'Glass Garden',
    sky: [hsl(74, 46, 76), hsl(140, 34, 56)],
    glow: hsl(96, 70, 70),
    accent: hsl(128, 52, 46),
    objects: [hsl(132, 48, 44), hsl(96, 56, 50), hsl(10, 76, 62), hsl(44, 90, 62), hsl(320, 60, 70), hsl(266, 48, 64)],
  },
  {
    key: 'rooftops',
    name: 'Dusk Rooftops',
    sky: [hsl(28, 86, 70), hsl(344, 54, 46)],
    glow: hsl(44, 96, 72),
    accent: hsl(16, 84, 60),
    objects: [hsl(12, 62, 52), hsl(28, 54, 46), hsl(204, 40, 44), hsl(260, 34, 48), hsl(48, 72, 60), hsl(0, 0, 32)],
  },
  {
    key: 'cabinet',
    name: 'Curio Cabinet',
    sky: [hsl(32, 38, 26), hsl(26, 44, 14)],
    glow: hsl(42, 88, 64),
    accent: hsl(38, 72, 56),
    objects: [hsl(172, 56, 52), hsl(276, 48, 62), hsl(44, 88, 60), hsl(348, 62, 60), hsl(206, 60, 58), hsl(96, 44, 52)],
  },
];
