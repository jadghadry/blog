import { hyp, lerp, range, rng } from "./math.js";
import { Save } from "./save.js";
import { NAMES } from "./signs.js";
import { RIDDLES } from "./stage.js";

// ── chance ──────────────────────────────────────────────────────────────────
/** loaded with a seed: the same number always deals the same riddle */
const dice = (seed, not) => {
  const r = rng(seed),
    R = {
      r,
      at: (a, b) => lerp(a, b, r()),
      int: (a, b) => a + Math.floor(r() * (b - a + 1)),
      yes: (p = 0.5) => r() < p,
      sgn: () => (r() < 0.5 ? -1 : 1),
      pick: (l) => l[Math.floor(r() * l.length)],
      shuffle(l) {
        l = l.slice();
        for (let i = l.length - 1; i > 0; i--) {
          const j = Math.floor(r() * (i + 1));
          [l[i], l[j]] = [l[j], l[i]];
        }
        return l;
      },
      some: (l, n) => R.shuffle(l).slice(0, n),
    };
  /** the nine signs of this deal. Their order says nothing yet about where they stand round the moon */
  R.nine = R.some(
    range(0, NAMES.length).filter((i) => !not.includes(NAMES[i])),
    9,
  );
  return R;
};
/** n points that keep their distance */
export const dotted = (R, n, gap, { x0, y0, x1, y1 }) => {
  const o = [];
  for (let i = 0; i < n; i++) {
    let best = null,
      far = -1;
    for (let t = 0; t < 160 && far < 1.12; t++) {
      const x = R.at(x0, x1),
        y = R.at(y0, y1);
      let d = 1e9;
      for (const p of o) if ((d = Math.min(d, hyp(p[0] - x, p[1] - y) / gap)) <= far) break;
      if (d > far) {
        far = d;
        best = [x, y];
      }
    }
    o.push(best);
  }
  return o;
};
const mingle = (...n) =>
  n.reduce((h, x) => {
    h = Math.imul(h ^ ((x + 0x9e3779b9) | 0), 0x5bd1e995);
    return h ^ (h >>> 15);
  }, 0x2545f491) >>> 0;
/** deals riddle i: signs, places and decoys all come out of the dice, and an unlucky deal is thrown again */
export const deal = (i, seed = mingle(Save.seed, i, Save.deals[i] | 0)) => {
  const { name, say, make, not } = RIDDLES[i];
  for (let t = 0; ; t++)
    try {
      const R = dice(seed + t * 7919, not);
      const riddle = make(R);
      // round the moon they are mixed again, so that their places say nothing about the answer.
      // Where the places are the riddle, it returns the signs itself, as `nine`, in the right order
      return { name, say, nine: R.shuffle(R.nine), ...riddle };
    } catch (e) {
      if (t > 500) throw e;
    }
};
