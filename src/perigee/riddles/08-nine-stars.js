import { FAST } from "../clock.js";
import { RAD, REDUCED, clamp, hyp, mod, range, smooth } from "../math.js";
import { NONE, disc, polar, poly, resample, spline } from "../shapes.js";
import { ANYWHERE, NIGHT, riddle, thing } from "../stage.js";
import { dotPath, glint } from "./shared.js";

const STEPS = 520, // the comet's way is cut into this many
  TAIL = REDUCED ? STEPS : 120, // a comet that may not fly shows all of its way at once
  hills = poly([
    [-560, 430],
    ...spline(
      [
        [-560, 344],
        [-380, 322],
        [-190, 350],
        [20, 334],
        [230, 354],
        [400, 316],
        [560, 332],
      ],
      10,
    ),
    [560, 430],
  ]);

riddle(
  "nine stars",
  [
    "Nine bright stars. Where have you seen nine things before?",
    "They stand like the signs round the moon, only turned. Turn the sky until the two that have a name are in their places, then follow the comet.",
  ],
  (R) => {
    const K = R.int(4, 6),
      C = [0, -26],
      stars = range(0, 9).map((i) => polar(232 + R.at(-8, 8), i * 40 + R.at(-2, 2))),
      /** the sign of each star. In this order they also stand round the moon, and that is the riddle */
      { nine } = R,
      /** which star is within d of p */
      by = (p, d) => stars.findIndex((s) => hyp(s[0] - p[0], s[1] - p[1]) < d);
    let way, seq;
    for (let t = 0; !way; t++) {
      if (t > 900) throw new Error("comet");
      const s = R.some(range(0, 9), K),
        path = s.map((i) => stars[i]),
        /** from b through a, and far out */
        out = (a, b) => [0, 1].map((j) => a[j] + (a[j] - b[j]) * 1.6 + R.at(-90, 90)),
        l = resample(spline([out(path[0], path[1]), ...path, out(path[K - 1], path[K - 2])], 24), STEPS),
        met = [];
      for (const p of l) {
        const n = by(p, 46);
        if (n >= 0 && met[met.length - 1] !== n) met.push(n);
      }
      if (met.join() === s.join()) [way, seq] = [l, s];
    }
    const named = R.some(range(0, 9), 2),
      /** the moment when the comet passes a star */
      when = stars.map(([x, y]) => {
        const d = way.map((p) => hyp(p[0] - x, p[1] - y));
        return d.indexOf(Math.min(...d));
      }),
      st = [];
    for (let i = 0; i < 9000 && st.length < 330; i++) {
      const p = polar(620 * Math.sqrt(R.r()), R.at(0, 360)),
        r = R.at(0.9, 2.9);
      if (by(p, 24) < 0 && st.every((o) => hyp(o[0] - p[0], o[1] - p[1]) >= o[2] + r + 8)) st.push([...p, r]);
    }
    const dust = dotPath(st);
    return {
      env: NIGHT,
      pol: 1,
      stars: 0,
      moves: FAST,
      code: seq.map((i) => nine[i]),
      nine,
      bg(P, L) {
        const r = L.ps[0].R,
          n = REDUCED ? STEPS - 1 : Math.floor(mod(L.t / 11, 1) * 1.2 * STEPS),
          past = Math.max(0, n - STEPS) / TAIL;
        P.at(...C, r, () => {
          P.ink(dust);
          stars.forEach(([x, y], i) => {
            const f = !seq.includes(i) ? 0 : REDUCED ? 1 : smooth(52, 0, Math.abs(n - when[i]));
            P.ink(glint, x, y);
            P.dot(x, y, 8);
            if (f > 0.02) {
              P.pool(0.6 * f, x, y, 62);
              P.ring(x, y, 20 + 16 * (1 - f), 2.4 * f + 0.4);
            }
          });
          // the comet, and a tail that gets thin
          const head = Math.min(STEPS, n),
            tail = way.slice(Math.max(0, n - TAIL), head);
          for (let i = 6; i < tail.length; i += 6) {
            const e = 1 - (tail.length - i) / TAIL - past;
            if (e > 0.03) P.line(1.5 + 9 * e * e, tail.slice(i - 6, i + 1), clamp(e * 0.9, REDUCED ? 0.5 : 0));
          }
          if (n < STEPS) P.dot(...way[n], 8.5);
        });
        // the two names stay upright, and stand outside the ring
        named.forEach((i) => {
          const [x, y] = stars[i],
            a = r * RAD,
            [u, v] = [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)],
            f = 1 + 56 / hyp(u, v),
            at = [C[0] + u * f, C[1] + v * f];
          P.paper(disc(...at, 31));
          P.sign(nine[i], ...at, 46);
        });
      },
      over(P) {
        P.line(5, hills, 0.8);
        P.paper(hills);
        P.tone(0.06, hills);
      },
      p: [
        thing(NONE, [...C, R.pick([90, 180, 270]) + R.at(-34, 34)], {
          mv: "turn",
          hull: ANYWHERE,
          flat: true,
          raise: false,
          stops: [0],
          grip: 5,
        }),
      ],
      looks: [(L) => (L.ps[0].r = 360 * Math.round(L.ps[0].r / 360))],
    };
  },
);
