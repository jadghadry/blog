import { dotted } from "../dice.js";
import { RAD, angDiff, hyp, lerp, noise2, range } from "../math.js";
import { Still } from "../pen.js";
import { all, box, contour, disc, landAt, polar, poly } from "../shapes.js";
import { NAMES } from "../signs.js";
import { SHEET, blank, ground, riddle, thing } from "../stage.js";
import { far, foot } from "./shared.js";

// the sea floor is a grid of heights, c units apart
const c = 11,
  W = 85,
  H = 72,
  [X0, Y0] = [-462, -390],
  X = Float32Array.from({ length: W * H }, (_, k) => X0 + (k % W) * c),
  Y = Float32Array.from({ length: W * H }, (_, k) => Y0 + Math.floor(k / W) * c),
  LOW = 0.4,
  HIGH = 0.9,
  RING = 270,
  /** how high the water stands d units away from the moon: it gathers there, and is missing in a ring around it */
  tide = (d) => Math.min(HIGH, LOW + Math.abs(d - RING) * 0.0022),
  /** the edge of the land, or of any other height */
  edge = (F, v) => contour(F, W, H, X0, Y0, c, v),
  /** a bank of sand is lowest in the middle; t runs from one end to the other */
  ends = (t) => 1.1 * Math.abs(2 * t - 1) ** 5,
  // places for the moon: a coarse grid, for the dealer and for the hints
  [FX, FY] = [410, 340],
  MOONS = range(0, 143).map((n) => [lerp(-FX, FX, (n % 13) / 12), lerp(-FY, FY, Math.floor(n / 13) / 10)]),
  // two parts of the picture that stay the same: the water around the moon, and all the sand there is
  depth = new Still([-880, -740, 1760, 1480], 8),
  sand = new Still(ground.box),
  /** deep water is dark */
  deep = (P) =>
    P.halo(box(-880, -740, 1760, 1480), 0, 0, 640, (q) =>
      lerp(0.02, q * 640 < RING ? 0.55 : 0.3, (tide(q * 640) - LOW) / (HIGH - LOW)),
    ),
  moon = disc(0, 0, 44),
  seas = [disc(-13, -13, 11), disc(14, 9, 9), disc(-6, 18, 6)],
  [DOME, BOAT] = ["dome", "boat"].map((n) => NAMES.indexOf(n)),
  /** eight arrows round the middle */
  arrows = (from, to, wide) =>
    all(...range(0, 8).map((i) => poly([polar(from, i * 45 - wide), polar(to, i * 45), polar(from, i * 45 + wide)]))),
  [OUT, IN] = [arrows(37, 49, 11), arrows(51, 39.5, 10)];

riddle(
  "low water",
  [
    "The moon decides who may visit whom.",
    "The moon gathers the water, and in a ring around it the sand falls dry. Find the way from the observatory to the boat, and press the islands in that order.",
  ],
  (R) => {
    const K = R.int(4, 5), // how many islands lie on the way
      spots = dotted(R, 10, 200, { x0: -385, x1: 385, y0: -315, y1: 312 }),
      /** two banks of sand have to keep apart */
      clash = ([a, b], [d, e], room, turn) => {
        const m = [a, b].find((i) => i === d || i === e);
        if (m === undefined)
          return range(0, 9).some((n) => {
            const p = [0, 1].map((i) => lerp(spots[a][i], spots[b][i], n / 8));
            return far(p, foot(p, spots[d], spots[e])) < room;
          });
        const [g, h] = [a === m ? b : a, d === m ? e : d].map(
          (i) => Math.atan2(spots[i][1] - spots[m][1], spots[i][0] - spots[m][0]) / RAD,
        );
        return Math.abs(angDiff(g, h)) < turn;
      },
      pairs = range(0, 100)
        .map((n) => [Math.floor(n / 10), n % 10])
        .filter(([a, b]) => {
          const [p, q] = [spots[a], spots[b]];
          return a < b && far(p, q) < 340 && spots.every((s, k) => k === a || k === b || far(s, foot(s, p, q)) > 120);
        });
    // sand joins all ten islands like the branches of a tree, so that only one way leads from one to another
    let links, way;
    for (let t = 0; !way; t++) {
      if (t > 60) throw new Error("no way");
      const tree = range(0, 10);
      links = [];
      for (const l of R.shuffle(pairs)) {
        const [a, b] = l.map((i) => tree[i]);
        if (a === b || links.some((q) => clash(l, q, 86, 50))) continue;
        links.push(l);
        tree.forEach((g, i) => g === b && (tree[i] = a));
      }
      const walks = (i, from) =>
        links
          .filter((l) => l.includes(i) && !l.includes(from))
          .flatMap((l) => walks(l[0] === i ? l[1] : l[0], i).map((w) => [i, ...w]))
          .concat([[i]]);
      if (links.length === 9) way = R.pick(range(0, 10).flatMap((i) => walks(i).filter((w) => w.length === K + 2)));
    }
    // and some banks only look as if they led somewhere
    const lies = [];
    for (const l of R.shuffle(pairs))
      if (!links.includes(l) && ![...links, ...lies].some((q) => clash(l, q, 74, 34))) lies.push(l);
    const banks = [...links, ...lies].map(([a, b], i) => {
        const [p, q] = [spots[a], spots[b]],
          d = far(p, q),
          [dx, dy] = [(q[0] - p[0]) / d, (q[1] - p[1]) / d],
          turn = R.at(0, 6),
          bend = (t) => Math.sin(t * Math.PI * 2 + turn) * 15 * Math.sin(t * Math.PI),
          line = range(1, 20).map((n) => {
            const t = n / 20;
            return [p[0] + dx * d * t - dy * bend(t), p[1] + dy * d * t + dx * bend(t), ends(t)];
          }),
          /** how high it has to be to fall dry, for every place of the moon */
          need = MOONS.map((m) => Math.max(...line.map(([x, y, e]) => tide(hyp(x - m[0], y - m[1])) - e))),
          sorted = need.slice().sort((u, v) => u - v),
          lie = i >= links.length;
        return {
          a,
          b,
          p,
          d,
          dx,
          dy,
          bend,
          need,
          lie,
          high: lie ? sorted[0] - 0.15 : sorted[R.int(28, 50)],
          best: sorted[0],
        };
      }),
      /** which of these banks are dry when the moon stands at place n */
      dry = (l, n, more = 0) => l.filter((b) => b.high - b.need[n] > more),
      road = range(0, K + 1).map((n) => banks.find((l) => way.slice(n, n + 2).every((i) => i === l.a || i === l.b)));
    // never more than three steps of the way at once: else the highest bank gets lower
    MOONS.forEach((_, n) => {
      for (let l; (l = dry(road, n)).length > 3;) {
        const top = l.reduce((a, b) => (b.high - b.best > a.high - a.best ? b : a));
        top.high = top.need[n];
      }
    });
    if (banks.some((l) => !l.lie && l.high - l.best < 0.05)) throw new Error("a narrow bank");
    // where the moon has to be, so that every step of the way can be seen once
    const looks = [];
    for (let left = road; left.length; left = left.filter((l) => !looks[looks.length - 1].l.includes(l))) {
      const n = range(0, 143).reduce((a, b) => (dry(left, b, 0.03).length > dry(left, a, 0.03).length ? b : a));
      looks.push({ n, l: dry(left, n, 0.03) });
    }
    if (looks.length < 3) throw new Error("too simple");
    looks.sort((a, b) => road.indexOf(a.l[0]) - road.indexOf(b.l[0]));

    const [home, boat] = [way[0], way[K + 1]],
      wild = noise2(R.int(1, 9999)),
      F = new Float32Array(W * H), // the sea floor
      bare = new Float32Array(W * H), // the same without the banks, for the lines of the chart: they give nothing away
      cut = new Uint8Array(W * H); // the middle of every bank
    for (let k = 0; k < F.length; k++) {
      const [x, y] = [X[k], Y[k]],
        fine = wild(x * 0.017 + 9, y * 0.017 + 4);
      let h = -0.44 + wild(x * 0.007 + 31, y * 0.007 + 17) * 0.22;
      spots.forEach((p, n) => {
        const r = hyp(x - p[0], y - p[1]) * (1 + fine * 0.2);
        h = Math.max(h, Math.min(1.3, HIGH + ((n === home || n === boat ? 50 : 38) - r) * 0.026));
      });
      bare[k] = h;
      for (const l of banks) {
        const [u, v] = [x - l.p[0], y - l.p[1]],
          t = (u * l.dx + v * l.dy) / l.d;
        if (t < 0 || t > 1) continue;
        const e = v * l.dx - u * l.dy - l.bend(t),
          rough = fine * 0.035 * Math.min(1, Math.abs(t - 0.5) * 5);
        h = Math.max(h, l.high + ends(t) - (e / 34) ** 4 * 0.9 + rough);
        if (!l.lie && Math.abs(t - 0.5) < 0.12 && Math.abs(e) < 70) cut[k] = 1;
      }
      F[k] = h;
    }
    /** who can visit whom, if one can only walk where it is dry? Everybody gets the number of the first in their group */
    const groups = (ok) => {
      const who = new Int8Array(W * H).fill(-1);
      return spots.map(([x, y], n) => {
        const from = Math.round((y - Y0) / c) * W + Math.round((x - X0) / c),
          todo = [from];
        while (todo.length) {
          const k = todo.pop();
          if (!(who[k] < 0) || !ok(k)) continue;
          who[k] = n;
          todo.push(k - W, k + W);
          if (k % W) todo.push(k - 1);
          if ((k + 1) % W) todo.push(k + 1);
        }
        return who[from];
      });
    };
    if (groups((k) => F[k] > LOW && !cut[k]).some((g, n) => g !== n)) throw new Error("a wrong way");
    for (const { n, l } of looks) {
      const g = groups((k) => F[k] > tide(hyp(X[k] - MOONS[n][0], Y[k] - MOONS[n][1])));
      if (l.some(({ a, b }) => g[a] !== g[b])) throw new Error("a wet way");
    }
    const [from] = range(0, 143)
        .filter((n) => spots.every((p) => far(p, MOONS[n]) > 92))
        .sort((a, b) => dry(banks, a).length - dry(banks, b).length || hyp(...MOONS[a]) - hyp(...MOONS[b])),
      signs = R.shuffle(R.nine),
      isles = range(0, 10).filter((n) => n !== home && n !== boat),
      heights = [-0.1, 0.1, 0.3, 0.5, 0.7, 0.98, 1.12].map((v) => edge(bare, v)),
      lines = (P, w, how) => heights.forEach((q) => P.line(w, q, how)),
      G = new Float32Array(W * H); // how far the floor rises above the water
    return {
      env: blank(0.1, 0.04),
      code: way.slice(1, -1).map((n) => signs[isles.indexOf(n)]),
      bg(P, L) {
        const p = L.ps[0],
          m = [p.X + p.wig * 8, p.Y],
          d = L.data;
        if (!d.at || far(d.at, m) > 0.3) {
          for (let k = 0; k < G.length; k++) G[k] = F[k] - tide(hyp(X[k] - m[0], Y[k] - m[1]));
          const land = landAt(G, W, H, X0, Y0, c, () => 0);
          Object.assign(d, { at: m, land, shore: edge(G, 0), foam: [edge(G, -0.045), edge(G, -0.1)] });
        }
        P.k.imageSmoothingEnabled = false; // steps this small can't be seen, and Firefox is a fifth faster
        depth.put(P, L.view, 0, deep, ...m);
        P.k.globalCompositeOperation = "lighter";
        ground.put(P, L.view, lines, (P) => lines(P, 1.2, 0.34));
        P.line(2, d.foam[0], 0.75);
        P.line(1.4, d.foam[1], 0.5);
        P.line(3, d.shore);
        P.clip(d.land, () => {
          P.k.globalCompositeOperation = "source-over";
          sand.put(P, L.view, lines, (P) => {
            P.ink(SHEET);
            lines(P, 1.5, "paper");
          });
        });
        const isle = (n, r, draw) =>
          P.at(...spots[n], () => {
            P.ink(disc(0, 0, r));
            P.lift(1, disc(0, 0, r));
            draw();
          });
        isles.forEach((n, i) => isle(n, 33, () => P.sign(signs[i], 0, 0, 46, "paper")));
        // the way begins where the arrows point out, and ends where they point in
        isle(home, 54, () => {
          P.paper(OUT);
          P.sign(DOME, 0, -1, 44, "paper");
        });
        isle(boat, 54, () => {
          P.paper(IN);
          P.paper(disc(0, 0, 35));
          P.sign(BOAT, 0, 0, 46, "ink", 8);
        });
      },
      p: [
        thing(moon, MOONS[from], {
          lim: [-FX, -FY, FX, FY],
          lift: 0.6,
          art(P) {
            P.body(moon, 3.6);
            seas.forEach((s) => P.tone(0.28, s));
          },
        }),
      ],
      looks: looks.map(
        ({ n }) =>
          (L) =>
            L.ps[0].set(MOONS[n]),
      ),
    };
  },
  ["dome", "boat"],
);
