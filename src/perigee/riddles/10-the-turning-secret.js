import { mod, range } from "../math.js";
import { along, crescent, disc, polar, poly, rbox, ring } from "../shapes.js";
import { blank, riddle, thing } from "../stage.js";

const moon = crescent(12, 11, 6), // the mark that says where the two wheels meet
  /** a bent arrow over a number of dots */
  arrow = (P, n) => {
    const cw = n > 0,
      a = along(0, 16, 32, cw ? 200 : 340, cw ? 322 : 218, 1, 20).map((p) => p.slice(0, 2)),
      tip = poly([
        [-9, -9],
        [11, 0],
        [-9, 9],
      ]);
    P.line(4, a);
    P.ink(tip, ...a[a.length - 1], cw ? 62 : 118);
    P.pips(Math.abs(n), 0, 8, "ink", 14, 4.4);
  };

riddle(
  "the turning secret",
  [
    "A secret is only safe while the wheel keeps turning.",
    "Set moon to moon. Find the first sign on the inner wheel and take the one outside it. Then turn the wheel as the arrow says, one place for every dot, and look up the next.",
  ],
  (R) => {
    const C = [-112, 0],
      K = 5,
      outer = R.shuffle(R.nine),
      inner = R.shuffle(R.nine),
      code = R.some(R.nine, K),
      turns = [0, ...range(1, K).map(() => R.sgn() * R.int(1, 4))],
      at = [], // how far the wheel has been turned for each sign
      message = [];
    let r = 0;
    code.forEach((s, i) => {
      r += turns[i];
      at.push(r);
      message.push(inner[mod(outer.indexOf(s) - r, 9)]);
    });
    if (new Set(message).size < 3) throw new Error("dull");
    const strip = rbox(284, -376, 138, 752, 8),
      rosette = poly(range(0, 18).map((i) => polar(i % 2 ? 52 : 136, i * 20))),
      mark = (P, q) => {
        P.paper(disc(...polar(q, 20), 15));
        P.ink(moon, ...polar(q, 20));
      };
    return {
      env: blank(0.14, 0.06),
      code,
      ground(P) {
        P.lift(0.4, strip);
        P.body(strip, 3.4);
        P.at(353, -334, () => {
          for (const x of [-20, 24]) P.ink(moon, x, 0);
          for (const y of [-4, 4])
            P.line(3, [
              [-5, y],
              [8, y],
            ]);
        });
        message.forEach((s, i) => {
          const y = -262 + i * 141;
          P.sign(s, 353, y, 58);
          if (i) P.at(353, y - 76, () => arrow(P, turns[i]));
        });
        P.at(...C, () => {
          P.lift(0.4, disc(0, 0, 340));
          P.ink(ring(0, 0, 338, 246));
          for (let i = 0; i < 9; i++) P.line(2, [polar(250, i * 40 + 20), polar(334, i * 40 + 20)], "paper");
          outer.forEach((s, i) => P.sign(s, ...polar(292, i * 40), 60, "paper"));
          mark(P, 262);
          P.line(2, disc(0, 0, 330), "paper");
        });
      },
      p: [
        thing(ring(0, 0, 241, 148), [...C, 40 * R.int(2, 7)], {
          mv: "turn",
          raise: false,
          hull: disc(0, 0, 243),
          stops: range(0, 9).map((i) => i * 40),
          grip: 9,
          lift: 0.3,
          drop: (p) => (p.r = Math.round(p.r / 40) * 40),
          art(P) {
            P.paper(disc(0, 0, 241));
            P.line(4, disc(0, 0, 241));
            for (const q of [148, 234]) P.line(2, disc(0, 0, q));
            inner.forEach((s, i) => {
              P.sign(s, ...polar(190, i * 40), 54);
              P.line(1.8, [polar(148, i * 40 + 20), polar(234, i * 40 + 20)]);
            });
            mark(P, 219);
            P.ink(rosette);
            P.paper(rosette, 0, 0, 0, 0.78);
            P.hatch(rosette.at(0, 0, 0, 0.78), 30, 8, 2.4);
            P.paper(disc(0, 0, 30));
            P.line(4, disc(0, 0, 30));
            P.dot(0, 0, 9);
          },
        }),
      ],
      looks: at.map((v) => (L) => (L.ps[0].r = v * 40)),
    };
  },
  ["moon"],
);
