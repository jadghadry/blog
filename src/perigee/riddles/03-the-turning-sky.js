import { angDiff, hyp, range } from "../math.js";
import { arcband, disc, oval, polar, poly, rbox, ring } from "../shapes.js";
import { blank, riddle, thing } from "../stage.js";
import { dotPath, starSize } from "./shared.js";

riddle(
  "the turning sky",
  [
    "Each photograph was taken through the same round window, on another night.",
    "Turn the sky until the stars in the window match a photograph. Then read the sign in the slot below. The dots give the order.",
  ],
  (R) => {
    const C = [-104, 0],
      K = 4,
      N = 18, // places round the rim, with every sign twice
      Q = 346,
      IN = 268, // how far the stars go
      view = polar(180, 0),
      rv = 88,
      rim = [...R.shuffle(R.nine), ...R.shuffle(R.nine)];
    let nights;
    for (let t = 0; !nights; t++) {
      if (t > 300) throw new Error("sky");
      const l = R.some(range(0, N), K);
      if (
        new Set(l.map((i) => rim[i])).size === K &&
        l.every((a, i) => l.every((b, j) => i === j || Math.abs(angDiff(a * 20, b * 20)) > 39))
      )
        nights = l;
    }
    const turn = (i) => 180 - i * 20, // brings place i of the rim to the slot
      st = [];
    for (let i = 0; i < 4000 && st.length < 184; i++) {
      const q = polar(Math.sqrt(R.at(84 ** 2, (IN - 6) ** 2)), R.at(0, 360)),
        r = starSize(R, 1.9, 7.4);
      if (st.every((o) => hyp(o[0] - q[0], o[1] - q[1]) > o[2] + r + 6)) st.push([...q, r]);
    }
    const fog = range(0, 7).map((i) => [...polar(R.at(118, 236), i * 51 + R.at(-14, 14)), R.at(0, 180), i % 3]),
      /** the stars and the fog in the window when the sky is turned by a */
      sky = (P, a) => {
        const [X, Y] = polar(180, -a),
          near = (r) => (q) => hyp(q[0] - X, q[1] - Y) < rv + r + 6;
        P.paper(dotPath(st.filter(near(8))));
        for (const [x, y, a, m] of fog.filter(near(20)))
          P.at(x, y, a, () => {
            if (m === 0) P.paper(ring(0, 0, 13, 9));
            else if (m === 1) {
              P.paper(oval(0, 0, 19, 5));
              P.paper(disc(0, 0, 7));
            } else for (const s of [-6, 7]) P.paper(disc(s, 0, 5.4));
          });
      },
      hole = disc(...view, rv),
      slot = arcband(0, 0, 329, 273, 78, 102),
      front = new Path2D();
    [disc(0, 0, 336), hole, slot].forEach((s) => front.addPath(s.path));
    // the engraving on the front, a net of circles as on an astrolabe
    const net = new Path2D();
    for (let i = 1; i < 9; i++) net.addPath(disc(0, 246 - i * 27, 20 + i * 27).path);
    const photos = R.shuffle([0, 1, 2, 3]).map((i) => (i - 1.5) * 190);
    return {
      env: blank(0.16, 0.07),
      code: nights.map((i) => rim[i]),
      ground(P) {
        photos.forEach((y, k) =>
          P.at(352, y, () => {
            const d = disc(0, 0, rv - 2),
              tag = rbox(-20 - k * 7, -13, 40 + k * 14, 26, 7);
            P.lift(0.4, d);
            P.ink(d);
            P.clip(d, () => P.at(-view[0], -view[1], turn(nights[k]), () => sky(P, turn(nights[k]))));
            P.line(5, disc(0, 0, rv - 4), "paper");
            P.line(3, disc(0, 0, rv));
            P.at(-58, 66, () => {
              P.paper(tag);
              P.line(2.6, tag);
              P.pips(k + 1, 0, 0, "ink", 14, 4.6);
            });
          }),
        );
        P.at(...C, () => {
          for (const how of ["paper", 0.1]) {
            P.set(how);
            P.k.fill(front, "evenodd");
          }
          P.k.save();
          P.k.clip(front, "evenodd");
          P.line(1.4, net, 0.75);
          P.paper(disc(0, 0, 60));
          P.tone(0.1, disc(0, 0, 60));
          for (const r of [60, 52]) P.ring(0, 0, r, r > 55 ? 3 : 1.4);
          P.ink(ring(0, 0, 18, 8));
          for (let i = 0; i < 3; i++) P.dot(...polar(36, i * 120 + 60), 4);
          P.k.restore();
          P.line(2, disc(...view, rv + 8));
          for (let i = 0; i < 72; i++)
            if (Math.abs(i - 36) > 3) P.line(i % 6 ? 1.6 : 3.4, [polar(i % 6 ? 320 : 308, i * 5), polar(330, i * 5)]);
          P.ink(
            poly([
              [0, 264],
              [-11, 246],
              [11, 246],
            ]),
          );
        });
      },
      p: [
        thing(disc(0, 0, Q), [...C, 20 * R.int(0, 17) + 9], {
          mv: "turn",
          raise: false,
          stops: range(0, N).map((i) => i * 20),
          grip: 1.6,
        }),
      ],
      // the sky lies behind the front, so only what one can see of it is drawn: in the window, in the slot and at the rim
      over(P, L) {
        const { R, wig, lift } = L.ps[0],
          a = R + wig * 4,
          turned = (f) => P.at(0, 0, a, 1 + lift * 0.016, f);
        P.at(...C, () => {
          P.ink(hole);
          P.clip(hole, () => turned(() => sky(P, a)));
          P.clip(slot, () =>
            turned(() =>
              rim.forEach((c, i) => {
                const b = i * 20 + 180;
                if (Math.abs(angDiff(b + a, 0)) < 24) P.sign(c, ...polar(301, i * 20), 45, "ink", b);
              }),
            ),
          );
          turned(() => {
            P.line(4, disc(0, 0, Q));
            for (let i = 0; i < 90; i++) P.line(2.6, [polar(338, i * 4), polar(344, i * 4)]);
          });
          P.line(4, disc(0, 0, 336));
          P.line(6, hole);
          P.line(5, slot);
        });
      },
      looks: nights.map((i) => (L) => (L.ps[0].r = turn(i))),
    };
  },
);
