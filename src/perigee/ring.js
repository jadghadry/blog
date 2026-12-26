import { seat } from "./layout.js";
import { REDUCED, easeOut, hyp, lerp, range, smooth } from "./math.js";
import { disc } from "./shapes.js";
import { sign } from "./signs.js";
import { SH, SW } from "./stage.js";
import { V, now } from "./state.js";

// ── what lies outside the picture: a ruler along its edge, and nine signs round the moon ──
export const glow = Array(9).fill(0);
/** lets the chosen signs, and the one under the mouse, light up */
export const shine = (dt) => {
  for (let n = 0; n < 9; n++) {
    const to = now.sel.includes(n) ? 1 : now.hot === n ? 0.3 : 0;
    glow[n] += (to - glow[n]) * (1 - Math.exp(-dt * 12));
  }
};

/** a ruler round the picture, like the edge of a chart: a tick every 20 units */
const frame = (P) => {
  const [x, y, w, h] = V.sheet,
    tick = (n, X, Y, dx, dy) => {
      const l = n % 5 ? 3 : 6;
      P.line(1.1, [
        [X + dx, Y + dy],
        [X + dx * l, Y + dy * l],
      ]);
    };
  for (let n = 1 - SW / 40; n < SW / 40; n++)
    for (const s of [-1, 1]) tick(n, V.cx + n * 20 * V.scale, s < 0 ? y : y + h, 0, s);
  for (let n = Math.ceil(1 - SH / 40); n < SH / 40; n++)
    for (const s of [-1, 1]) tick(n, s < 0 ? x : x + w, V.cy + n * 20 * V.scale, s, 0);
};

/** the thread from one sign to the next: drawn towards the moon a little, and round it where it is in the way */
const way = (from, to) => {
  const [x, y, r, cell] = V.ring,
    [a, b] = [seat(from), seat(to)],
    m = [(a[0] + b[0]) / 2 - x, (a[1] + b[1]) / 2 - y],
    d = hyp(...m),
    out = Math.max(V.orb[2] + cell * 0.17, d - r * 0.1 * smooth(0.93, 0.78, d / r)) / d - 1;
  return {
    length: hyp(b[0] - a[0], b[1] - a[1]),
    at: (t) => [0, 1].map((i) => lerp(a[i], b[i], t) + m[i] * out * Math.sin(t * Math.PI) ** 2),
  };
};
const thread = (P) => {
  const cell = V.ring[3],
    { sel } = now;
  if (sel.length) P.ring(...seat(sel[0]), cell * 0.4, 1.5);
  for (let i = 1; i < sel.length; i++) {
    const w = way(sel[i - 1], sel[i]),
      t0 = (cell * (i === 1 ? 0.43 : 0.36)) / w.length,
      t1 = 1 - (cell * 0.36) / w.length,
      end = lerp(t0, t1, i === sel.length - 1 ? easeOut(now.line) : 1);
    P.line(
      1.5,
      range(0, 25).map((j) => w.at(lerp(t0, end, j / 24))),
    );
    if (end >= t1) P.dot(...w.at(t1), 3.2);
  }
};

const signs = (P, L) => {
  const cell = V.ring[3];
  L.def.nine.forEach((s, n) => {
    const g = glow[n],
      [x, y] = seat(n);
    P.alpha(lerp(0.78, 1, g), () => P.ink(sign(s, Math.round(cell * (0.47 + g * 0.05))), x, y));
    if (g > 0.05) P.at(x, y, () => P.lift(g * 0.5, disc(0, 0, cell * 0.28)));
  });
};

export const drawRing = (P, L) => {
  const k = P.k,
    [x, y, w, h] = V.sheet;
  k.save();
  k.setTransform(V.dpr, 0, 0, V.dpr, 0, 0);
  k.beginPath();
  k.rect(0, 0, V.w, V.h);
  k.rect(x - 1, y - 1, w + 2, h + 2);
  k.clip("evenodd");
  k.lineCap = k.lineJoin = "round";
  P.alpha(0.7, () => frame(P));
  P.alpha(0.62, () => P.ring(...V.orb, 1.3)); // the place of the moon, also when it is new
  thread(P);
  signs(P, L);
  if (now.sel.length && now.phase === "live") {
    const beat = REDUCED ? 1 : 0.6 + 0.4 * Math.sin(now.time * 3);
    P.alpha(beat, () => P.ring(V.orb[0], V.orb[1], V.orb[2] + 7, 1.4));
  }
  k.restore();
};
