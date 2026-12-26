// ── small tools ─────────────────────────────────────────────────────────────
export const TAU = Math.PI * 2,
  RAD = Math.PI / 180;
export const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const easeOut = (t) => 1 - Math.pow(1 - clamp(t), 3);
export const easeInOut = (t) => {
  t = clamp(t);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};
export const hyp = Math.hypot;
export const mod = (a, n) => ((a % n) + n) % n;
/** signed smallest difference a-b, in degrees, for a shape that repeats every `period` degrees */
export const angDiff = (a, b, period = 360) => mod(a - b + period / 2, period) - period / 2;
export const rng = (seed) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/** tells whether any of some numbers has changed by more than a hair since it last said yes */
export const watch = (hair = 0) => {
  let was = [];
  return (l) => {
    const yes = l.length !== was.length || l.some((v, i) => Math.abs(v - was[i]) > hair);
    if (yes) was = l;
    return yes;
  };
};

/** smooth 2-D noise, -1..1 */
export const noise2 = (seed) => {
  const r = rng(seed),
    v = Array.from({ length: 4096 }, () => r() * 2 - 1),
    g = (i, j) => v[((i & 63) << 6) | (j & 63)],
    f = (x, y) => {
      const i = Math.floor(x),
        j = Math.floor(y),
        a = x - i,
        b = y - j,
        u = a * a * (3 - 2 * a),
        w = b * b * (3 - 2 * b);
      return lerp(lerp(g(i, j), g(i + 1, j), u), lerp(g(i, j + 1), g(i + 1, j + 1), u), w);
    };
  return (x, y) => f(x, y) * 0.62 + f(x * 2.1 + 9, y * 2.1 + 5) * 0.27 + f(x * 4.3 + 31, y * 4.3 + 17) * 0.13;
};
export const range = (a, b) => Array.from({ length: b - a }, (_, i) => a + i);
