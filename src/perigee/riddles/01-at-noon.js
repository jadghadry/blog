import { RAD, hyp, lerp, range, smooth } from "../math.js";
import { disc, polar } from "../shapes.js";
import { beadsOf } from "../signs.js";
import { NIGHT, SHEET, riddle, thing } from "../stage.js";
import { dotPath } from "./shared.js";

riddle(
  "at noon",
  [
    "The stars are there at noon as well. Something is in the way.",
    "Push each moon exactly in front of the sun. The small one leaves a ring of light, so only the brightest stars come out. The big one brings out the rest. The brightest sign comes first.",
  ],
  (R) => {
    const code = R.some(R.nine, 4),
      sun = [0, R.at(-26, 26)],
      r0 = 98,
      size = [8.2, 5.6, 3.8, 2.4], // the stars of the first sign are the brightest
      gap = [30, 25, 20, 15],
      side = R.sgn(),
      at = [
        [side * 286, -40],
        [-side * 286, 36],
        [side * 278, 46],
        [-side * 280, -44],
      ],
      stars = code.map((c, i) =>
        dotPath(beadsOf(c, 306, gap[i]).map(([x, y]) => [x + at[i][0], y + at[i][1], size[i]])),
      ),
      dust = dotPath(range(0, 90).map(() => [R.at(-455, 455), R.at(-385, 385), R.at(0.8, 1.5)])),
      seas = range(0, 7).map(() => [...polar(R.at(8, 62), R.at(0, 360)), R.at(8, 24)]),
      rays = new Path2D(),
      star = disc(...sun, r0);
    for (let i = 0; i < 150; i++) {
      const a = R.at(0, 360),
        w = R.at(0.3, 1.1),
        l = r0 + 26 + 130 * Math.pow(R.r(), 2.2) * (1 + 0.7 * Math.abs(Math.cos(a * RAD)));
      rays.moveTo(...polar(r0 - 4, a - w, ...sun));
      rays.lineTo(...polar(l, a, ...sun));
      rays.lineTo(...polar(r0 - 4, a + w, ...sun));
      rays.closePath();
    }
    const off = (p) => hyp(p.X - sun[0], p.Y - sun[1]),
      /** the small moon leaves a ring of light: that makes a dusk. The big one puts the sun out, and it is night */
      dusk = (L) => smooth(15, 1.5, off(L.ps[0])),
      night = (L) => smooth(15, 1.5, off(L.ps[1])),
      moon = (r, from) => {
        const d = disc(0, 0, r),
          spots = seas.map(([x, y, q]) => disc((x * r) / 100, (y * r) / 100, q));
        return thing(d, from, {
          home: sun,
          flat: true,
          art(P, p, L) {
            const day = 1 - Math.max(dusk(L), night(L));
            // a moon that hangs elsewhere can't be seen in the dark, and hides no star
            P.alpha(Math.max(day, smooth(40, 12, off(p))), () => P.paper(d));
            if (day > 0.01)
              P.alpha(day, () => {
                P.tone(0.1, d);
                spots.forEach((s) => P.tone(0.08, s));
                P.line(2.2, d, 0.85);
              });
          },
        });
      },
      small = [-R.at(250, 330), R.at(190, 260)],
      big = [R.at(250, 330), R.at(180, 250)];
    return {
      env: NIGHT,
      pol: 1,
      stars: 0,
      code,
      bg(P, L) {
        const n = night(L),
          e = Math.max(n, dusk(L)),
          near = smooth(190, 0, Math.min(...L.ps.map(off))),
          day = lerp(0.64 - 0.16 * near, 0.09 * (1 - n), e);
        if (day > 0.005) P.tone(day, SHEET);
        P.pool(lerp(0.5, 0.3, n), ...sun, lerp(330, 270, e));
        // the darker it gets, the more stars come out
        [smooth(0, 0.6, e), smooth(0.4, 1, e), smooth(0, 0.6, n), smooth(0.4, 1, n)].forEach((a, i) => {
          if (a < 0.01) return;
          P.alpha(a, () => {
            P.ink(stars[i]);
            if (i < 2) P.lift(1 - i * 0.5, stars[i]);
          });
        });
        if (n > 0.01)
          P.alpha(n, () => {
            P.ink(dust);
            P.tone(0.62, rays);
          });
        P.ink(star);
        P.lift(1, star);
        P.alpha(1 - e, () => P.line(2.6, star, "paper")); // by day it needs an edge
      },
      p: [moon(82, small), moon(100.5, big)],
      looks: [
        ({ ps }) => {
          ps[0].set(sun);
          ps[1].set(big);
        },
        ({ ps }) => {
          ps[0].set(small);
          ps[1].set(sun);
        },
      ],
    };
  },
);
