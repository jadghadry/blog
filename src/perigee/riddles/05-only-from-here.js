import { REDUCED, TAU, angDiff, clamp, lerp, range } from "../math.js";
import { all, box, polar, poly } from "../shapes.js";
import { NAMES, sign } from "../signs.js";
import { ANYWHERE, NIGHT, riddle, thing } from "../stage.js";
import { dotPath, far, glint } from "./shared.js";

// Light needs time: while it crosses one ring, a year goes by on the tape.
const K = 6, // how many stars flare up
  YEAR = 60, // from one ring to the next
  [X1, Y0, Y1] = [404, -334, 214], // how far one can go
  NEAR = 34, // this close to the right place, the order on the tape is right as well
  TAPE = 262, // above it lies the sky
  [X0, AXIS] = [-388, 357], // where the first year on the tape begins
  LABEL = 299, // where the signs on it stand
  NOTES = [-12, -5, 0, 4, 7, 14], // in the right order they sound like the end of a riddle
  AGAIN = REDUCED ? 99 : -2.4, // the year in which a show begins: a moment before the first star, or never
  sky = box(-470, -400, 940, TAPE + 400),
  tape = box(-470, TAPE, 940, 400 - TAPE),
  // the observatory has drifted away, and has taken a piece of its rock along
  dome = sign(NAMES.indexOf("dome"), 40),
  hut = dome.at(0, -22),
  rock = poly([
    [-37, 0],
    [37, 0],
    [29, 11],
    [22, 14],
    [14, 27],
    [4, 42],
    [-4, 32],
    [-13, 27],
    [-20, 14],
    [-31, 9],
  ]),
  /** the numbers of a list, from its smallest value to its largest */
  sorted = (l) => range(0, l.length).sort((a, b) => l[a] - l[b]),
  /** how many pairs are the wrong way round */
  wrong = (l) => l.flatMap((a, i) => l.slice(i + 1).filter((b) => b < a)).length,
  /** moves places on a line apart until there is room for all of them, and keeps their order */
  spread = (l, room) => {
    const at = l.slice(),
      who = sorted(l);
    for (let n = 0; n < 40; n++)
      for (let i = 1; i < K; i++) {
        const [a, b] = [who[i - 1], who[i]],
          more = Math.max(0, room - at[b] + at[a]) / 2;
        at[a] -= more;
        at[b] += more;
      }
    return at;
  };

riddle(
  "only from here",
  [
    "Light takes its time. What you see first may have happened last.",
    "The rings show how far away the stars are. Take the observatory to the place where all six lie on the same ring. Only from there do you see them flare up in the right order.",
  ],
  (R) => {
    // Six stars on a circle.  A good part of it stays empty, so its middle is not the middle of the stars
    let r, C, stars, when;
    for (let t = 0; !stars; t++) {
      if (t > 2000) throw new Error("stars");
      r = R.int(4, 5) * YEAR;
      C = [R.at(-280, 280), R.at(-240, 150)];
      const way = [],
        room = r > 240 ? 21 : 27; // in degrees, so that no sign touches another star
      for (let n = 0; n < 50 && way.length < K; n++) {
        const a = R.at(0, 360),
          [x, y] = polar(r, a, ...C);
        if (Math.abs(x) < 394 && y > -318 && y < 206 && way.every((b) => Math.abs(angDiff(a, b)) > room)) way.push(a);
      }
      const l = way.slice().sort((a, b) => a - b),
        gap = Math.max(...l.map((a, i) => (i ? a - l[i - 1] : a - l[l.length - 1] + 360)));
      if (way.length === K && gap > 95 && gap < 178) stars = way.map((a) => polar(r, a, ...C));
    }
    /** the years in which one sees them flare up from p, and the order in which that happens */
    const seen = (p) => stars.map((s, i) => when[i] + far(s, p) / YEAR),
      order = (p) => sorted(seen(p)),
      middles = [[0, -64], [0, 1].map((j) => stars.reduce((a, s) => a + s[j], 0) / K)],
      places = range(0, 150).map((n) => [lerp(-X1, X1, (n % 15) / 14), lerp(Y0, Y1, Math.floor(n / 15) / 9)]);
    // the middle of the sky and that of the stars must be wrong places, and so must nearly all others
    for (let t = 0; ; t++) {
      if (t > 60) throw new Error("too easy");
      when = [R.at(0.6, 1.4)];
      while (when.length < K) when.push(when[when.length - 1] + R.at(1.5, 2));
      if (middles.every((p) => wrong(order(p))) && places.filter((p) => !wrong(order(p))).length < 7) break;
      stars = R.shuffle(stars);
    }
    let from;
    for (let t = 0; !from; t++) {
      if (t > 400) throw new Error("no start");
      const p = [R.at(-330, 330), R.at(-250, 170)];
      if (far(p, C) > 220 && wrong(order(p)) > 4 && stars.every((s) => far(s, p) > 95)) from = p;
    }
    const signs = R.some(R.nine, K),
      last = Math.max(...[-X1, X1].flatMap((x) => [Y0, Y1].flatMap((y) => seen([x, y])))),
      w = Math.min(34, 812 / last), // how long a year is on the tape
      on = (year) => X0 + year * w,
      labels = (t) => spread(t.map(on), 48), // where the signs stand on the tape
      ticks = [new Path2D(), new Path2D()],
      dust = dotPath(
        range(0, 260)
          .map(() => [R.at(-455, 455), R.at(-385, TAPE - 8), R.at(0.7, 1.7)])
          .filter((p) => stars.every(([x, y]) => far(p, [x, y]) > 32 && far(p, [x, y - 48]) > 34)),
      ),
      net = new Path2D(); // the lines on the globe
    for (let i = 0; on(i) < 450; i++) {
      const [q, h] = i % 5 ? [ticks[0], 6] : [ticks[1], 11];
      q.moveTo(on(i), AXIS - h);
      q.lineTo(on(i), AXIS + h);
    }
    for (const q of [0.38, 0.74]) {
      net.moveTo(C[0] + r * q, C[1]);
      net.ellipse(...C, r * q, r, 0, 0, TAU);
      net.moveTo(C[0] + r, C[1]);
      net.ellipse(...C, r, r * q, 0, 0, TAU);
    }
    return {
      env: NIGHT,
      pol: 1,
      stars: 0,
      code: signs,
      ground(P) {
        P.ink(dust);
        stars.forEach(([x, y], i) => {
          P.ink(glint, x, y);
          P.dot(x, y, 7);
          P.sign(signs[i], x, y - 48, 44);
        });
        P.tone(0.1, tape);
        P.line(2, [
          [-470, TAPE],
          [470, TAPE],
        ]);
        P.ink(dome, -427, AXIS - 6);
        P.line(1.8, [
          [X0, AXIS],
          [470, AXIS],
        ]);
        P.line(1.5, ticks[0]);
        P.line(2.4, ticks[1]);
      },
      init(L) {
        const p = L.ps[0],
          t = seen([p.X, p.Y]);
        L.data = { now: AGAIN * 3, at: labels(t), who: sorted(t).join(), flare: stars.map(() => 0), globe: 0 };
      },
      tick(L, dt) {
        const d = L.data,
          p = L.ps[0],
          t = seen([p.X, p.Y]),
          to = labels(t),
          who = sorted(t).join(),
          there = p.x === C[0] && p.y === C[1] ? 1 : 0,
          was = d.now,
          ease = (a, b, k) => {
            if (a === b) return b;
            L.fresh = true;
            return Math.abs(b - a) < k / 500 ? b : a + (b - a) * (1 - Math.exp(-dt * k));
          };
        if (d.who !== who) L.tell("tick");
        d.who = who;
        d.at = d.at.map((v, i) => ease(v, to[i], 14));
        d.globe = ease(d.globe, there, 5); // at the right place the sky closes into a globe
        // whenever one has gone somewhere, the stars flare up once, as one sees them from there
        if (L.hand) d.now = AGAIN;
        else if (was < Math.max(...t) + 4) {
          d.now += dt * 4.4;
          L.fresh = true;
        }
        d.flare = d.flare.map((f, i) => {
          if (L.hand || t[i] <= was || t[i] > d.now) return ease(f, 0, 2.6);
          L.tell("bell", 0, 0, NOTES[i]);
          return 1;
        });
      },
      bg(P, L) {
        const p = L.ps[0],
          { now, at, globe, flare } = L.data,
          m = [p.X + p.wig * 8, p.Y],
          t = seen(m),
          rings = [new Path2D(), new Path2D()];
        for (let i = 1; i < 18; i++) {
          const q = rings[i % 5 ? 0 : 1];
          q.moveTo(m[0] + i * YEAR, m[1]);
          q.arc(...m, i * YEAR, 0, TAU);
        }
        P.clip(sky, () => {
          P.line(1.3, rings[0], lerp(0.42, 0.14, globe));
          P.line(2, rings[1], lerp(0.6, 0.2, globe));
          if (globe)
            P.alpha(globe, () => {
              P.pool(0.3, ...C, r * 1.25);
              P.line(1.5, net, 0.6);
              P.ring(...C, r, 4);
            });
        });
        stars.forEach(([x, y], i) => {
          const a = on(t[i]),
            b = at[i],
            f = flare[i];
          P.line(1.5, [
            [b, LABEL + 26],
            [a, AXIS - 13],
          ]);
          P.ink(glint, a, AXIS, 0, 0.5);
          P.sign(signs[i], b, LABEL, 44);
          if (globe) P.at(b, LABEL, () => P.lift(globe, sign(signs[i], 44)));
          if (!f) return;
          P.pool(0.6 * f, b, LABEL + 4, 46);
          P.pool(0.7 * f, x, y, 80);
          P.ring(x, y, 50 - 30 * f, 3.4 * f);
          P.at(x, y, () => P.lift(f, glint));
        });
        if (now > 0)
          P.alpha(1 - clamp((now - Math.max(...t)) / 4), () =>
            P.line(2.4, [
              [on(now), TAPE + 8],
              [on(now), 384],
            ]),
          );
      },
      p: [
        thing(all(rock, hut), from, {
          hull: ANYWHERE,
          flat: true,
          raise: false,
          lim: [-X1, Y0, X1, Y1],
          home: C,
          near: NEAR,
          art(P) {
            P.paper(rock, 0, 0, 0, 1.25);
            P.paper(hut, 0, 5, 0, 1.25);
            P.body(rock, 3);
            P.hatch(rock, 62, 7, 2);
            P.ink(hut);
            P.lift(1, rock);
            P.lift(1, hut);
          },
        }),
      ],
      looks: [
        (L) => {
          L.ps[0].set(C);
          L.data.now = AGAIN;
        },
      ],
    };
  },
  ["dome"],
);
