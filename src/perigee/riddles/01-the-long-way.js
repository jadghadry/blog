import { dotted } from "../dice.js";
import { RAD, lerp, range } from "../math.js";
import { all, disc, poly } from "../shapes.js";
import { sign as figure } from "../signs.js";
import { ANYWHERE, NIGHT, riddle, thing } from "../stage.js";
import { dotPath, far, foot, glint } from "./shared.js";

// One line through every star. William Rowan Hamilton invented this kind of puzzle in 1856, while he was in charge
// of the observatory at Dunsink.
const N = 20, // stars, with the sun and the moon
  K = 5, // signs on the way
  SIZE = 58, // how tall a sign is
  sun = all(
    disc(0, 0, 17),
    ...range(0, 8).map((i) =>
      poly([
        [-5.5, -23],
        [5.5, -23],
        [0, -37],
      ]).at(0, 0, i * 45),
    ),
  ),
  limb = range(-15, 16).map((i) => [Math.cos(i * 6 * RAD) * 30, Math.sin(i * 6 * RAD) * 30]),
  /** the bright part of the moon, for 0 (new) to 1 (full) */
  bright = (f) => poly([...limb, ...limb.map(([x, y]) => [x * (1 - 2 * f), -y])]),
  /** on which side of the line from a to b is p? */
  side = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]),
  /** the place t of the way from a to b */
  part = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];

riddle(
  "the long way",
  [
    "The line passes through every star, and through none of them twice.",
    "Follow the line from the sun to the moon, and press the signs in the order in which it meets them.",
  ],
  (R) => {
    const s = dotted(R, N, 152, { x0: -402, x1: 402, y0: -332, y1: 332 }),
      pairs = range(0, N * N)
        .map((k) => [Math.floor(k / N), k % N])
        .filter(([a, b]) => a < b),
      long = ([a, b]) => far(s[a], s[b]),
      cross = ([a, b], [c, d]) =>
        side(s[a], s[b], s[c]) * side(s[a], s[b], s[d]) < 0 && side(s[c], s[d], s[a]) * side(s[c], s[d], s[b]) < 0,
      [from, moon] = R.shuffle(R.pick(pairs.filter((l) => long(l) > 520)));
    // threads that don't cross, the shortest first
    let net = [];
    for (const l of pairs.filter((l) => long(l) < 300).sort((p, q) => long(p) - long(q)))
      if (
        s.every((p, i) => l.includes(i) || far(p, foot(p, s[l[0]], s[l[1]])) > 62) &&
        !net.some((q) => !q.some((i) => l.includes(i)) && cross(l, q))
      )
        net.push(l);
    // Sets of stars are numbers here, one bit for each star: that is what makes the search fast.
    const to = s.map((_, i) => net.reduce((m, l) => (l.includes(i) ? m | (1 << l[l[0] === i ? 1 : 0]) : m), 0)),
      stars = (m) => {
        const l = [];
        for (; m; m &= m - 1) l.push(31 - Math.clz32(m & -m));
        return l;
      },
      ALL = 2 ** N - 1,
      /** where the line can go on from star i, if these are still open: the moon comes last */
      next = (i, open) => to[i] & (open === 1 << moon ? open : open & ~(1 << moon)),
      /** can all open stars still be reached from star i, and be left again? */
      hope = (i, open) => {
        let met = 0;
        for (let more = to[i] & open; more;) {
          const q = 31 - Math.clz32(more);
          met |= 1 << q;
          more = (more | (to[q] & open)) & ~met;
        }
        return (
          met === open &&
          stars(open).every((q) => {
            const m = to[q] & (open | (1 << i));
            return q === moon || m & (m - 1);
          })
        );
      },
      /** up to so many ways that miss no star, found by trying. stuck: how often it had to turn back */
      ways = (max) => {
        const found = [],
          way = [from];
        let tries = 0;
        found.stuck = 0;
        const go = (i, open) => {
          if (++tries > 3000) throw new Error("too many ways");
          if (!open) return found.push([...way]);
          for (const q of R.shuffle(stars(next(i, open)))) {
            const rest = open & ~(1 << q);
            if (!hope(q, rest)) continue;
            way.push(q);
            go(q, rest);
            way.pop();
            if (found.length === max) return;
          }
          found.stuck++;
        };
        go(from, ALL & ~(1 << from));
        return found;
      },
      [way] = ways(1);
    if (!way) throw new Error("no way");
    /** does the way run along this thread? */
    const on = ([a, b]) => Math.abs(way.indexOf(a) - way.indexOf(b)) === 1;
    // as long as there is another way, one of its threads is cut
    for (let other; (other = ways(2).find((w) => w.join() !== way.join()));) {
      const [a, b] = R.pick(
        range(1, N)
          .map((n) => other.slice(n - 1, n + 1))
          .filter((l) => !on(l)),
      );
      to[a] &= ~(1 << b);
      to[b] &= ~(1 << a);
    }
    net = net.filter(([a, b]) => to[a] & (1 << b));

    // It has to take some thought. Somebody who always goes where the fewest threads are left must not get there …
    for (let t = 0; t < 40; t++) {
      let open = ALL & ~(1 << from);
      for (let i = from, l; (l = stars(next(i, open))).length; open &= ~(1 << i)) {
        const left = l.map((q) => stars(to[q] & open).length);
        i = R.pick(l.filter((_, n) => left[n] === Math.min(...left)));
      }
      if (!open) throw new Error("too simple");
    }
    // … somebody who never leaves a star behind has to turn back many times, even with some luck …
    if (
      range(0, 15)
        .map(() => ways(1).stuck)
        .sort((a, b) => a - b)[3] < 8
    )
      throw new Error("too simple");
    // … and looking at one star at a time, which needs two lines, must not tell much
    const known = net.map(() => 0);
    for (let more = true; more;) {
      more = false;
      for (const i of range(0, N)) {
        const at = range(0, net.length).filter((n) => net[n].includes(i)),
          open = at.filter((n) => !known[n]),
          need = (i === from || i === moon ? 1 : 2) - at.filter((n) => known[n] > 0).length;
        if (!open.length || (need && need < open.length)) continue;
        open.forEach((n) => (known[n] = need ? 1 : -1));
        more = true;
      }
    }
    if (known.filter((v) => v).length > net.length * 0.34) throw new Error("too simple");

    // signs hang on the longer threads: some on the way, and the others beside it
    const mid = ([a, b]) => part(s[a], s[b], 0.5),
      wide = R.shuffle(net).filter((l) => {
        const m = mid(l);
        return (
          long(l) > (l.includes(from) || l.includes(moon) ? 184 : 156) && // so that enough of the thread can be seen
          s.every((p) => far(p, m) > 66) &&
          net.every((q) => q === l || far(m, foot(m, s[q[0]], s[q[1]])) > 44)
        );
      }),
      held = [];
    for (const [yes, most] of [
      [true, K],
      [false, 9],
    ])
      for (const l of wide)
        if (held.length < most && on(l) === yes && held.every((q) => far(mid(l), mid(q)) > 100)) held.push(l);
    if (held.length < 9) throw new Error("no room for the signs");
    const at = ([a, b]) => Math.min(way.indexOf(a), way.indexOf(b));
    held.splice(0, K, ...held.slice(0, K).sort((p, q) => at(p) - at(q)));

    const /** a thread, and the sign that hangs on it */
      threads = net.map((l) => {
        const d = long(l),
          n = held.indexOf(l),
          [a, b] = l.map((i) => s[i]),
          dots = [];
        for (let u = n < 0 ? 0 : 36; u < d / 2 - 25; u += 14.6)
          for (const v of [-u, u]) dots.push([...part(a, b, 0.5 + v / d), 1.9]);
        return { l, d, a, b, sign: n < 0 ? null : R.nine[n], m: mid(l), dots: dotPath(dots) };
      }),
      /** the line goes on to star i, or back to it if it has been there. back: how far, in stars */
      go = (L, i, back) => {
        const p = L.ps[0],
          w = L.data.way,
          n = w.indexOf(i),
          end = w[w.length - 1];
        if (i < 0 || i === end) return;
        if (n >= 0) {
          if (w.length - 1 - n > back) return;
          w.length = n + 1;
        } else if (end !== moon && to[end] & (1 << i)) w.push(i);
        else return;
        p.set([...s[i], 0, i === from ? 0 : 1]); // the ring is smaller round a star than round the sun
        L.tell("note", 0, 0, Math.round((332 - p.y) / 74));
        if (w.length === N) L.tell("set", p.x, p.y, 2);
      },
      star = ([x, y], d) => s.findIndex((p) => far(p, [x, y]) < d);
    return {
      env: NIGHT,
      pol: 1,
      stars: 0,
      code: range(0, K).map((n) => R.nine[n]),
      init: (L) => (L.data.way = [from]),
      bg(P, L) {
        const w = L.data.way,
          end = w[w.length - 1],
          all = w.length === N,
          p = L.ps[0];
        for (const { l, a, b, d, m, sign, dots } of threads) {
          const [u, v] = l.map((i) => w.indexOf(i)),
            run = u >= 0 && v >= 0 && Math.abs(u - v) === 1,
            shut = !run && l.some((i) => w.includes(i) && (i !== end || i === moon)),
            here = !run && !shut && l.includes(end) && !all;
          if (!run) P.alpha(all ? 0.12 : shut ? 0.2 : here ? 1 : 0.6, () => P.ink(dots));
          else {
            // the last piece of the line grows with the ring at its end
            const first = u < v ? a : b,
              last = u < v ? b : a,
              t = Math.max(u, v) === w.length - 1 ? far(first, foot([p.X, p.Y], first, last)) / d : 1,
              gap = sign === null ? 0 : 36 / d;
            if (gap) {
              P.line(5, [first, part(first, last, Math.min(t, 0.5 - gap))]);
              if (t > 0.5 + gap) P.line(5, [part(first, last, 0.5 + gap), part(first, last, t)]);
            } else P.line(5, [first, part(first, last, t)]);
          }
          if (sign === null) continue;
          P.alpha(run ? 1 : all ? 0.12 : shut ? 0.2 : 0.72, () => P.sign(sign, ...m, SIZE));
          if (run) P.at(...m, () => P.lift(1, figure(sign, SIZE))); // it shines
        }
        s.forEach(([x, y], i) => {
          const seen = w.includes(i);
          if (i === from) {
            P.paper(disc(x, y, 42));
            P.ink(sun, x, y);
          } else if (i === moon) {
            P.paper(disc(x, y, 34));
            P.ring(x, y, 30, 2.6);
            P.ink(bright(lerp(0.08, 1, (w.length - 1) / (N - 1))), x, y);
            if (all) {
              P.pool(0.5, x, y, 110);
              P.lift(1, disc(x, y, 30)); // no shade on it any more
            }
          } else if (seen) {
            P.pool(0.45, x, y, 46);
            P.ink(glint, x, y);
            P.dot(x, y, 9);
          } else {
            P.paper(disc(x, y, 15));
            P.ring(x, y, 9, 2.8);
          }
        });
        if (L.hand && L.data.at && !all) P.alpha(0.6, () => P.line(2.6, [s[end], L.data.at]));
      },
      p: [
        thing(disc(0, 0, 34), [...s[from]], {
          hull: ANYWHERE,
          raise: false,
          flat: true,
          art: (P, p, L) => L.data.way.length < N && P.ring(0, 0, lerp(46, 36, p.U) + p.lift * 4, 3),
          drag(p, L, dx, dy, h) {
            const at = [h.x0 + dx, h.y0 + dy],
              was = h.at || [h.x0, h.y0],
              n = Math.ceil(far(was, at) / 24);
            if (!h.at) go(L, star(was, 60), N);
            for (const t of range(1, n + 1)) {
              const q = part(was, at, t / n);
              go(L, star(q, 40), 1);
              go(L, star(q, 60), 0);
            }
            h.at = L.data.at = at;
          },
          drop(p, L, h) {
            if (!h.at) go(L, star([h.x0, h.y0], 60), N);
            L.data.at = null;
          },
        }),
      ],
      looks: range(0, K).map((n) => (L) => {
        L.data.way = way.slice(0, n < K - 1 ? at(held[n]) + 2 : N);
        L.ps[0].set([...s[L.data.way[L.data.way.length - 1]], 0, 1]);
      }),
    };
  },
  ["sun", "moon", "star", "ring"], // they would look like stars
);
