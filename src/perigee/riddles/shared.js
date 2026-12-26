import { TAU, clamp, hyp, range } from "../math.js";
import { polar, poly } from "../shapes.js";

/** many round dots [x, y, r] as one path */
export const dotPath = (l) => {
  const p = new Path2D();
  for (const [x, y, r] of l) {
    p.moveTo(x + r, y);
    p.arc(x, y, r, 0, TAU);
  }
  return p;
};
/** a bright star with four rays */
export const glint = poly(range(0, 8).map((i) => polar(i % 2 ? 6.5 : 27, i * 45)));
/** the size of a star: many faint ones, few bright ones */
export const starSize = (R, a = 1.2, b = 5) => a + (b - a) * Math.pow(R.r(), 3.4);
/** how far two places are apart */
export const far = (p, q) => hyp(p[0] - q[0], p[1] - q[1]);
/** the place on the line from a to b that is nearest to p */
export const foot = (p, a, b) => {
  const [x, y] = [b[0] - a[0], b[1] - a[1]],
    t = clamp(((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y));
  return [a[0] + x * t, a[1] + y * t];
};
