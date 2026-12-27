import { SLOW } from "./clock.js";
import { REDUCED, TAU, clamp, hyp, lerp, mod, range, rng, smooth } from "./math.js";
import { building, things } from "./observatory.js";
import { Pen, Still } from "./pen.js";
import { S, all, disc, polar, rbox } from "./shapes.js";
import { NAMES } from "./signs.js";
import { sky } from "./stage.js";
import { V } from "./state.js";

// ── how to play ─────────────────────────────────────────────────────────────
// The first time somebody pulls the moon near, it stays for a while, and this is written on it:
// three round views of the night, and a hand that shows what to do in each of them, one after the other.

/** light in the dark, while everything around it is ink on paper */
class Negative extends Pen {
  /** small pictures need stronger lines, and can do without those thinner than `fine` */
  constructor(k, bold = 1, fine = 0) {
    super(k);
    Object.assign(this, { bold, fine });
  }
  set(how) {
    const k = this.k,
      dark = how === "paper";
    k.globalCompositeOperation = dark ? "lighter" : "multiply";
    k.fillStyle = k.strokeStyle = dark ? "#f00" : `rgba(0,255,255,${how === "ink" ? 1 : clamp(how)})`;
  }
  line(w, ...o) {
    if (w >= this.fine) super.line(w * this.bold, ...o);
  }
  lift() {}
  soft(g, stops) {
    stops.forEach(([at, a]) => g.addColorStop(at, `rgba(0,255,255,${a})`));
    this.k.globalCompositeOperation = "multiply";
    this.k.fillStyle = g;
  }
  pool(a, x, y, rx, ry = rx) {
    const k = this.k;
    this.at(x, y, () => {
      k.scale(rx, ry);
      this.soft(k.createRadialGradient(0, 0, 0, 0, 0, 1), [
        [0, a],
        [1, 0],
      ]);
      k.beginPath();
      k.arc(0, 0, 1, 0, TAU);
      k.fill();
    });
  }
  fade(s, x0, y0, a0, x1, y1, a1) {
    this.soft(this.k.createLinearGradient(x0, y0, x1, y1), [
      [0, a0],
      [1, a1],
    ]);
    this.k.fill(s.path || s);
  }
}

// ── the hand ──
/** it points at 0, 0 */
const HAND = S(
    "M-8.5,9 C-8.5,-3.5 8.5,-3.5 8.5,9 L8.5,41 C9.5,33 23.5,33 24,42 L24,45 C25,38 38.5,38 39,47 L39,50 C40,44 52.5,45 52.5,54 L52.5,72 C52.5,87 47,92 45.5,104 L3,104 C2,95 -5,90 -12,82 C-20,72 -29,65 -33,57 C-37,49 -28,43.5 -21.5,49.5 C-17,53.5 -13,59 -8.5,62 Z",
  ),
  CUFF = rbox(-3, 104, 54, 17, 4),
  FOLDS = [
    [8.5, 41, 56],
    [24, 45, 58],
    [39, 50, 60],
  ];
/** x, y: where it points. r: how it is turned. down: 0 to 1, how firmly it presses */
const hand = (P, x, y, r, down) =>
  P.at(x, y, r, (SIZE / 121) * (1 - down * 0.1), () => {
    const it = all(HAND, CUFF);
    P.line(11, it, "paper");
    P.lift(0.9, it);
    P.body(HAND, 4.6);
    for (const [u, a, b] of FOLDS)
      P.line(3.6, [
        [u, a],
        [u, b],
      ]);
    P.ink(CUFF);
  });

// ── the three views, each of them in a circle with radius 100 ──
// ground: what never changes. view: what does. hand: where it is.
const LOOP = 12.5, // seconds
  SIZE = 60; // how tall the hand is
const at = (name) => NAMES.indexOf(name);
/** a way through places [when, x, y, turn], with rests in between */
const walk = (t, way) => {
  let n = 0;
  while (n < way.length - 2 && t > way[n + 1][0]) n++;
  const [[a, ...from], [b, ...to]] = way.slice(n),
    f = smooth(Math.max(a, b - 0.8), b, t);
  return from.map((v, i) => lerp(v, to[i], f));
};
/** 1 for a moment, when something is pressed at time s */
const push = (t, s) => smooth(s - 0.16, s, t) * smooth(s + 0.34, s + 0.12, t);
/** at the end everything goes back to where it was */
const back = (t) => smooth(LOOP - 0.1, LOOP - 1, t);
/** a ring that runs away from a finger */
const ping = (N, t, s, x, y) => {
  const u = (t - s) / 0.9;
  if (u > 0 && u < 1) N.alpha(1 - u, () => N.ring(x, y, 8 + 30 * u, 2.6));
};

const TELESCOPE = [10, 14],
  small = (N, f) => N.at(0, 3, 0, 0.198, f);
const pick = {
  ground: (N) => small(N, building),
  view(N, t, time) {
    small(N, () => things(N, time));
    ping(N, t, 1.5, ...TELESCOPE);
  },
  hand: (t) => [
    ...walk(t, [
      [0, 34, 36, -20],
      [1.4, ...TELESCOPE, -20],
      [LOOP - 0.9, ...TELESCOPE, -20],
      [LOOP, 34, 36, -20],
    ]),
    push(t, 1.5),
  ],
};

const STARS = (() => {
    const r = rng(21);
    return range(0, 34).map(() => [...polar(96 * Math.sqrt(r()), r() * 360), 0.7 + 1.5 * r() ** 3]);
  })(),
  CLOUD = S(
    "M-66,26 C-92,26 -94,-8 -68,-12 C-66,-38 -34,-46 -20,-28 C-8,-52 32,-50 36,-24 C54,-36 78,-22 72,-4 C94,0 92,26 70,26 Z",
  ),
  FOUND = [at("star"), at("bird")],
  /** how far the cloud has been pulled aside */
  drift = (t) => 122 * smooth(3.1, 4.7, t) * back(t);
const play = {
  ground(N) {
    for (const [x, y, r] of STARS) if (y < 52) N.dot(x, y, r);
    FOUND.forEach((s, i) => N.sign(s, -46 + i * 50, -14, 40));
    // the sea
    for (const [y, a, b] of [
      [58, -90, 90],
      [68, -50, 34],
      [76, -20, 52],
    ])
      N.line(1.8, [
        [a, y],
        [b, y],
      ]);
  },
  view(N, t) {
    N.at(-20 + drift(t), -5, 0, 0.86, () => {
      N.line(9, CLOUD, "paper");
      N.body(CLOUD, 3.4, 0.14);
      N.fade(CLOUD, 0, 30, 0.5, 0, -20, 0);
    });
  },
  // it comes from below, pulls the cloud aside, and lets go
  hand: (t) => [
    -52 + drift(t) + 14 * (1 - smooth(2.2, 2.9, t) * back(t)),
    2 + 26 * (1 - smooth(2.2, 2.9, t) * back(t)),
    -10,
    smooth(2.9, 3.1, t) * smooth(5, 4.8, t),
  ],
};

const RING = ["star", "drop", "bird", "anchor", "sun", "bell", "bolt", "ring", "kite"].map(at),
  seat = (n) => polar(70, n * 40),
  PRESSED = [6.1, 7.3, 8.5]; // the star, the bird, the moon
const answer = {
  ground: (N) => RING.forEach((s, n) => N.sign(s, ...seat(n), 23)),
  view(N, t) {
    const gone = back(t),
      lit = smooth(PRESSED[2], PRESSED[2] + 0.7, t) * gone,
      on = (i) => smooth(PRESSED[i], PRESSED[i] + 0.15, t) * gone;
    if (lit) {
      N.pool(0.5 * lit, 0, 0, 58);
      N.paper(disc(0, 0, 27));
      N.fill(lit, disc(0, 0, 27));
      N.at(0, 0, () => {
        for (const [x, y, r] of [
          [-9, -7, 8],
          [4, -13, 5],
          [9, 5, 7],
          [-5, 11, 4],
        ])
          N.alpha(0.24 * lit, () => N.paper(disc(x, y, r)));
      });
    }
    N.ring(0, 0, 27, 1.8);
    if (on(0)) N.alpha(on(0), () => N.ring(...seat(0), 18, 1.8));
    if (on(1)) {
      const [a, b] = [seat(0), seat(2)],
        l = hyp(b[0] - a[0], b[1] - a[1]),
        f = smooth(PRESSED[1], PRESSED[1] + 0.4, t),
        from = 18 / l,
        to = 1 - 17 / l,
        way = (u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u)];
      N.alpha(gone, () => {
        N.line(1.8, [way(from), way(lerp(from, to, f))]);
        N.dot(...way(lerp(from, to, f)), 3);
      });
    }
  },
  // it waits between two signs, where it covers none of them
  hand: (t) => [
    ...walk(t, [
      [0, 42, 50, -31],
      [5.2, 42, 50, -31],
      [PRESSED[0] - 0.1, 0, -64, -14],
      [PRESSED[1] - 0.1, 69, -6, 0],
      [PRESSED[2] - 0.1, 3, 5, -31],
      [LOOP - 0.9, 3, 5, -31],
      [LOOP, 42, 50, -31],
    ]),
    Math.max(...PRESSED.map((s) => push(t, s))),
  ],
};

const VIEWS = [pick, play, answer],
  FIELD = disc(0, 0, 100),
  negative = (k, i) => (i ? new Negative(k) : new Negative(k, 1.8, 2.1));

export const HOW = () => {
  const grounds = VIEWS.map(() => new Still([-108, -108, 216, 216]));
  return {
    pol: 0,
    bare: true,
    moves: SLOW,
    p: [],
    /** the moon is so near that only the corners of the window are still night, once it has come to rest */
    env(L) {
      const r = 0.92 + (REDUCED ? 0 : 0.6 * Math.exp(-L.t * 2.4));
      return sky({
        s: [0.97, 0.97, 0],
        m: [0, (V.h / 2 - V.cy) / V.scale, (hyp(V.w, V.h) / 2 / V.scale) * r, 0.5],
        mb: [0, 0.3],
      });
    },
    over(P, L) {
      const { k } = P,
        t = REDUCED ? 10 : mod(Math.max(0, L.t - 0.6), LOOP),
        time = REDUCED ? 1 : L.t,
        /** runs f for each of the three, in its own place (see ui.js) */
        each = (f) =>
          L.data.at?.forEach((v, i) => {
            k.save();
            k.setTransform(v.k, 0, 0, v.k, v.cx * v.dpr, v.cy * v.dpr);
            f(VIEWS[i], i, v);
            k.restore();
          });
      each(({ ground }, i, v) =>
        grounds[i].put(P, v, 0, (G) => {
          G.lift(0.7, FIELD);
          G.ink(FIELD);
          G.clip(FIELD, () => ground(negative(G.k, i)));
          G.line(1.6, disc(0, 0, 106));
        }),
      );
      each(({ view }, i) => P.clip(FIELD, () => view(negative(k, i), t, time)));
      // the hands lie on top of everything
      each(({ hand: way }) => hand(P, ...way(t)));
    },
  };
};
