import { RAD, TAU, lerp, range } from "./math.js";
import {
  S,
  all,
  along,
  arcband,
  bar,
  box,
  crescent,
  disc,
  half,
  polar,
  poly,
  resample,
  ribbon,
  ring,
  sizeOf,
} from "./shapes.js";

// ── the signs ───────────────────────────────────────────────────────────────
// Every answer is made of these: two dozen pictures from the sky, the sea and the weather.
// Each one is drawn about 480 units tall, with its middle at 0, 0.

/** a ball whose ring passes in front of it below the middle and behind it above */
const planet = () => {
  const R = 142,
    edge = (a, b, gap) => (x) => b * Math.sqrt(1 - (x / a) ** 2) + gap,
    /** what is left of the ball on one side of the ring, seen from the angle `from` */
    cap = (from, f, side) => {
      let n = 0;
      for (; side * (f(polar(R, from + n + 1)[0]) - polar(R, from + n + 1)[1]) > 0; n++);
      const arc = range(-n, n + 1).map((i) => polar(R, from + i)),
        [a, b] = [arc[arc.length - 1][0], arc[0][0]];
      return poly([...arc, ...range(1, 24).map((i) => [lerp(a, b, i / 24), f(lerp(a, b, i / 24))])]);
    },
    half1 = (a, b) => range(0, 73).map((i) => [a * Math.cos((i * 3.6 - 40) * RAD), b * Math.sin((i * 3.6 - 40) * RAD)]),
    band = poly([...half1(250, 86), ...half1(192, 48).reverse()]);
  return all(cap(0, edge(192, 48, -17), 1), cap(180, edge(250, 86, 17), -1), band).at(0, 0, -24);
};
/** the open dome of an observatory */
const dome = () => {
  const arc = (a, b) => range(0, 41).map((i) => polar(206, lerp(a, b, i / 40), 0, 6));
  return all(
    poly([...arc(-90, 8), [polar(206, 8)[0], 6]]),
    poly([[polar(206, 26)[0], 6], ...arc(26, 90)]),
    box(-236, 28, 472, 44),
    box(-190, 92, 380, 148).minus(box(-42, 142, 84, 98)),
  );
};
const wave = (y) => range(0, 49).map((i) => [lerp(-236, 236, i / 48), y + Math.sin((i / 48) * TAU * 1.5) * 40]);
const whirl = range(0, 66).map((i) => polar(16 + i * 3.25, i * 12.6));

export const SIGNS = {
  moon: crescent(236, 214, 118).at(50, 0),
  star: poly(range(0, 10).map((i) => polar(i % 2 ? 104 : 246, i * 36, 0, 18))),
  sun: all(
    disc(0, 0, 116),
    ...range(0, 8).map((i) =>
      poly([
        [-42, -146],
        [42, -146],
        [0, -246],
      ]).at(0, 0, i * 45),
    ),
  ),
  comet: all(
    disc(-196, 0, 92),
    bar(-84, -66, 176, -92, 46, 10),
    bar(-68, 0, 300, 0, 58, 10),
    bar(-84, 66, 176, 92, 46, 10),
  ).at(0, 0, -45),
  planet: planet(),
  spiral: ribbon(
    whirl.map((p) => [...p, 50]),
    { raw: true },
  ),
  ring: ring(0, 0, 236, 138),
  cloud: S(
    "M-150,140 C-262,140 -266,-10 -164,-24 C-166,-150 -22,-190 42,-100 C124,-150 212,-74 190,8 C264,24 256,140 156,140 Z",
  ),
  bolt: poly([
    [60, -244],
    [-150, 40],
    [-16, 40],
    [-76, 244],
    [150, -70],
    [14, -70],
  ]),
  drop: S(
    "M0,-244 C44,-150 160,-20 160,92 C160,180 90,240 0,240 C-90,240 -160,180 -160,92 C-160,-20 -44,-150 0,-244 Z",
  ),
  snowflake: all(
    ...range(0, 3).map((i) => box(-21, -244, 42, 488).at(0, 0, i * 60)),
    ...range(0, 6).map((i) => all(bar(0, -112, -74, -186, 38), bar(0, -112, 74, -186, 38)).at(0, 0, i * 60)),
  ),
  rainbow: all(...[244, 158, 72].map((r) => arcband(0, 122, r, r - 52, 180, 360))),
  umbrella: all(
    S(
      "M-240,20 C-230,-130 -120,-216 0,-216 C120,-216 230,-130 240,20 C200,-22 140,-22 120,20 C90,-22 30,-22 0,20 C-30,-22 -90,-22 -120,20 C-140,-22 -200,-22 -240,20 Z",
    ),
    ribbon([[0, -10, 34], [0, 170, 34], ...along(44, 176, 44, 180, 10, 34, 12)], { raw: true }),
  ),
  kite: all(
    ...[-1, 1].flatMap((s) => [
      poly([
        [s * 10, -222],
        [s * 10, -82],
        [s * 142, -82],
      ]),
      poly([
        [s * 10, -60],
        [s * 142, -60],
        [s * 10, 116],
      ]),
    ]),
    ribbon([
      [0, 122, 24],
      [36, 158, 24],
      [-26, 196, 24],
      [14, 240, 24],
    ]),
  ).at(0, 0, 20),
  bird: S(
    "M-240,-20 L-172,-58 C-160,-124 -82,-146 -34,-96 C20,-40 90,-20 240,-28 C200,20 170,40 120,50 C100,130 20,170 -60,150 L-60,236 L-96,236 L-96,140 C-150,110 -176,60 -176,-4 Z",
  ).minus(disc(-112, -62, 16)),
  boat: all(
    S("M-236,96 L236,96 C214,170 170,214 120,220 L-120,220 C-170,214 -214,170 -236,96 Z"),
    S("M-14,64 L-14,-236 C-110,-170 -176,-60 -190,64 Z"),
    S("M18,64 L18,-190 C86,-120 130,-30 140,64 Z"),
  ),
  anchor: all(
    ring(0, -178, 62, 28),
    box(-30, -124, 60, 330),
    box(-116, -92, 232, 54),
    arcband(0, 26, 216, 146, 14, 166),
    poly([
      [-236, 116],
      [-226, 0],
      [-136, 74],
    ]),
    poly([
      [236, 116],
      [226, 0],
      [136, 74],
    ]),
  ),
  waves: all(
    ...[-128, 0, 128].map((y) =>
      ribbon(
        wave(y).map((p) => [...p, 58]),
        { raw: true },
      ),
    ),
  ),
  bell: all(
    S(
      "M0,-230 C28,-230 44,-212 44,-190 C130,-160 140,-60 150,30 C156,90 176,120 200,150 L-200,150 C-176,120 -156,90 -150,30 C-140,-60 -130,-160 -44,-190 C-44,-212 -28,-230 0,-230 Z",
    ),
    half(0, 172, 56, 0, 180),
  ),
  hourglass: all(
    box(-164, -240, 328, 48),
    box(-164, 192, 328, 48),
    poly([
      [-130, -176],
      [130, -176],
      [20, 0],
      [130, 176],
      [-130, 176],
      [-20, 0],
    ]),
  ),
  eye: S("M-244,0 C-150,-150 150,-150 244,0 C150,150 -150,150 -244,0 Z")
    .minus(disc(0, 0, 86))
    .plus(disc(0, 0, 44)),
  telescope: all(
    bar(-78, 16, 176, -138, 122),
    bar(188, -146, 226, -169, 156),
    bar(-190, 84, -92, 25, 74),
    ...[-128, 0, 128].map((x) => bar(0, 34, x, 240, 36)),
  ),
  dome: dome(),
  crown: all(
    poly([
      [-184, 122],
      [-212, -88],
      [-112, 4],
      [0, -164],
      [112, 4],
      [212, -88],
      [184, 122],
    ]),
    disc(-212, -132, 34),
    disc(0, -208, 36),
    disc(212, -132, 34),
    box(-184, 154, 368, 60),
  ),
};
export const NAMES = Object.keys(SIGNS);

/** sign number i, h units tall */
export const sign = (() => {
  const made = new Map();
  return (i, h = 480) => {
    const id = i * 4096 + Math.round(h * 4);
    if (!made.has(id)) made.set(id, SIGNS[NAMES[i]].at(0, 0, 0, h / 480));
    return made.get(id);
  };
})();

/** how the signs are drawn with a string of stars, where an outline would show too much */
const TRACES = (() => {
  const arc = (r, a, b, x = 0, y = 0, n = 40) => range(0, n + 1).map((i) => polar(r, lerp(a, b, i / n), x, y)),
    turn = (l, a) =>
      l.map((p) =>
        p.map(([x, y]) => [
          x * Math.cos(a * RAD) - y * Math.sin(a * RAD),
          x * Math.sin(a * RAD) + y * Math.cos(a * RAD),
        ]),
      ),
    oval1 = range(0, 61).map((i) => [236 * Math.cos((i * 6 * Math.PI) / 180), 66 * Math.sin((i * 6 * Math.PI) / 180)]);
  return {
    ring: [arc(206, 0, 360)],
    sun: [arc(112, 0, 360), ...range(0, 8).map((i) => [polar(164, i * 45), polar(244, i * 45)])],
    comet: turn(
      [
        arc(84, 0, 360, -196, 0),
        [
          [-70, -66],
          [180, -90],
        ],
        [
          [-60, 0],
          [290, 0],
        ],
        [
          [-70, 66],
          [180, 90],
        ],
      ],
      -45,
    ),
    planet: turn([arc(136, 0, 360), oval1], -24),
    spiral: [whirl],
    snowflake: [
      ...range(0, 3).map((i) => [polar(240, i * 60), polar(240, i * 60 + 180)]),
      ...range(0, 6).map((i) => [polar(196, i * 60 - 24), polar(112, i * 60), polar(196, i * 60 + 24)]),
    ],
    rainbow: [218, 132, 46].map((r) => arc(r, -90, 90, 0, 122)),
    umbrella: [
      [
        [-236, 14],
        [-200, -102],
        [-112, -184],
        [0, -212],
        [112, -184],
        [200, -102],
        [236, 14],
        [118, -12],
        [0, 14],
        [-118, -12],
        [-236, 14],
      ],
      [
        [0, 14],
        [0, 176],
        [22, 214],
        [58, 214],
        [82, 180],
      ],
    ],
    kite: turn(
      [
        [
          [0, -240],
          [148, -70],
          [0, 128],
          [-148, -70],
          [0, -240],
        ],
        [
          [0, -240],
          [0, 128],
          [36, 162],
          [-26, 200],
          [14, 240],
        ],
        [
          [-148, -70],
          [148, -70],
        ],
      ],
      20,
    ),
    anchor: [
      arc(46, 0, 360, 0, -178),
      [
        [0, -132],
        [0, 212],
      ],
      [
        [-110, -66],
        [110, -66],
      ],
      [
        [-150, 66],
        [-222, 26],
        [-214, 110],
      ],
      arc(212, 262, 98, 0, 6),
      [
        [150, 66],
        [222, 26],
        [214, 110],
      ],
    ],
    waves: [-128, 0, 128].map(wave),
    hourglass: [
      [
        [-150, -224],
        [150, -224],
        [-150, 224],
        [150, 224],
        [-150, -224],
      ],
    ],
    eye: [
      range(0, 41).map((i) => [lerp(-240, 240, i / 40), -118 * Math.sin((i / 40) * Math.PI)]),
      range(0, 41).map((i) => [lerp(-240, 240, i / 40), 118 * Math.sin((i / 40) * Math.PI)]),
      arc(56, 0, 360),
    ],
    telescope: [
      [
        [-112, -40],
        [160, -206],
        [226, -100],
        [-44, 66],
        [-112, -40],
      ],
      [
        [-78, 16],
        [-196, 86],
      ],
      [
        [16, 32],
        [-116, 238],
      ],
      [
        [16, 32],
        [130, 238],
      ],
    ],
    dome: [
      [...arc(200, -90, 90, 0, 8), [-200, 8]],
      [
        [-176, 48],
        [-176, 232],
        [176, 232],
        [176, 48],
      ],
      [
        [40, -188],
        [40, 8],
      ],
    ],
  };
})();
/** a sign as a string of points, about `gap` apart */
export const beadsOf = (i, h, gap) => {
  const name = NAMES[i],
    lines = TRACES[name] || SIGNS[name].c.map((c) => [...c, c[0]]),
    o = [];
  for (const l of lines) {
    const q = l.map(([x, y]) => [(x * h) / 480, (y * h) / 480]);
    let n = 0;
    for (let j = 1; j < q.length; j++) n += Math.hypot(q[j][0] - q[j - 1][0], q[j][1] - q[j - 1][1]);
    if (n < gap) continue;
    for (const p of resample(q, Math.max(2, Math.round(n / gap) + 1)))
      if (o.every((r) => Math.hypot(r[0] - p[0], r[1] - p[1]) > gap * 0.55)) o.push(p);
  }
  return o;
};
/** signs side by side: a list of [sign, x, height], and how wide it all is */
export const inRow = (signs, h, gap) => {
  const w = signs.map((i) => sizeOf(sign(i, h))[0]),
    width = w.reduce((a, b) => a + b, 0) + gap * (signs.length - 1);
  let x = -width / 2;
  const row = signs.map((s, n) => {
    x += w[n] + (n ? gap : 0);
    return [s, x - w[n] / 2, h];
  });
  return { row, width };
};
