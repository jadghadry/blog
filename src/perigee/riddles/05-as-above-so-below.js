import { REDUCED, clamp, easeOut, lerp, range, smooth } from "../math.js";
import { polar, poly } from "../shapes.js";
import { ANYWHERE, blank, riddle, thing } from "../stage.js";
import { dotPath, far, foot } from "./shared.js";

// A honeycomb, shared out among a few hearts. Every piece looks the same after half a turn round its heart. All hearts
// look alike: which pieces hold the answer shows only when no cell is left, so the whole of it has to be worked out.
// Puzzles of this kind are known as spiral galaxies.
const K = 5, // signs in the answer
  MOST = 10, // hearts
  CAP = 9, // cells in one piece, at most
  W = 118, // from one cell to the next
  GAP = 6, // from a piece to the middle of the seam beside it
  SIZE = 62, // how tall a sign is
  /** the ways out of a cell, clockwise from the upper right: x counts in half cells, y in rows */
  WAYS = [
    [1, -1],
    [2, 0],
    [1, 1],
    [-1, 1],
    [-2, 0],
    [-1, -1],
  ],
  cells = range(-3, 4).flatMap((y) =>
    range(-6, 7)
      .filter((x) => (x + y) % 2)
      .map((x) => [x, y]),
  ),
  ALL = range(0, cells.length),
  /** the number of the cell at x, y, or -1 if there is none */
  at = (x, y) => (Math.abs(x) > 6 || Math.abs(y) > 3 ? -1 : ((y + 3) * 13 + x + 6) >> 1),
  side = cells.map(([x, y]) => WAYS.map(([a, b]) => at(x + a, y + b))),
  near = side.map((l) => l.filter((c) => c >= 0)),
  spot = ([x, y]) => [(x * W) / 2, y * W * Math.sqrt(0.75)],
  mid = cells.map(spot),
  /** every place for a heart, in a cell or between two. twin: what lies opposite each cell */
  places = ALL.flatMap((a) =>
    [a, ...near[a].filter((b) => b > a)].map((b) => {
      const [x, y] = [0, 1].map((i) => cells[a][i] + cells[b][i]);
      return {
        core: a === b ? [a] : [a, b],
        at: spot([x / 2, y / 2]),
        twin: cells.map(([u, v]) => at(x - u, y - v)),
      };
    }),
  ),
  /** the place in the middle between two cells. In the notches at the edge there is none */
  between = ALL.map((a) => ALL.map((b) => places.find((h) => h.twin[a] === b))),
  // ── who has which cell: own is a list with the number of a heart for each of them, or -1 ──
  nobody = () => new Int8Array(ALL.length).fill(-1),
  /** at first every heart has only the cells it lies in */
  bare = (hearts) => {
    const own = nobody();
    hearts.forEach(({ core }, n) => core.forEach((c) => (own[c] = n)));
    return own;
  },
  /** are cell c and the one opposite both free? */
  may = (own, { twin }, c) => own[c] < 0 && twin[c] >= 0 && own[twin[c]] < 0,
  /** could heart n take cell c now? One of its cells has to be beside it */
  can = (own, hearts, c, n) => may(own, hearts[n], c) && near[c].some((b) => own[b] === n),
  /** the cells one can get to from some others, one after the other. back tells for each the one before it */
  back = new Int8Array(ALL.length),
  flood = (from, ok) => {
    const l = [...from];
    back.fill(-2);
    for (const c of from) back[c] = -1;
    for (const c of l)
      for (const b of near[c])
        if (back[b] === -2 && ok(b)) {
          back[b] = c;
          l.push(b);
        }
    return l;
  },
  /** and how many steps that takes */
  deep = (c) => (back[c] < 0 ? 0 : 1 + deep(back[c])),
  // ── dealing ──
  /** fills the free cells with new pieces, at random. False if that takes too many of them */
  share = (R, own, hearts, most = ALL.length) => {
    for (let free = ALL; (free = free.filter((c) => own[c] < 0)).length;) {
      const l = free.length - 1,
        n = hearts.length;
      if (n >= most) return false;
      if (n === most - 1) {
        // the last piece has to fill the rest. Then the first and the last free cell lie opposite each other
        const h = between[free[0]][free[l]];
        if (l >= CAP || !h || free.some((c, i) => h.twin[c] !== free[l - i])) return false;
        if (h.core.some((c) => own[c] >= 0) || flood(h.core, (c) => own[c] < 0).length <= l) return false;
        for (const c of free) own[c] = n;
        hearts.push(h);
        return true;
      }
      // the cell with the fewest ways out comes first
      let c, piece;
      for (let least = 9, i = 0; i <= l; i++) {
        let out = R.r();
        for (const b of near[free[i]]) if (own[b] < 0) out++;
        if (out < least) [c, least] = [free[i], out];
      }
      for (const h of R.shuffle(free.map((b) => between[c][b]))) {
        if (!h || h.core.some((b) => own[b] >= 0)) continue;
        flood(h.core, (b) => may(own, h, b));
        if (back[c] === -2) continue;
        const way = new Set(h.core);
        for (let b = c; b >= 0; b = back[b]) way.add(b).add(h.twin[b]);
        if (way.size > CAP || (piece && way.size < 3)) continue;
        hearts[n] = h;
        piece = [...way];
        if (way.size > 2) break;
      }
      for (const b of piece) own[b] = n;
      const { twin } = hearts[n];
      for (let t = 0, size = R.int(3, CAP - 1); t < 40 && piece.length < size; t++) {
        const b = R.pick(near[R.pick(piece)]);
        if (!may(own, hearts[n], b)) continue;
        own[b] = own[twin[b]] = n;
        piece.push(b, twin[b]);
      }
    }
    return true;
  },
  /** how many hearts could still get each cell, and the last of them */
  reach = (own, hearts) => {
    const many = new Int8Array(ALL.length),
      last = new Int8Array(ALL.length);
    hearts.forEach((h, n) => {
      for (const c of flood(h.core, (c) => own[c] === n || may(own, h, c))) {
        many[c]++;
        last[c] = n;
      }
    });
    return { many, last };
  },
  /** Thinks it through, round after round. Nobody must ever have to guess, so there always have to be free cells beside
   *  a piece that no other heart can get. work: how many cells one has to look at for that, on the whole, plain: how
   *  many are certain from the start */
  think = (hearts) => {
    const own = bare(hearts);
    let work = 0,
      plain = 0;
    for (let free; (free = ALL.filter((c) => own[c] < 0)).length;) {
      const { many, last } = reach(own, hearts),
        sure = free.filter((c) => many[c] === 1 && near[c].some((b) => own[b] === last[c]));
      if (!sure.length) return null;
      plain ||= sure.length;
      for (let n = free.length, k = sure.length; k > 0; n -= 2, k -= 2) work += (n + 1) / (k + 1);
      for (const c of sure) own[c] = own[hearts[last[c]].twin[c]] = last[c];
    }
    return { work, plain };
  },
  /** the hearts that have nothing but the cells they lie in */
  lone = (own, hearts) => {
    const size = new Int8Array(hearts.length);
    for (const n of own) size[n]++;
    return range(0, hearts.length).filter((n) => size[n] === hearts[n].core.length);
  },
  /** what is wrong with a board. 0: nothing at all */
  flaw = (own, hearts) => {
    // no more than one heart may stay alone in its cell, and nine need room for a sign
    const alone = lone(own, hearts).length,
      odd = 9 * Math.max(0, alone - 1, alone + 9 - hearts.length) + 4 * Math.max(0, hearts.length - MOST);
    if (odd) return 200 + odd;
    const p = think(hearts);
    return p ? Math.max(0, 46 - p.work, p.work - 78) + 3 * Math.max(0, p.plain - 5) : 100;
  },
  /** Somebody goes through a list of cells, each with a heart it could belong to, and again and again paints the first
   *  one that is possible. Does the honeycomb get full like that? */
  paint = (hearts, list) => {
    const own = bare(hearts);
    for (let q; (q = list.find(([c, n]) => can(own, hearts, c, n)));) own[q[0]] = own[hearts[q[1]].twin[q[0]]] = q[1];
    return !own.includes(-1);
  },
  /** Is there a way without thinking? From any side, from the edge, with whatever few could have, always to the nearest
   *  heart, or just anywhere */
  easy = (R, hearts) => {
    const { many } = reach(bare(hearts), hearts),
      list = ALL.flatMap((c) => hearts.flatMap(({ at, twin }, n) => (twin[c] < 0 ? [] : [[c, n, far(mid[c], at)]])));
    return (
      [() => 0, (c) => c, (c) => -c, (c) => mid[c][0], (c) => -mid[c][0], (c) => near[c].length, (c) => many[c]].some(
        (rank) =>
          paint(
            hearts,
            list.sort((a, b) => rank(a[0]) - rank(b[0]) || a[2] - b[2]),
          ),
      ) || range(0, 60).some(() => paint(hearts, R.shuffle(list)))
    );
  },
  /** nine pieces get a sign, each in a cell that has to be filled. The first five of them are the answer */
  hide = (R, own, hearts) => {
    const room = hearts.map(({ core }, n) => ALL.filter((c) => own[c] === n && !core.includes(c))),
      turn = R.shuffle(range(0, hearts.length)).sort((a, b) => !room[a].length - !room[b].length);
    return {
      home: turn.slice(0, 9).map((n) => R.pick(room[n])),
      hearts: turn.map((n) => hearts[n]),
      right: own.map((n) => turn.indexOf(n)),
    };
  },
  /** Starts with any board. Again and again it takes four neighbours out, shares their room out anew, and keeps what is
   *  no worse, until nothing is wrong any more, and there is no way round the thinking */
  cut = (R) => {
    let own = nobody(),
      hearts = [];
    share(R, own, hearts);
    for (let t = 0, seen = null, bad = flaw(own, hearts); t < 4000; t++) {
      if (!bad && seen !== own && !easy(R, hearts)) return hide(R, own, hearts);
      seen = own;
      const alone = lone(own, hearts),
        out = [R.pick(alone.length > 1 ? alone : range(0, hearts.length))];
      while (out.length < 4)
        out.push(own[R.pick(ALL.filter((c) => !out.includes(own[c]) && near[c].some((b) => out.includes(own[b]))))]);
      const keep = range(0, hearts.length).filter((n) => !out.includes(n)),
        o = own.map((n) => keep.indexOf(n)),
        h = keep.map((n) => hearts[n]);
      if (!share(R, o, h, Math.max(MOST, hearts.length))) continue;
      const b = flaw(o, h);
      if (b <= bad) [own, hearts, bad] = [o, h, b];
    }
    throw new Error("too simple");
  },
  // ── drawing ──
  /** corner k of cell c, clockwise from the top. by: how far it is moved outwards */
  corner = (c, k, by = 0) => polar((W / 2 + by) / Math.sqrt(0.75), k * 60, ...mid[c]),
  /** adds an outline with round corners to a path */
  round = (path, l, r) => {
    const [a, b] = [l[0], l[l.length - 1]];
    path.moveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
    l.forEach((q, i) => path.arcTo(...q, ...l[(i + 1) % l.length], r));
    path.closePath();
    return path;
  },
  ROUND = 20,
  six = range(0, 6),
  /** each cell as large as it can be, and as the honeycomb shows it */
  whole = ALL.map((c) => poly(six.map((k) => corner(c, k)))),
  frame = (path, c) =>
    round(
      path,
      six.map((k) => corner(c, k, -GAP - 1)),
      ROUND,
    ),
  /** the outlines of some pieces, going round each from edge to edge */
  outline = (own, want) => {
    const path = new Path2D(),
      seen = new Set();
    for (const c of ALL)
      for (const k of six) {
        if (own[c] < 0 || !want(own[c]) || own[side[c][k]] === own[c] || seen.has(c * 6 + k)) continue;
        const l = [];
        for (let a = c, i = k; !seen.has(a * 6 + i);) {
          seen.add(a * 6 + i);
          const b = side[a][(i + 1) % 6];
          if (own[b] === own[a]) {
            // it turns off to the next cell, round the corner of the one outside
            const o = spot(WAYS[i].map((v, n) => v + cells[a][n]));
            l.push(corner(a, i + 1).map((v, n) => v + ((v - o[n]) * GAP * 2) / W));
            [a, i] = [b, (i + 5) % 6];
          } else {
            l.push(corner(a, i + 1, -GAP));
            i = (i + 1) % 6;
          }
        }
        round(path, l, ROUND);
      }
    return path;
  },
  /** the cell at a place, or -1 */
  cellAt = (q) => {
    const d = mid.map((m) => far(m, q)),
      least = Math.min(...d);
    return least < 76 ? d.indexOf(least) : -1;
  },
  /** the place t of the way from a to b */
  part = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)],
  /** one to five dots, as on a die: they look the same upside down too */
  dots = [
    [[0, 0]],
    [
      [-12, 0],
      [12, 0],
    ],
    [
      [-21, 0],
      [0, 0],
      [21, 0],
    ],
    [
      [-11, -11],
      [11, -11],
      [-11, 11],
      [11, 11],
    ],
    [
      [-14, -14],
      [14, -14],
      [0, 0],
      [-14, 14],
      [14, 14],
    ],
  ].map((l) => dotPath(l.map((q) => [...q, 7.2]))),
  /** a heart between two cells has its dots along the way from one to the other */
  lean = ({ core: [a, b] }) => (b ? side[a].indexOf(b) * 60 - 60 : 0),
  cross = new Path2D("M-12-12 12 12M12-12-12 12"),
  /** how long half a turn takes */
  TURN = 0.7,
  /** when all is filled, the signs of the answer ring one after the other */
  FIRST = 1.1,
  NEXT = 0.32;

riddle(
  "as above, so below",
  [
    "Turn a shape upside down, round the ring in its middle, and it still looks the same.",
    "Fill every cell. Then five shapes stay black, and their dots tell you the order.",
  ],
  (R) => {
    const { home, hearts, right } = cut(R);
    const /** then it stays as it is: there is no other way to fill it */
      full = ({ own }) => !own.includes(-1),
      /** cell c goes to heart n, and the ink flows in from cell b, a little later if it has to wait */
      give = (d, c, n, b, wait) => {
        d.own[c] = d.on[c] = n;
        d.z[c] = REDUCED ? 1 : -wait;
        d.from[c] = side[c].indexOf(b);
        d.path = d.turn = null;
      },
      /** what is done on one side of a heart is done on the other side too */
      take = (L, c, n, b, wait = 0) => {
        const { twin } = hearts[n],
          { own } = L.data;
        if (own[b] !== n || !near[c].includes(b)) b = near[c].find((b) => own[b] === n);
        for (const [q, p] of [
          [c, b],
          [twin[c], twin[b]],
        ]) {
          give(L.data, q, n, p, wait);
          L.tell("note", 0, 0, Math.round(4.5 - mid[q][1] / 75));
        }
      },
      /** heart n takes one cell after the other, as far as it can. b: where the finger was before */
      follow = (L, list, n, b) => {
        const { own } = L.data;
        list.every((c, i) => {
          if (own[c] !== n) {
            if (n === undefined || !can(own, hearts, c, n)) return refuse(L, c, n);
            take(L, c, n, b, i * 0.4);
          }
          b = c;
          return true;
        });
        L.data.mine = n;
      },
      /** the pieces beside cell c, first the one somebody is at work on, then the nearest */
      beside = ({ own, mine }, c, q) => {
        const rank = (n) =>
          n === mine
            ? 0
            : Math.min(...near[c].filter((b) => own[b] === n).map((b) => far(mid[b], q))) + far(hearts[n].at, q) / 50;
        return [...new Set(near[c].map((b) => own[b]))].filter((n) => n >= 0).sort((m, n) => rank(m) - rank(n));
      },
      /** frees what has lost the cell opposite, or its way to the heart */
      tidy = (own) =>
        hearts.forEach(({ core, twin }, n) => {
          const l = flood(core, (c) => own[c] === n && own[twin[c]] === n);
          for (const c of ALL) if (own[c] === n && !l.includes(c)) own[c] = -1;
        }),
      /** Cell c stays as it is. For all the pieces beside it that were asked, one can see why: what lies opposite is
       *  taken, or there is nothing at all */
      refuse = (L, c, ...asked) => {
        const { own } = L.data,
          why = asked.filter((n) => own[c] < 0 && near[c].some((b) => own[b] === n));
        L.data.no = { c, why: why.map((n) => hearts[n].at), t: 0 };
        L.tell("tick");
      },
      /** drawn back from cell b to cell c, piece n gets shorter, if b is one of its ends */
      shorten = (L, b, c, n) => {
        const { own } = L.data,
          { core, twin } = hearts[n],
          rest = own.slice(),
          { length } = flood(core, (c) => own[c] === n);
        if (deep(b) <= deep(c)) return;
        rest[b] = rest[twin[b]] = -1;
        if (flood(core, (c) => rest[c] === n).length < length - 2) return;
        own[b] = own[twin[b]] = -1;
        L.data.path = L.data.turn = null;
        L.tell("tick");
      };
    return {
      env: blank(0.02, 0.09),
      code: R.nine.slice(0, K),
      ground: (P) => P.line(2.2, ALL.reduce(frame, new Path2D()), 0.5),
      init(L) {
        const own = bare(hearts);
        L.data = {
          own, // who has which cell
          on: own.slice(), // where there is ink: it takes a moment to flow in, and to flow out again
          z: Float32Array.from(own, (n) => (n < 0 ? 0 : 1)), // how much
          from: [], // and across which side
          path: null,
          turn: null, // the piece that is just turning
          no: null, // the answer to something that doesn't work
          last: -1, // the cell that was tapped last
          queue: [], // the other pieces that could have it
          was: null, // what everything looked like before that tap took something away
          mine: -1, // the piece somebody is at work on
          done: 0, // for how long everything has been filled
          rung: 0,
        };
      },
      tick(L, dt) {
        const d = L.data;
        for (const c of ALL) {
          const to = d.own[c] < 0 ? 0 : 1;
          if (d.z[c] === to) continue;
          d.z[c] = REDUCED ? to : to ? Math.min(1, d.z[c] + dt * 3.6) : clamp(d.z[c] - dt * 6);
          if (!to && !d.z[c]) {
            d.on[c] = -1;
            d.path = null;
          }
          L.fresh = true;
        }
        if (d.no) {
          L.fresh = true;
          if ((d.no.t += dt) > 1.4) d.no = null;
        }
        if (d.turn) {
          L.fresh = true;
          d.turn.t += dt;
          if (d.turn.t > TURN) {
            d.turn = d.path = null;
            L.tell("set");
          }
        }
        if (!full(d) || d.z.some((z) => z < 1)) Object.assign(d, { done: 0, rung: 0 });
        else if (d.done < FIRST + (K + 1) * NEXT) {
          if (!d.done) L.tell("set", 0, 0, 2);
          d.done += dt;
          if (d.rung < K && d.done > FIRST + d.rung * NEXT) L.tell("note", 0, 0, 2 * d.rung++ + 1);
          L.fresh = true;
        }
      },
      bg(P, L) {
        const d = L.data,
          pale = d.done && (REDUCED ? 1 : smooth(0.2, 0.9, d.done)),
          // once everything is filled, the answer rings: one sign after the other, and its heart shows dots
          ring = (n) => (n < K ? (d.done - FIRST - n * NEXT) / 0.6 : 0),
          swell = (n) => (REDUCED ? 1 : 1 + 0.42 * Math.sin(clamp(ring(n)) * Math.PI)),
          sign = (i, how) => P.at(...mid[home[i]], 0, swell(i), () => P.sign(R.nine[i], 0, 0, SIZE, how)),
          heart = (n) => (ring(n) > 0 ? P.paper(dots[n], 0, 0, lean(hearts[n])) : P.ring(0, 0, 10, 4.6, "paper")),
          now = d.turn?.n;
        d.path ||= [(n) => n < K && n !== now, (n) => n >= K && n !== now, (n) => n === now].map((want) =>
          outline(d.on, want),
        );
        P.ink(d.path[0]);
        if (pale) {
          P.paper(d.path[1]);
          P.tone(0.2 * pale, d.path[1]);
        }
        P.alpha(1 - pale, () => P.ink(d.path[1]));
        home.forEach((c, i) => sign(i, d.on[c] < 0 || d.on[c] === now ? "ink" : "paper"));
        for (const c of ALL) {
          if (d.on[c] < 0 || d.z[c] >= 1) continue;
          // the ink is still flowing: what it has not reached looks as it did before
          const u = easeOut(clamp(d.z[c])),
            [a, b] = [0, 1].map((n) => corner(c, d.from[c] + n)),
            rest = new Path2D(whole[c].path);
          round(
            rest,
            six.map((k) => corner(c, k, GAP)).map((q) => part(foot(q, a, b), q, u)),
            ROUND * u,
          );
          P.k.save();
          P.k.clip(rest, "evenodd");
          P.paper(whole[c]);
          P.line(2.2, frame(new Path2D(), c), 0.5);
          if (home.includes(c)) sign(home.indexOf(c), "ink");
          P.k.restore();
        }
        hearts.forEach(({ at: [x, y] }, n) => n !== now && P.at(x, y, L.ps[0].wig * 26, swell(n), () => heart(n)));
        if (d.turn) {
          // only the ink turns. The signs stay on the sheet and shine through, so that half a turn changes nothing
          const [x, y] = hearts[now].at,
            half = new Path2D(),
            a = 180 * smooth(0, TURN, d.turn.t);
          half.addPath(d.path[2], new DOMMatrix().translate(x, y).rotate(a).translate(-x, -y));
          P.line(GAP * 4, half, "paper");
          P.ink(half);
          P.clip(half, () => home.forEach((_, i) => sign(i, "paper")));
          P.at(x, y, () => heart(now));
        }
        // a line from somewhere else, on its way to a piece
        if (L.hand?.trail) P.line(4.4, [...L.hand.trail.map((c) => mid[c]), L.hand.at]);
        if (d.no) {
          // from the cell that was meant through each heart to the place opposite, and there is a cross
          const { c, why, t } = d.no,
            a = mid[c],
            cell = frame(new Path2D(), c),
            gone = (t0) => (REDUCED ? 1 : clamp((t - t0) / 0.16));
          P.alpha(1 - smooth(1, 1.4, t), () => {
            for (const [w, how] of [
              [13, "paper"],
              [4.4, "ink"],
            ]) {
              P.line(w, cell, how);
              for (const h of why) {
                const b = part(a, h, 2),
                  l = far(a, h),
                  [u, v] = [gone(0), gone(0.16)];
                P.line(w, [part(a, h, 54 / l), part(a, h, lerp(54, l - 20, u) / l)], how);
                if (v) P.line(w, [part(h, b, 20 / l), part(h, b, lerp(20, l - 20, v) / l)], how);
                if (v === 1) P.line(w, cross, how, ...b);
              }
            }
          });
        }
      },
      p: [
        thing(whole[22].at(-mid[22][0], -mid[22][1]), [...mid[22]], {
          hull: ANYWHERE,
          raise: false,
          flat: true,
          drag(p, L, dx, dy, h) {
            const d = L.data,
              was = h.at || [h.x0, h.y0],
              to = [h.x0 + dx, h.y0 + dy];
            if (h.far < L.slip || full(d)) return;
            h.at = to;
            const n = Math.ceil(far(was, to) / 24) || 1;
            for (const t of range(0, n + 1)) {
              const c = cellAt(part(was, to, t / n)),
                b = h.c;
              if (c < 0 || c === b) continue;
              h.c = c;
              d.last = -1;
              p.set([...mid[c]]);
              p.snap();
              // the finger takes the first piece it meets along with it, from cell to cell. If it began on that piece, it
              // can also draw its end back, until it goes anywhere else
              if ((h.back &&= d.own[c] === h.n)) shorten(L, b, c, h.n);
              else if (h.n !== undefined) follow(L, [c], h.n, b);
              else if (d.own[c] < 0) (h.trail ||= []).push(c);
              else {
                h.n = d.own[c];
                h.back = b === undefined;
                follow(L, (h.trail || []).reverse(), h.n, c);
                h.trail = null;
              }
            }
          },
          drop(p, L, h) {
            const d = L.data;
            if (full(d)) return;
            if (h.trail) {
              // it has not met any: one beside its first cell comes along
              const [c] = h.trail,
                l = beside(d, c, mid[c]),
                n = l.find((n) => can(d.own, hearts, c, n));
              if (n === undefined) refuse(L, c, ...l);
              else follow(L, h.trail, n);
            }
            if (h.at) return;
            const q = [h.x0, h.y0],
              c = cellAt(q),
              n = hearts.findIndex(({ core }) => core.includes(c)),
              again = c === d.last,
              { was } = d;
            if (c < 0) return;
            p.set([...mid[c]]);
            p.snap();
            Object.assign(d, { last: c, was: null });
            if (n >= 0) {
              // tapped in its middle, a piece turns upside down, and one can see that it still looks the same
              d.mine = n;
              if (REDUCED) return;
              for (const c of ALL) if (d.on[c] === n) [d.on[c], d.z[c]] = [d.own[c], d.own[c] < 0 ? 0 : 1];
              d.turn = { n, t: 0 };
              d.path = null;
              L.tell("tick");
            } else if (d.own[c] < 0) {
              // a tap fills a cell
              const l = beside(d, c, q);
              d.queue = l.filter((n) => can(d.own, hearts, c, n));
              if (again && was) {
                // it has just taken something away by mistake: that comes back
                for (const b of ALL) if (d.own[b] !== was[b]) d.own[b] = d.on[b] = was[b];
                d.queue = d.queue.filter((n) => n !== was[c]);
                d.path = null;
                L.tell("set");
              } else if (d.queue.length) follow(L, [c], d.queue.shift());
              else refuse(L, c, ...l);
            } else {
              // or frees it. Tapped again and again, it goes to every piece that could have it
              if (!again) Object.assign(d, { queue: [], was: d.own.slice() });
              d.own[c] = -1;
              d.path = d.turn = null;
              tidy(d.own);
              L.tell("tick");
              if (d.queue.length) follow(L, [c], d.queue.shift());
            }
          },
          /** the arrow keys go from cell to cell. Up and down they stay in their column as well as they can */
          walk(p, L, dx, dy) {
            const ways = dy ? (dy < 0 ? [0, 5] : [2, 3]) : [dx > 0 ? 1 : 4],
              x = (p.m.x ??= p.x) + dx * W,
              [c] = ways
                .map((k) => side[cellAt([p.x, p.y])][k])
                .filter((c) => c >= 0)
                .sort((a, b) => Math.abs(mid[a][0] - x) - Math.abs(mid[b][0] - x));
            if (c === undefined) return;
            p.set([...mid[c]]);
            p.snap();
            if (dx) p.m.x = p.x;
          },
        }),
      ],
      // a hint takes away what is wrong, and finishes one more shape of the answer. The last one fills everything
      looks: range(0, K).map((n) => (L) => {
        const d = L.data;
        d.last = -1;
        for (const c of ALL) if (d.own[c] !== right[c]) d.own[c] = -1;
        tidy(d.own);
        const open = range(0, K).filter((m) => ALL.some((c) => right[c] === m && d.own[c] !== m)),
          next = open.includes(n) ? n : open[0];
        hearts.forEach(({ core }, m) => {
          if (n < K - 1 && open.length && m !== next) return;
          for (const c of flood(core, (c) => right[c] === m)) if (d.own[c] !== m) give(d, c, m, back[c], deep(c) * 0.6);
        });
      }),
    };
  },
  ["ring"], // it would look like a heart
);
