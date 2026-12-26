import { range } from "../math.js";
import { box } from "../shapes.js";
import { NIGHT, riddle, thing } from "../stage.js";

riddle(
  "running away",
  [
    "They are all made of the same stuff, but some of them are running away from us.",
    "Slide the black comb across the bands of light. In some rows all five windows light up at once. The first to do so, from the left, comes first.",
  ],
  (R) => {
    const g = 12, // how wide one line is
      N = 64,
      X0 = -350,
      K = R.int(3, 5),
      rows = R.shuffle(R.nine),
      comb = [0];
    R.some([2, 3, 4, 5, 6], 4).forEach((q) => comb.push(comb[comb.length - 1] + q));
    const wide = comb[4],
      last = N - wide - 1,
      Y = (i) => (i - 4) * 81;
    let shift;
    for (let t = 0; !shift; t++) {
      if (t > 200) throw new Error("shift");
      const l = R.some(range(3, last), K).sort((a, b) => a - b);
      if (l.every((v, i) => !i || v - l[i - 1] > 3)) shift = l;
    }
    const who = R.some(range(0, 9), K),
      lit = rows.map(() => range(0, N).map(() => R.yes(0.56)));
    who.forEach((r, k) => comb.forEach((o) => (lit[r][shift[k] + o] = true)));
    // nowhere else may all five windows light up
    lit.forEach((l, r) => {
      const k = who.indexOf(r),
        keep = new Set(k < 0 ? [] : comb.map((o) => shift[k] + o));
      for (let s = 0; s <= last; s++)
        if ((k < 0 || s !== shift[k]) && comb.every((o) => l[s + o]))
          l[s + R.pick(comb.filter((o) => !keep.has(s + o)))] = false;
    });
    const light = new Path2D(),
      card = box(-30, -384, (wide + 1) * g + 60, 768),
      windows = new Path2D(),
      cut = new Path2D(card.path);
    lit.forEach((l, i) => {
      for (let a = 0, b; a < N; a = b + 1) {
        for (b = a; l[b]; b++);
        if (b > a) light.rect(X0 + a * g, Y(i) - 25, (b - a) * g, 50);
      }
      comb.forEach((o) => windows.rect(o * g + 1.5, Y(i) - 21, g - 3, 42));
    });
    cut.addPath(windows);
    return {
      env: NIGHT,
      pol: 1,
      stars: 0,
      code: who.map((i) => rows[i]),
      ground(P) {
        P.ink(light);
        rows.forEach((c, i) => P.sign(c, -414, Y(i), 50));
      },
      p: [
        thing(card, [X0, 0], {
          mv: "x",
          raise: false,
          lim: [X0, X0 + last * g],
          stops: range(0, last + 1).map((s) => X0 + s * g),
          grip: 4,
          flat: true,
          art(P, p) {
            for (const how of ["paper", 0.13]) {
              P.set(how);
              P.k.fill(cut, "evenodd");
            }
            P.line(3.4, card);
            P.line(1.5, windows, 0.55);
            P.clip(windows, () => P.at(-p.X, 0, () => P.lift(1, light)));
          },
        }),
      ],
      looks: shift.map((s) => (L) => (L.ps[0].x = X0 + s * g)),
    };
  },
);
