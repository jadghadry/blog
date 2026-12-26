import { dotted } from "../dice.js";
import { RAD, TAU, angDiff, clamp, range } from "../math.js";
import { disc, polar, poly } from "../shapes.js";
import { sign } from "../signs.js";
import { NIGHT, SH, SW, riddle, thing } from "../stage.js";
import { dotPath, far, foot, starSize } from "./shared.js";

const LAMP = 64, // how far the light reaches
  /** how far p is from a meteor and its sparks */
  off = (p, f) => far(p, foot(p, f.a, f.e)),
  /** where two lines meet: one through p in the direction g, one through q in the direction h */
  meet = (p, g, q, h) => {
    const [a, b] = polar(1, g),
      [c, d] = polar(1, h),
      s = a * d - b * c,
      t = ((q[0] - p[0]) * d - (q[1] - p[1]) * c) / s;
    return Math.abs(s) < 0.05 ? null : [p[0] + a * t, p[1] + b * t];
  };

riddle(
  "where they come from",
  [
    "They all seem to come from somewhere.",
    "Lay the two threads over two meteors with the same number of sparks. Where they cross hangs a lamp, and it shows you a sign. One spark comes first.",
  ],
  (R) => {
    const K = 4,
      room = { x0: -390, x1: 390, y0: -324, y1: 236 },
      spots = dotted(R, K, 230, room), // where the meteors begin, and where the signs of the answer are
      signs = R.shuffle(R.nine),
      knot = [R.at(-90, 90), R.at(70, 150)], // the threads cross here when the riddle begins
      fall = [];
    /** adds three meteors that come from spot k, clear of the spots and of each other */
    const shower = (k) => {
      const mine = [],
        outside = ([x, y]) => Math.abs(x) > 440 || y < -370 || y > 296;
      for (let t = 0; mine.length < 3; t++) {
        if (t > 160) throw new Error("meteors");
        const g = R.at(0, 360),
          r = R.at(105, 380),
          l = R.at(66, 116),
          [a, b, e] = [r, r + l, r + l + 74].map((q) => polar(q, g, ...spots[k])),
          f = { a, b, e, g, k },
          along = range(0, 9).map((n) => polar(r + (n * (l + 74)) / 8, g, ...spots[k]));
        if (outside(a) || outside(e) || spots.some((p) => off(p, f) < 52)) continue;
        if ([...fall, ...mine].some((q) => along.some((p) => off(p, q) < 34))) continue;
        if (mine.every((q) => Math.abs(angDiff(q.g, g, 180)) > 28)) mine.push(f);
      }
      fall.push(...mine);
    };
    spots.forEach((_, k) => shower(k));
    // meteors that don't belong together must not lead to a sign
    const lies = fall
      .flatMap((f, i) => fall.slice(i + 1).map((g) => f.k !== g.k && [meet(f.a, f.g, g.a, g.g), f.k, g.k]))
      .filter((w) => w && w[0]);
    if (spots.some((s, k) => far(s, knot) < 130 || lies.some(([p, i, j]) => k !== i && k !== j && far(s, p) < LAMP)))
      throw new Error("a lie");
    // five more signs that one can only find by accident
    for (let t = 0; spots.length < 9; t++) {
      if (t > 3000) throw new Error("spots");
      const p = [R.at(room.x0, room.x1), R.at(room.y0, room.y1)];
      if (
        [knot, ...spots].every((s) => far(s, p) > 126) &&
        fall.every((f) => off(p, f) > 52) &&
        lies.every(([q]) => far(q, p) > LAMP)
      )
        spots.push(p);
    }
    const dust = dotPath(range(0, 220).map(() => [R.at(-455, 455), R.at(-385, 385), starSize(R, 0.7, 2.2)])),
      faint = dotPath(range(0, 1500).map(() => [R.at(-460, 460), R.at(-390, 390), R.at(0.6, 1.3)])), // only a lamp shows them
      trails = new Path2D(),
      heads = new Path2D(),
      sparks = [];
    for (const f of fall) {
      const [x, y] = polar(1, f.g),
        [a, b] = [f.a, f.b];
      f.body = poly([
        a,
        [b[0] - y * 4.4, b[1] + x * 4.4],
        [b[0] + x * 9, b[1] + y * 9],
        [b[0] + y * 4.4, b[1] - x * 4.4],
      ]);
      heads.addPath(f.body.path);
      trails.moveTo(...polar(30, f.g, ...a));
      trails.lineTo(...b);
      for (let i = 0; i <= f.k; i++) sparks.push([...polar(25 + i * 15, f.g, ...b), 4.3]);
    }
    heads.addPath(dotPath(sparks));
    return {
      env: NIGHT,
      pol: 1,
      stars: 0,
      code: signs.slice(0, K),
      bg(P, L) {
        P.tone(0.55, dust);
        P.line(15, trails, 0.16);
        P.ink(heads);
        const ends = L.ps.map((p) => [p.X + p.wig * 8, p.Y]),
          turn = L.ps.map((p) => p.R),
          q = meet(ends[0], turn[0], ends[1], turn[1]),
          lit = !!q && Math.abs(q[0]) < SW / 2 + LAMP && Math.abs(q[1]) < SH / 2 + LAMP,
          threads = new Path2D();
        L.ps.forEach((p, i) => {
          if (p.m.on) P.lift(1, p.m.on.body);
          for (const g of [turn[i], turn[i] + 180]) {
            threads.moveTo(...polar(lit ? LAMP : 0, g, ...(lit ? q : ends[i])));
            threads.lineTo(...polar(1500, g, ...(lit ? q : ends[i])));
          }
        });
        P.line(2.3, threads);
        if (!lit) return;
        const lamp = new Path2D();
        lamp.arc(...q, LAMP, 0, TAU);
        P.pool(0.42, ...q, LAMP * 1.7);
        P.line(1.6, lamp, 0.8);
        P.clip(lamp, () => {
          P.ink(faint);
          spots.forEach((s, i) => {
            if (far(s, q) > LAMP + 38) return;
            P.at(...s, () => {
              const c = sign(signs[i], 62);
              P.ink(c);
              P.lift(1, c);
            });
          });
        });
      },
      p: [-330, 330].map((x) =>
        thing(disc(0, 0, 18), [x, 342, Math.atan2(knot[1] - 342, knot[0] - x) / RAD + 90], {
          flat: true,
          hull: disc(0, 0, 28),
          /** a thread follows the hand, and swings into line with a meteor */
          drag(p, L, dx, dy, h) {
            const at = [clamp(h.px + dx, -450, 450), clamp(h.py + dy, -380, 380)],
              f = fall.reduce((a, b) => (off(at, b) < off(at, a) ? b : a)),
              on = off(at, f) < Math.max(26, L.slip) ? f : null;
            [p.x, p.y] = on ? foot(at, f.a, f.e) : at;
            if (on === p.m.on) return;
            p.m.on = on;
            if (!on) return;
            p.r += angDiff(f.g, p.r, 180);
            const other = L.ps[1 - p.i].m.on;
            if (other && other !== f && other.k === f.k) L.tell("set", ...spots[f.k]);
            else L.tell("tick");
          },
          art(P) {
            P.paper(disc(0, 0, 18));
            P.ring(0, 0, 18, 3.4);
            P.dot(0, 0, 4);
          },
        }),
      ),
      looks: range(0, K).map((k) => (L) => {
        fall
          .filter((f) => f.k === k)
          .slice(0, 2)
          .forEach((f, i) => {
            const p = L.ps[i];
            p.set([...f.a, p.r + angDiff(f.g, p.r, 180)]);
            p.m.on = f;
          });
      }),
    };
  },
);
