import { SLOW } from "./clock.js";
import { RAD, REDUCED, clamp, lerp, mod, range, rng, smooth } from "./math.js";
import { Still, curveOf, ticks } from "./pen.js";
import { glint } from "./riddles/shared.js";
import { Save } from "./save.js";
import { NONE, all, blob, box, crescent, disc, line, oval, polar, poly, rbox } from "./shapes.js";
import { NAMES, sign } from "./signs.js";
import { RIDDLES, dark, thing } from "./stage.js";
import { V, fx, now } from "./state.js";

// ── the observatory ─────────────────────────────────────────────────────────
// It stands on a rock in the sea, and one can look right into it: ten things, and each of them opens a riddle.
// The moon over it is the score: new when nothing is solved, full after ten.

// ── the building: round, and seen a little from above ──
const WIDE = 456, // half its width
  DEEP = 146, // half its depth, as far as one can see it
  HIGH = 432, // from the rim to the top of the dome
  RIM = 72, // where the wall ends and the dome begins
  FLOOR = 206;
/** a point on the round wall at height y; a counts from the middle of the back */
const wall = (a, y) => [Math.sin(a * RAD) * WIDE, y - Math.cos(a * RAD) * DEEP];
/** a point of the dome, f degrees above the rim */
const vault = (a, f) => {
  const c = Math.cos(f * RAD);
  return [Math.sin(a * RAD) * WIDE * c, RIM - Math.sin(f * RAD) * HIGH - Math.cos(a * RAD) * DEEP * c];
};
const sweep = (a, b, f, n = 36) => range(0, n + 1).map((i) => f(lerp(a, b, i / n)));

const floor = oval(0, FLOOR, WIDE, DEEP),
  /** the closed part of the dome, on both sides of the opening */
  shell = all(
    ...[-1, 1].map((s) =>
      poly([
        ...sweep(-90 * s, 0, (a) => polar(WIDE, a, 0, RIM)),
        ...sweep(90, 0, (f) => vault(-30 * s, f)),
        ...sweep(-30 * s, -90 * s, (a) => wall(a, RIM), 12),
      ]),
    ),
  ),
  back = poly([...sweep(-90, 90, (a) => wall(a, RIM)), ...sweep(90, -90, (a) => wall(a, FLOOR))]),
  plinth = poly([...sweep(90, 270, (a) => wall(a, FLOOR)), ...sweep(270, 90, (a) => wall(a, FLOOR + 34))]),
  table = box(176, 104, 268, 20),
  legs = [190, 414].map((x) =>
    poly([
      [x, 124],
      [x + 16, 124],
      [x + 13, 258],
      [x + 3, 258],
    ]),
  );
/** the shore of the rock, once round the front from right to left; more is further out */
const shore = (more) => {
  const r = rng(5);
  return range(0, 41).map((i) => {
    const a = (90 + i * 4.5) * RAD,
      rough = i % 40 ? 1 + (r() - 0.5) * 0.07 : 1;
    return [Math.sin(a) * (470 * rough + more), 322 - Math.cos(a) * (122 * rough + more * 0.5)];
  });
};
const rock = poly([...shore(0), [-466, 288], [-440, 236], [440, 236], [464, 284]]),
  cracks = (() => {
    const r = rng(8);
    return range(0, 26).map((i) => {
      const a = 98 + i * 6.6,
        [x, y] = wall(a, FLOOR + 40),
        l = 14 + r() * 34;
      return [
        [x, y + 4 + r() * 8],
        [x * 1.02 + (r() - 0.5) * 14, y + 4 + l * 0.5],
        [x * 1.03 + (r() - 0.5) * 22, y + 8 + l],
      ];
    });
  })();

export const building = (P) => {
  P.lift(0.3, rock);
  P.paper(rock);
  P.fade(rock, -470, 0, 0.03, 470, 0, 0.17);
  P.line(3.4, shore(0));
  cracks.forEach((c) => P.line(2, c, 0.5));
  // plinth, floor and wall
  P.lift(0.3, all(plinth, floor, back));
  P.paper(all(plinth, floor, back));
  P.tone(0.2, plinth);
  range(0, 21).forEach((i) => {
    const a = 95 + i * 8.5;
    P.line(1.8, [wall(a, FLOOR + (i % 2 ? 17 : 0)), wall(a, FLOOR + (i % 2 ? 34 : 17))], 0.7);
  });
  P.line(
    1.6,
    sweep(90, 270, (a) => wall(a, FLOOR + 17)),
    0.6,
  );
  P.line(
    4,
    sweep(90, 270, (a) => wall(a, FLOOR + 34)),
  );
  P.tone(0.05, floor);
  for (const q of [0.76, 0.5]) P.line(1.6, oval(0, FLOOR, WIDE * q, DEEP * q), 0.42);
  for (let a = 0; a < 360; a += 15) {
    const [x, y] = [Math.sin(a * RAD), Math.cos(a * RAD)];
    P.line(
      1.5,
      [
        [x * WIDE * 0.5, FLOOR + y * DEEP * 0.5],
        [x * WIDE, FLOOR + y * DEEP],
      ],
      0.34,
    );
  }
  P.tone(0.1, back);
  for (const a of [-72, -52, -30, 30, 52, 72]) P.line(2.6, [wall(a, RIM), wall(a, FLOOR)], 0.55);
  P.line(
    2.4,
    sweep(-90, 90, (a) => wall(a, RIM + 13)),
    0.6,
  );
  P.line(
    4.6,
    sweep(-90, 90, (a) => wall(a, RIM)),
  );
  P.line(5.4, floor);
  // the dome, open in the middle
  P.tone(0.075, shell);
  for (const [a, w] of [
    [30, 5.4],
    [52, 3],
    [72, 3],
  ])
    for (const s of [-1, 1])
      P.line(
        w,
        sweep(0, 90, (f) => vault(a * s, f)),
        w > 5 ? "ink" : 0.75,
      );
  for (const f of [22, 44, 64])
    for (const s of [-1, 1])
      P.line(
        2.2,
        sweep(30, 90, (a) => vault(a * s, f)),
        0.62,
      );
  P.line(7, [[-WIDE, FLOOR], ...sweep(-90, 90, (a) => polar(WIDE, a, 0, RIM), 60), [WIDE, FLOOR]]);
  // a table for the small things
  legs.forEach((l) => P.body(l, 3.4, 0.1));
  P.lift(0.36, table);
  P.body(table, 4, 0.34);
};

const house = new Still([-480, -390, 960, 840]);
/** the water round the rock */
const SHORES = [12, 28, 50].map((o, n) =>
  shore(o)
    .map((q, i) => [...q, i * 1.1 + n * 2])
    .slice(3 + n * 3, 38 - n * 4),
);
const surf = (P, t) =>
  SHORES.forEach((l, n) =>
    P.line(
      2.2 - n * 0.4,
      l.map(([x, y, a]) => [x, y + Math.sin(a + t * 0.9) * 2.2]),
      0.75 - n * 0.2,
    ),
  );

// ── the ten things in it, in the order of the riddles ──
/** black, with a bright edge and a little light on it */
const dim = (P, s, a = 0.16, w = 4) => {
  P.lift(0.4, s);
  P.body(s, w, a);
};
/** white, cut out of the night */
const bright = (P, s, w = 8) => {
  P.lift(0.5, s);
  P.line(w, s, "paper");
  P.ink(s);
};
const still = (v) => (REDUCED ? 0 : v);
/** from the sun through the stars to the moon */
const WAY = [
  [-52, 46],
  [-74, -42],
  [-14, -18],
  [2, -84],
  [58, -46],
  [20, 26],
  [66, 66],
];
const tube = all(box(-176, -34, 330, 68), box(154, -42, 30, 84)),
  chart = poly([
    [-128, 30],
    [104, 38],
    [84, -34],
    [-92, -38],
  ]),
  card = rbox(-92, -52, 184, 104, 5),
  nine = range(0, 9).map((i) => polar(62, i * 40 + 14)),
  hexagon = poly(range(0, 6).map((i) => polar(22, i * 60))),
  /** the cells of a small honeycomb: the one in the middle, then the six round it */
  comb = [[[0, 0], -1], ...range(0, 6).map((k) => [polar(38, 30 + k * 60), k])];

/** [what a finger can hit, x, y, where the little moon goes, how it looks] */
const THINGS = [
  // a line that finds its way from the sun through the stars to a little moon
  [
    box(-100, -100, 190, 192),
    ...[-236, -172],
    [88, -84],
    (P, t) => {
      const [sun, ...stars] = WAY,
        moon = stars.pop(),
        u = Math.min(1, mod(t * 0.05 + 0.75, 1) * 1.6) * (WAY.length - 1),
        n = Math.min(Math.floor(u), WAY.length - 2),
        [from, to] = WAY.slice(n),
        way = [...WAY.slice(0, n + 1), [lerp(from[0], to[0], u - n), lerp(from[1], to[1], u - n)]];
      P.line(13, way, "paper");
      P.line(3.6, way);
      stars.forEach(([x, y], i) => {
        P.paper(disc(x, y, 13));
        if (i < u - 1) P.ink(glint, x, y, 0, 0.8);
        else P.ring(x, y, 7, 2.6);
      });
      // the sun is only an outline, like the moon: it must not outshine the other things
      P.paper(disc(...sun, 42));
      P.tone(0.16, disc(...sun, 20));
      P.ring(...sun, 20, 2.6);
      for (let i = 0; i < 12; i++) {
        const r = (i % 2 ? 34 : 39) + Math.sin(t * 0.7 + i) * 1.6;
        P.line(2.4, [polar(27, i * 30, ...sun), polar(r, i * 30, ...sun)]);
      }
      P.paper(disc(...moon, 25));
      P.ring(...moon, 20, 2.6);
      P.ink(crescent(20, 18, 9), ...moon);
    },
  ],
  // meteors, and all of them come from the same place: there lies the little moon
  [
    poly([
      [14, -26],
      [-196, 8],
      [-226, 50],
      [-218, 142],
      [-112, 172],
      [22, 22],
    ]),
    ...[112, -316],
    [0, 0],
    (P, t) =>
      [
        [148, 56, 128, 3],
        [126, 62, 88, 2],
        [168, 50, 98, 4],
      ].forEach(([a, s, l, n], i) => {
        const u = Math.min(1, mod(t * 0.3 + i * 0.37, 1) * 1.7),
          z = REDUCED ? 1 : Math.sin(Math.PI * u);
        P.at(0, 0, a, () =>
          P.alpha(0.35 + 0.65 * z, () => {
            P.ink(
              poly([
                [s, -0.8],
                [s + l, -5],
                [s + l + 8, 0],
                [s + l, 5],
                [s, 0.8],
              ]),
            );
            for (let j = 0; j < n; j++) P.dot(s + l + 20 + j * 12, 0, 3.6);
          }),
        );
      }),
  ],
  // a chart of the sky that turns
  [
    all(disc(0, 0, 82), box(-60, 70, 120, 150)),
    ...[-350, 36],
    [66, -62],
    (P, t) => {
      for (const x of [-56, 56])
        P.line(8, [
          [x * 0.35, 60],
          [x, 210],
        ]);
      P.line(8, [
        [-74, 86],
        [74, 86],
      ]);
      bright(P, disc(0, 0, 78), 9);
      P.paper(disc(0, 0, 66));
      ticks(P, 0, 0, 77, 36, 7, 1.4, "paper");
      P.at(0, 0, t * 2, () => {
        for (let i = 0; i < 46; i++)
          P.dot(...polar(8 + ((i * 47) % 56), i * 137.5), 1.4 + (i % 5 === 0 ? 2.4 : (i % 3) * 0.5));
        P.line(2, [polar(20, 40), polar(38, 80), polar(46, 110), polar(30, 140)]);
      });
      P.line(5, oval(4, -10, 40, 32), "ink", 0, 0, -14);
    },
  ],
  // four planets on arms
  [
    all(oval(0, -44, 104, 40), box(-24, -40, 48, 176)),
    ...[-172, 128],
    [86, -84],
    (P, t) => {
      const orbits = [
        [40, 1.1, 8],
        [68, 0.62, 13],
        [98, 0.34, 9],
      ];
      P.pool(0.2, 0, 136, 70, 12);
      P.body(
        poly([
          [-34, 134],
          [34, 134],
          [20, 116],
          [-20, 116],
        ]),
        4,
        0.3,
      );
      P.line(9, [
        [0, 116],
        [0, -40],
      ]);
      orbits.forEach(([r]) => P.line(2.6, oval(0, -44, r, r * 0.34), 0.8));
      P.pool(0.8, 0, -44, 44);
      P.ink(disc(0, -44, 17));
      P.lift(1, disc(0, -44, 13));
      orbits.forEach(([r, v, s], i) => {
        const a = t * v + i * 2,
          x = Math.cos(a) * r,
          y = -44 + Math.sin(a) * r * 0.34;
        P.line(7, disc(x, y, s), "paper");
        P.ink(disc(x, y, s));
        if (i === 1) P.line(3, oval(x, y, s * 1.8, s * 0.5));
      });
    },
  ],
  // a mirror like a honeycomb, hanging from the dome: what lies opposite lights up together
  [
    box(-62, -92, 124, 152),
    ...[334, -82],
    [-52, -46],
    (P, t) => {
      P.line(2.2, [
        [-19, -52],
        [0, -91],
        [19, -52],
      ]);
      for (const [q] of comb) P.line(9, hexagon, "paper", ...q);
      for (const [q, k] of comb) {
        const u = k < 0 ? 1 : smooth(0.25, 0.75, 0.5 + 0.5 * Math.sin(t * 0.5 + (k % 3) * 2.1));
        P.paper(hexagon, ...q);
        P.line(2.4, hexagon, "ink", ...q, 0, 0.88);
        if (u) P.ink(hexagon, ...q, 0, u);
      }
    },
  ],
  // starlight, taken apart into bands
  [
    card,
    ...[216, 258],
    [84, -44],
    (P) => {
      P.pool(0.2, 0, 58, 104, 11);
      P.lift(0.5, card);
      P.line(8, card, "paper");
      P.body(card, 4.6);
      [0, -12, 9, 19].forEach((o, i) => {
        const y = -42 + i * 22,
          w = box(-80, y, 160, 17);
        P.fade(w, -80, 0, 0.95, 80, 0, 0.5);
        for (const q of [-50, -35, -4, 24, 31]) P.paper(box(q + o, y, 4, 17));
      });
    },
  ],
  // the telescope
  [
    all(tube.at(20, -30, -42), box(-40, 60, 90, 130)),
    ...[42, 50],
    [136, -170],
    (P, t) => {
      P.pool(0.24, 6, 190, 130, 18);
      dim(
        P,
        poly([
          [-54, 188],
          [66, 188],
          [34, 40],
          [-20, 40],
        ]),
        0.24,
        5,
      );
      P.line(3, [
        [-34, 150],
        [46, 150],
      ]);
      dim(P, disc(8, 20, 38), 0.5, 5);
      P.at(20, -14, -42 + Math.sin(t * 0.22) * 2.4, () => {
        bright(P, tube, 10);
        for (const x of [-120, -30, 96, 154])
          P.paper(
            line(
              [
                [x, -34],
                [x, 34],
              ],
              5,
              false,
            ),
          );
        for (const [a, b] of [
          [-108, -42],
          [-18, 84],
        ])
          P.paper(
            line(
              [
                [a, -18],
                [b, -18],
              ],
              4,
            ),
          );
        const eye = all(box(-206, -18, 32, 36), box(-226, -12, 22, 24)),
          finder = box(-90, -56, 120, 13);
        for (const s of [eye, finder]) {
          P.line(6, s, "paper");
          P.ink(s);
        }
        for (const x of [-70, 10])
          P.line(5, [
            [x, -44],
            [x, -34],
          ]);
      });
      P.dot(8, 20, 13);
      P.paper(disc(8, 20, 6));
    },
  ],
  // nine stars and a comet
  [
    disc(0, 0, 84),
    ...[188, -204],
    [66, -60],
    (P) => {
      nine.forEach(([x, y], i) => {
        const s = i % 4 === 1 ? 1.25 : 0.95;
        P.ink(poly(range(0, 8).map((j) => polar((j % 2 ? 2.6 : 13) * s, j * 45 + 14, x, y))));
      });
      const [x, y] = nine[2];
      P.line(2.6, curveOf([nine[6], nine[8], nine[4], nine[2]]), 0.9);
      P.pool(0.9, x, y, 26);
      P.dot(x, y, 7);
    },
  ],
  // a chart of islands
  [
    chart,
    ...[-76, 300],
    [88, -26],
    (P, t) => {
      bright(P, chart);
      P.clip(chart, () => {
        const z = Math.sin(t * 0.5) * 3;
        for (const [x, y, w, h] of [
          [-70, 4, 32, 13],
          [-6, -14, 26, 10],
          [48, 10, 30, 12],
          [10, 22, 20, 7],
        ]) {
          const s = blob(
            [
              [-w, 0],
              [-w * 0.5, -h],
              [w * 0.3, -h * 0.8],
              [w, 0],
              [w * 0.4, h],
              [-w * 0.5, h * 0.8],
            ].map(([a, b]) => [x + a, y + b]),
          );
          P.paper(s);
          P.line(2.4, s, "paper", -x * 0.22, -y * 0.22 + z * 0.3, 0, 1.22);
        }
        P.line(
          4,
          curveOf([
            [-60, 2],
            [-30, 0],
            [-6, -12],
            [26, 0],
            [48, 8],
          ]),
          "paper",
        );
      });
      const roll = oval(-112, -4, 12, 36);
      P.line(6, roll, "paper");
      P.body(roll, 4, 0.3);
    },
  ],
  // the wheel of a secret writing
  [
    disc(0, 0, 60),
    ...[310, 42],
    [46, -46],
    (P, t) => {
      const some = ["star", "boat", "bolt", "ring", "drop", "bell", "sun", "eye", "bird"].map((n) => NAMES.indexOf(n));
      bright(P, disc(0, 0, 58));
      some.forEach((s, i) => P.paper(sign(s, 17), ...polar(46, i * 40), i * 40));
      P.at(0, 0, Math.floor(t * 0.8) * 40 + 40 * smooth(0.6, 1, mod(t * 0.8, 1)), () => {
        P.paper(disc(0, 0, 34));
        P.line(3, disc(0, 0, 32));
        some.forEach((_, i) => P.ink(sign(some[(i * 4 + 2) % 9], 13), ...polar(23, i * 40), i * 40));
        P.ink(
          poly([
            [0, -15],
            [6, -4],
            [-6, -4],
          ]),
        );
        P.dot(0, 0, 4);
      });
    },
  ],
];

/** all ten of them, for a small picture */
export const things = (P, t) =>
  THINGS.forEach(([, x, y, , art], i) => P.at(x, y, i === 5 ? -4 : 0, () => art(P, t)));

/** the mark on things that are done: a little moon */
const done = (P, x, y) => {
  P.lift(0.6, disc(x, y, 23));
  P.paper(disc(x, y, 22));
  P.dot(x, y, 18);
  P.paper(crescent(12, 11, 6.4), x + 2.4, y);
};
/** is riddle i solved, and has its dust reached the moon? */
export const shining = (i) => Save.solved.has(i) && now.fly?.i !== i;
/** how the moon stands after n riddles: 0 is new, 0.5 is full */
export const phase = (n) => lerp(0.07, 0.5, n / RIDDLES.length);
/** the moon over the observatory, in units */
const moonAt = () => [(V.moon[0] - V.cx) / V.scale, (V.moon[1] - V.cy) / V.scale, V.moon[2] / V.scale];

export const OBSERVATORY = () => ({
  pol: 1,
  bare: true,
  moves: SLOW,
  env() {
    const full = fx.wax / RIDDLES.length;
    return dark({
      s: [0, 0.15, 0.06],
      m: [...moonAt(), phase(Save.solved.size - (now.fly ? 1 : 0))],
      mb: [lerp(0.08, 0.34, full), 0.3],
      sea: 292,
      deep: 0.12,
      glade: lerp(0.3, 1, full),
    });
  },
  bg(P, L, t) {
    house.put(P, L.view, 0, building);
    surf(P, still(t));
    const bob = Math.sin(still(t) * 0.9);
    P.sign(NAMES.indexOf("boat"), -404, 446 + bob * 1.6, 54, "ink", bob * 2);
  },
  p: [
    ...THINGS.map(([s, x, y, mark, art], i) =>
      thing(s, [x, y, i === 5 ? -4 : 0], {
        mv: "door",
        riddle: i,
        mark,
        raise: false,
        exact: true,
        flat: true,
        art: (P, p, L) => art(P, still(L.t + 1)),
        tap: (p, L) => (L.data.open = i),
      }),
    ),
    // once it is full, the moon opens the ending
    thing(NONE, [0, 0, 0], {
      mv: "door",
      raise: false,
      flat: true,
      hull: () => (Save.end ? disc(...moonAt()) : NONE),
      tap: (p, L) => (L.data.end = true),
    }),
  ],
  over(P, L) {
    for (const p of L.ps)
      if (shining(p.d.riddle)) done(P, clamp(p.X + p.d.mark[0], -428, 428), clamp(p.Y + p.d.mark[1], -356, 356));
  },
});
