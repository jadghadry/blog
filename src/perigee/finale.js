import { FAST } from "./clock.js";
import { REDUCED, TAU, clamp, easeOut, hyp, lerp, mod, range, rng, smooth } from "./math.js";
import { all, blob, fitIn } from "./shapes.js";
import { NAMES, SIGNS, sign } from "./signs.js";
import { sky } from "./stage.js";

// ── the ending: the first morning ───────────────────────────────────────────
/** the moon comes up closer than ever, and every bird on the coast turns into signs in front of it */
export const FINALE = () => {
  const N = 480,
    T = 9.5,
    what = ["bird", "boat", "moon", "kite", "star", "anchor", "umbrella", "planet", "bell", "drop", "crown", "sun"],
    sets = {};
  /** N places spread evenly over a sign */
  const places = (id) =>
    sets[id] ||
    (sets[id] = (() => {
      const s = fitIn(SIGNS[id], 470, 330).at(0, -54),
        [a, b, c, d] = s.box,
        f = rng(id.length * 31 + 5);
      let q = Math.sqrt(((c - a) * (d - b)) / N),
        o = [];
      for (let t = 0; t < 70 && o.length < N; t++, q *= 0.965) {
        o = [];
        for (let y = b + q * 0.4, j = 0; y < d; y += q * 0.87, j++)
          for (let x = a + q * (0.25 + (j % 2) * 0.5); x < c; x += q)
            if (s.has(x, y)) o.push([x + (f() - 0.5) * q * 0.3, y + (f() - 0.5) * q * 0.3]);
      }
      while (o.length > N) o.splice(Math.floor(f() * o.length), 1);
      return o;
    })());
  const rise = (t) => (REDUCED ? -40 : lerp(530, -40, easeOut(t / 11))),
    rock = blob([
      [-92, 14],
      [-70, -10],
      [-34, -20],
      [8, -24],
      [44, -14],
      [78, -6],
      [104, 14],
      [40, 24],
      [-50, 24],
    ]),
    dome = sign(NAMES.indexOf("dome"), 104).at(0, -64);
  /** send every bird to a place, the left ones to the left */
  const call = (L, id) => {
    const b = L.data.b.slice().sort((p, q) => p.x - q.x),
      o = places(id)
        .slice()
        .sort((p, q) => p[0] - q[0]);
    b.forEach((p, i) => {
      [p.X, p.Y] = o[i % o.length];
    });
  };
  return {
    pol: 0,
    bare: true,
    moves: FAST,
    p: [],
    env: (L) =>
      sky({ s: [0.4, 0.02, 0.2], m: [0, rise(L.t), 268, 0.5], mb: [0.16, 0.62], sea: 236, deep: 0.52, glade: 0.95 }),
    init(L) {
      const r = rng(11);
      L.data.n = -1;
      L.data.s = 0;
      L.data.b = range(0, N).map(() => ({
        x: (r() < 0.5 ? -1 : 1) * (760 + r() * 620),
        y: -320 + r() * 360,
        u: 0,
        v: 0,
        q: r() * TAU,
        s: 5.4 + r() * 3.4,
        w: 6 + r() * 5,
        a: r() * TAU,
        d: Math.sqrt(r()) * 165,
        X: 0,
        Y: 0,
      }));
      if (REDUCED) {
        call(L, what[0]);
        L.data.b.forEach((p) => {
          p.x = p.X;
          p.y = p.Y;
        });
      }
    },
    stir(L, x, y, d) {
      const h = L.data;
      h.mx = x;
      h.my = y;
      h.s = Math.min(1, h.s + d * 0.012);
    },
    tick(L, dt) {
      const h = L.data,
        z = (L.t - 3) / T,
        n = Math.floor(z),
        f = z - n;
      h.s *= Math.exp(-dt * 1.7);
      if (n >= 0 && n !== h.n) {
        h.n = n;
        call(L, what[n % what.length]);
        if (REDUCED)
          h.b.forEach((p) => {
            p.x = p.X;
            p.y = p.Y;
          });
      }
      if (REDUCED) return;
      const g = n < 0 ? 0 : f < 0.74 ? smooth(0.02, 0.3, f) : 1 - smooth(0.76, 0.97, f);
      if (g > 0.98 && h.rang !== n) {
        h.rang = n;
        L.tell("bell", 0, -60, [0, 4, 7, 12, 9, 5][n % 6]);
      }
      const k = lerp(2.6, 15, g),
        c = lerp(1.9, 6, g);
      for (const p of h.b) {
        // on the loose they fly a slow figure of eight, each in its own place in the flock
        const a = L.t * 0.62 + p.q * 0.16,
          x = Math.sin(a) * 330 + Math.cos(p.a + L.t * 0.5) * p.d,
          y = -110 + Math.sin(a * 2) * 96 + Math.sin(p.a + L.t * 0.5) * p.d * 0.62,
          mx = p.x - (h.mx || 0),
          my = p.y - (h.my || 0),
          m = hyp(mx, my) + 1,
          w = h.s > 0.02 && m < 170 ? (1 - m / 170) * 5200 * h.s : 0;
        p.u += ((lerp(x, p.X, g) - p.x) * k - p.u * c + (mx / m) * w) * dt;
        p.v += ((lerp(y, p.Y, g) - p.y) * k - p.v * c + (my / m) * w) * dt;
        p.x += p.u * dt;
        p.y += p.v * dt;
      }
    },
    bg(P, L, t) {
      P.at(-338, 236, () => {
        P.lift(0.5, all(rock, dome));
        P.ink(all(rock, dome));
      });
      const x = 300 - mod(t * 3.2, 520),
        b = REDUCED ? 0 : Math.sin(t * 0.9);
      P.ink(sign(NAMES.indexOf("boat"), 56), x, 219 + b * 1.6, b * 2);
    },
    over(P, L, t) {
      const o = new Path2D();
      for (const p of L.data.b) {
        const s = p.s,
          f = REDUCED ? 0.1 : Math.sin(t * p.w + p.q) * 0.55,
          a = clamp(p.u / 900, -0.5, 0.5),
          y1 = -s * (0.42 + f);
        o.moveTo(p.x - s, p.y + y1 - s * a);
        o.quadraticCurveTo(p.x - s * 0.35, p.y - s * 0.5, p.x, p.y);
        o.quadraticCurveTo(p.x + s * 0.35, p.y - s * 0.5, p.x + s, p.y + y1 + s * a);
      }
      P.line(2.7, o);
    },
  };
};
