import { hyp, range } from "../math.js";
import { NONE, box, disc, flock1, polar, rbox } from "../shapes.js";
import { sign } from "../signs.js";
import { ANYWHERE, NIGHT, riddle, thing } from "../stage.js";
import { dotPath } from "./shared.js";

riddle(
  "upside down",
  [
    "The telescope shows more, but it turns everything upside down.",
    "Point the telescope at the four figures on the cards: each has a small sign inside. The ones in mirror writing don't count. The dots give the order.",
  ],
  (R) => {
    const K = 4,
      eye = [312, 232], // what the telescope sees
      re = 134,
      zoom = 3.1,
      spots = R.shuffle(range(0, 9)).map((i) => [
        ((i % 3) - 1) * 296 + R.at(-44, 44),
        (Math.floor(i / 3) - 1) * 158 - 134 + R.at(-20, 20),
      ]),
      signs = R.shuffle(R.nine);
    /** six stars that don't look the same in a mirror */
    const figure = () => {
      for (let t = 0; t < 400; t++) {
        const o = range(0, 6).map((i) => [...polar(R.at(20, 44), i * 60 + R.at(-24, 24)), R.at(3.2, 5)]);
        if (
          o.every((a, i) => o.every((b, j) => i === j || hyp(a[0] - b[0], a[1] - b[1]) > 19)) &&
          o.some((a) => o.every((b) => hyp(a[0] + b[0], a[1] - b[1]) > 15))
        )
          return o;
      }
      throw new Error("figure");
    };
    const figs = range(0, K).map(figure);
    for (let i = K; i < 9; i++) figs.push(i < K + 3 ? figs[i - K].map(([x, y, r]) => [-x, y, r]) : figure());
    const links = figs.map(() => [0, 1, 2, 3, 4, 5, ...(R.yes() ? [0] : [])]),
      st = figs.flatMap((f, i) => f.map(([x, y, r]) => [x + spots[i][0], y + spots[i][1], r]));
    for (let i = 0; i < 9000 && st.length < 330; i++) {
      const q = [R.at(-456, 456), R.at(-386, 150)],
        big = st.length < 100,
        r = big ? R.at(2.8, 4.8) : R.at(0.9, 2.1);
      if (
        spots.every((a) => hyp(a[0] - q[0], a[1] - q[1]) >= (big ? 58 : 17)) &&
        st.every((o) => hyp(o[0] - q[0], o[1] - q[1]) >= o[2] + r + (big ? 15 : 7))
      )
        st.push([...q, r]);
    }
    const stars = dotPath(st),
      names = flock1(spots.map((a, i) => [sign(signs[i], 26), ...a])),
      desk = box(-470, 160, 940, 240),
      card = rbox(-70, -88, 140, 176, 10),
      cards = R.shuffle([0, 1, 2, 3]);
    return {
      env: NIGHT,
      pol: 1,
      stars: 0,
      code: signs.slice(0, K),
      bg(P, L) {
        const { X, Y } = L.ps[0];
        P.ink(stars);
        P.paper(desk);
        P.line(
          1.6,
          [
            [-470, 160],
            [470, 160],
          ],
          0.8,
        );
        cards.forEach((k, i) =>
          P.at(-374 + i * 152, 274, () => {
            P.tone(0.12, card);
            P.line(2.4, card);
            P.at(0, -12, () => {
              P.line(
                1.7,
                links[k].map((j) => figs[k][j].slice(0, 2)),
                0.8,
              );
              P.ink(dotPath(figs[k]));
            });
            P.pips(k + 1, 0, 66, "ink", 15, 4.4);
          }),
        );
        for (const s of [-60, 60])
          P.line(
            1.3,
            [
              [X, Y + 44],
              [eye[0] + s, eye[1] - 120],
            ],
            0.55,
          );
        P.paper(disc(...eye, re + 16));
        P.clip(disc(...eye, re), () =>
          P.at(...eye, 180, zoom, () =>
            P.at(-X, -Y, () => {
              P.ink(stars);
              P.ink(names);
            }),
          ),
        );
        P.ring(...eye, re, 6);
        P.ring(...eye, re + 10, 2);
        P.ring(...eye, re + 15, 1.4);
        P.ring(X, Y, 44, 3);
        for (let i = 0; i < 4; i++) P.line(3, [polar(44, i * 90, X, Y), polar(54, i * 90, X, Y)]);
      },
      p: [
        thing(NONE, [R.at(-40, 40), -52], {
          hull: ANYWHERE,
          flat: true,
          raise: false,
          lim: [-430, -360, 430, 128],
        }),
      ],
      looks: range(0, K).map((k) => (L) => L.ps[0].set(spots[k])),
    };
  },
);
