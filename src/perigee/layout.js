import { clamp, hyp } from "./math.js";
import { SH, SW } from "./stage.js";
import { V } from "./state.js";
import { polar } from "./shapes.js";

// ── where everything goes, in css pixels ────────────────────────────────────
const BAR = 48; // the row of buttons at the top

/** a view: 0, 0 of the picture lies at cx, cy, and one unit is `scale` pixels */
const view = (w, h, dpr, scale, cx, cy, o) => ({
  ...{ w, h, dpr, scale, cx, cy, k: scale * dpr },
  ...{ x0: -cx / scale, x1: (w - cx) / scale, y0: -cy / scale, y1: (h - cy) / scale },
  ...o,
});
/** a scene that fills the window has its edges far outside */
const whole = (w, h) => ({ full: true, sheet: [-80, -80, w + 160, h + 160] });

/** the title, how to play and the ending */
const poster = (w, h, dpr) => {
  const low = h < 520,
    top = low ? 4 : 24,
    room = h - top - (low ? 30 : 84);
  return view(w, h, dpr, Math.min(w / 880, room / 860), w / 2, top + room / 2, whole(w, h));
};

/** the observatory stands in the middle.  Its moon hangs above it in a tall window, beside it in a wide one */
const outside = (w, h, dpr) => {
  const foot = 54,
    [top, bottom] = [-388, 452], // how far the building and its rock reach
    s = Math.min(w / 944, (h - 20 - foot) / (bottom - top)),
    free = h - BAR - foot - (bottom - top) * s,
    tall = free >= 120,
    y = tall ? BAR + free * 0.6 : 20 + Math.max(0, free) / 2,
    v = view(w, h, dpr, s, w / 2, y - top * s, whole(w, h));
  let moon = [0, 0, 0];
  if (tall) moon = [w / 2, BAR + free * 0.29, clamp(free * 0.21, 26, 104)];
  else
    for (let r = clamp(h * 0.105, 34, 104) / s; r > 20; r -= 2) {
      const x = Math.min(540, v.x1 - r - 20),
        q = Math.max(-236, v.y0 + r + 14);
      moon = [v.cx + x * s, v.cy + q * s, r * s];
      if (hyp(x, q - 72) > 456 + r + 22) break; // clear of the dome
    }
  return Object.assign(v, { moon, bar: [8, 2, w - 16, 44], label: [0, h - foot, w, 44] });
};

/** a riddle: its picture, and the ring of signs below it, or to the right of it where the window is wide */
const table = (w, h, dpr) => {
  const g = clamp(Math.min(w, h) * 0.024, 10, 26),
    col = clamp(w * 0.26, 250, 380),
    band = clamp(h * 0.36, 290, 460),
    s1 = Math.min((w - col - 3 * g) / SW, (h - 2 * g) / SH),
    s2 = Math.min((w - 2 * g) / SW, (h - BAR - band - g) / SH),
    side = s1 >= s2 * 0.94,
    share = !side || h < 420, // on a phone the words stand where the riddle's name is
    s = Math.max(0.1, side ? s1 : s2),
    [W, H] = [SW * s, SH * s];
  let sheet, mid, top, bottom, size, words;
  if (side) {
    const nw = Math.min(w - W - 3 * g, clamp(h * 0.58, 300, 600)),
      left = (w - W - nw - g) / 2,
      x = left + W + g, // of the ring, and of the words round it
      y = (h - H) / 2,
      told = clamp(H * 0.16, 60, 120);
    sheet = [left, y, W, H];
    [mid, top, bottom, size] = [x + nw / 2, y + 44, y + H - told - (share ? 0 : 30), nw];
    words = { bar: [x, y - 2, nw, 44], say: [x, bottom, nw, told], label: [x, y + H - 26, nw, 26] };
  } else {
    sheet = [(w - W) / 2, BAR, W, H];
    const y = BAR + H + 8,
      free = h - g * 0.6 - y - 60,
      told = 60 + Math.max(0, free - (w - 2 * g)) * 0.75; // the words get what the ring can't use
    [mid, top, bottom, size] = [w / 2, y + told, h - g * 0.6, w - 2 * g];
    words = { bar: [8, 2, w - 16, 44], say: [g, y, w - 2 * g, told], label: [g, y, w - 2 * g, 50] };
  }
  const r = Math.max(80, Math.min(size, bottom - top)) / 2.56; // never nothing, not even in a tiny window
  return view(w, h, dpr, s, sheet[0] + W / 2, sheet[1] + H / 2, {
    ...{ x0: -446, x1: 446, y0: -376, y1: 376, sheet, side, share, ...words },
    ring: [mid, (top + bottom) / 2, r, r * 0.684],
    orb: [mid, (top + bottom) / 2, r * 0.4],
  });
};

export const plan = (w, h, dpr, scene) =>
  (scene === "riddle" ? table : scene === "observatory" ? outside : poster)(w, h, dpr);

/** where sign n stands on the ring: the first at the top, then clockwise */
export const seat = (n) => polar(V.ring[2], n * 40, V.ring[0], V.ring[1]);
