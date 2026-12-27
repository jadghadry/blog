import { angDiff, clamp, lerp, range } from "../math.js";
import { disc, half, oval, polar } from "../shapes.js";
import { NIGHT, dial, riddle } from "../stage.js";

const K = 5, // how often they stand in line
  END = K + 0.45,
  UP = -27, // the wheel stands a little above the middle, as below it a line shows how much time has passed
  LINE = 361,
  LONG = 300;

riddle(
  "in line",
  [
    "Once in a while they all stand in line.",
    "Drag to the side to let the years go by. Only when all four stand on the same side of the sun does their shadow count. Go forward in time.",
  ],
  (R) => {
    const slots = R.shuffle(R.nine),
      code = R.some(R.nine, K),
      laps = [5, 3, 2, 1], // how often each planet goes round from one meeting to the next
      rad = [74, 126, 183, 242],
      size = [12, 17, 20, 25],
      /** the direction of every meeting, and of a start and an end where nobody meets */
      dir = [R.at(0, 360)];
    code.forEach((c, i) => {
      let d = angDiff(slots.indexOf(c) * 40, dir[i]);
      if (i && R.yes(0.3)) d -= Math.sign(d || 1) * 360;
      dir.push(dir[i] + d);
    });
    dir.push(dir[K] + R.at(90, 170));
    const where = (i, u) => {
      const k = clamp(Math.floor(u), 0, K);
      return lerp(dir[k], dir[k + 1], u - k) + 360 * laps[i] * u;
    };
    const planet = (P, i, g, u) => {
      const [x, y] = polar(rad[i], g),
        s = size[i],
        d = disc(0, 0, s),
        shade = () => P.clip(d, () => P.paper(disc(0, 0, s * 1.5).minus(disc(0, s * 0.55, s * 1.12)))); // its night side
      P.at(x, y, g, () => {
        P.paper(disc(0, 0, s + 5));
        P.ink(d);
        if (i === 1)
          P.clip(d, () =>
            range(-2, 3).forEach((j) =>
              P.line(
                2.4,
                [
                  [-30, j * 7],
                  [30, j * 7],
                ],
                "paper",
              ),
            ),
          );
        if (i === 2) {
          P.paper(disc(-6, -4, 5));
          P.paper(disc(7, 6, 4));
        }
        shade();
        P.line(2, d);
        if (i === 3) {
          P.line(4, oval(0, 0, s + 16, 8));
          P.clip(disc(0, -s * 2, s * 2), () => {
            P.ink(half(0, 0, s, 180, 360));
            shade();
          });
        }
      });
      if (i === 2) {
        const m = polar(35, u * 360 * 13, x, y);
        P.paper(disc(...m, 8));
        P.dot(...m, 5);
      }
    };
    return {
      env: NIGHT,
      pol: 1,
      stars: 0.5,
      code,
      ground(P) {
        P.at(0, UP, () => {
          rad.forEach((r) => P.ring(0, 0, r, 1.5, 0.6));
          for (const [r, w] of [
            [281, 2],
            [351, 2],
            [357, 1.2],
          ])
            P.ring(0, 0, r, w);
          for (let i = 0; i < 90; i++) P.line(1.4, [polar(281, i * 4), polar(i % 10 ? 275 : 267, i * 4)]);
          for (let i = 0; i < 9; i++) P.line(1.6, [polar(285, i * 40 + 20), polar(347, i * 40 + 20)], 0.7);
          slots.forEach((c, i) => P.sign(c, ...polar(316, i * 40), 47));
          P.ink(disc(0, 0, 30));
          for (let i = 0; i < 16; i++) P.line(3, [polar(35, i * 22.5), polar(i % 2 ? 40 : 46, i * 22.5)]);
        });
      },
      bg(P, L) {
        const { U: u, wig } = L.ps[0],
          a = laps.map((_, i) => where(i, u)),
          x = lerp(-LONG, LONG, u / END) + wig * 8,
          px = 1 / L.view.scale; // on a small screen the line would get too thin
        P.at(0, UP, () => {
          a.forEach((g, i) => {
            P.line(size[i] * 1.5, [polar(rad[i], g), polar(281, g)], 0.15);
            P.line(2, [polar(50, g), polar(281, g)], 0.85);
          });
          a.forEach((g, i) => planet(P, i, g, u));
        });
        for (const [w, to, how] of [
          [Math.max(1.8, px), LONG, 0.8],
          [Math.max(5, 2.6 * px), x, "ink"],
        ])
          P.line(
            w,
            [
              [-LONG, LINE],
              [to, LINE],
            ],
            how,
          );
        P.dot(x, LINE, Math.max(15, 7.6 * px), "paper");
        P.ring(x, LINE, Math.max(9.5, 4.8 * px), Math.max(3.4, 1.7 * px));
      },
      p: [
        dial({
          lim: [0, END],
          stops: range(2, 2 * K + 1).map((i) => i / 2),
          grip: 0.022,
          from: [0, 0, 0, 0.28],
          /** the ring on the line stays under the finger. Anywhere else the years go by more slowly */
          drag(p, L, dx, dy, h) {
            const on = h.y0 > 320,
              u = on ? ((h.x0 + dx + LONG) / (2 * LONG)) * END : h.pu + dx / 400;
            p.u = L.rest(p, clamp(u, 0, END), on ? 0.07 : p.d.grip);
          },
          drop(p, L, h) {
            if (!h.far) this.drag(p, L, 0, 0, h); // a tap on the line
          },
        }),
      ],
      looks: code.map((_, i) => (L) => (L.ps[0].u = i + 1)),
    };
  },
);
