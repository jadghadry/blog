import { RAD, TAU, clamp, hyp } from "./math.js";
import { polar, spline } from "./shapes.js";
import { sign } from "./signs.js";

// ── the pen ─────────────────────────────────────────────────────────────────
// Draws on the plate that the press will print (see press.js).
// how: "ink" draws the figure, "paper" wipes it clean, and a number from 0 to 1 is a stippled tone.
const HOW = { ink: ["lighter", "#f00"], paper: ["multiply", "#00f"] };
const pathOf = (pts, closed) => {
  const p = new Path2D();
  pts.forEach((q, i) => (i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1])));
  if (closed) p.closePath();
  return p;
};
export const curveOf = (pts) => pathOf(spline(pts, 10));

export class Pen {
  constructor(k) {
    this.k = k;
  }
  set(how) {
    const k = this.k,
      [mode, colour] = HOW[how] || ["lighter", `rgb(0,${Math.round(255 * clamp(how))},0)`];
    k.globalCompositeOperation = mode;
    k.fillStyle = k.strokeStyle = colour;
  }
  /** runs f with everything moved, and if need be turned (degrees) and scaled */
  at(x, y, ...o) {
    const k = this.k,
      f = o.pop(),
      [r = 0, s = 1] = o;
    k.save();
    k.translate(x, y);
    if (r) k.rotate(r * RAD);
    if (s !== 1) k.scale(s, s);
    f(this);
    k.restore();
  }
  fill(how, s, x = 0, y = 0, r = 0, z = 1) {
    this.at(x, y, r, z, () => {
      this.set(how);
      this.k.fill(s.path || s);
    });
  }
  ink(s, ...o) {
    this.fill("ink", s, ...o);
  }
  paper(s, ...o) {
    this.fill("paper", s, ...o);
  }
  tone(a, s, ...o) {
    this.fill(a, s, ...o);
  }
  /** strokes a shape, a path or a list of points */
  line(w, s, how = "ink", x = 0, y = 0, r = 0, z = 1) {
    this.at(x, y, r, z, () => {
      this.set(how);
      this.k.lineWidth = w;
      this.k.stroke(Array.isArray(s) ? pathOf(s) : s.path || s);
    });
  }
  dot(x, y, r, how = "ink") {
    const k = this.k;
    this.set(how);
    k.beginPath();
    k.arc(x, y, r, 0, TAU);
    k.fill();
  }
  ring(x, y, r, w, how = "ink") {
    const k = this.k;
    this.set(how);
    k.lineWidth = w;
    k.beginPath();
    k.arc(x, y, r, 0, TAU);
    k.stroke();
  }
  /** a clean object with an inked outline */
  body(s, w = 5, shade = 0) {
    this.paper(s);
    if (shade) this.tone(shade, s);
    this.line(w, s);
  }
  clip(s, f) {
    const k = this.k;
    k.save();
    k.clip(s.path || s);
    f(this);
    k.restore();
  }
  /** what is lifted hides the air behind it, and glows at night or throws a shadow by day. 1 is for what shines */
  lift(b, s) {
    const k = this.k;
    k.globalCompositeOperation = "lighten";
    k.fillStyle = `rgb(0,0,${Math.round(255 * clamp(b))})`;
    k.fill(s.path || s);
  }
  sign(i, x, y, h, how = "ink", r = 0) {
    this.fill(how, sign(i, h), x, y, r);
  }
  /** a row of n dots centred on x: the game's way of saying first, second, third */
  pips(n, x, y, how, gap, r) {
    for (let i = 0; i < n; i++) this.dot(x + (i - (n - 1) / 2) * gap, y, r, how);
  }
  alpha(a, f) {
    const k = this.k,
      before = k.globalAlpha;
    k.globalAlpha = before * a;
    f(this);
    k.globalAlpha = before;
  }
  /** soft round light that fades to nothing */
  pool(a, x, y, rx, ry = rx) {
    const k = this.k,
      g = k.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, `rgba(0,255,0,${a})`);
    g.addColorStop(1, "rgba(0,255,0,0)");
    k.save();
    k.translate(x, y);
    k.scale(rx, ry);
    k.globalCompositeOperation = "lighter";
    k.fillStyle = g;
    k.beginPath();
    k.arc(0, 0, 1, 0, TAU);
    k.fill();
    k.restore();
  }
  /** a tone that changes from one side to the other */
  fade(s, x0, y0, a0, x1, y1, a1) {
    const k = this.k,
      g = k.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, `rgba(0,255,0,${a0})`);
    g.addColorStop(1, `rgba(0,255,0,${a1})`);
    k.globalCompositeOperation = "lighter";
    k.fillStyle = g;
    k.fill(s.path || s);
  }
  /** a tone that changes with the distance from x, y: f says how much, for 0 (there) to 1 (r away, and beyond) */
  halo(s, x, y, r, f) {
    const k = this.k,
      g = k.createRadialGradient(x, y, 0, x, y, r);
    for (let i = 0; i <= 16; i++) g.addColorStop(i / 16, `rgb(0,${Math.round(255 * f(i / 16))},0)`);
    k.globalCompositeOperation = "lighter";
    k.fillStyle = g;
    k.fill(s.path || s);
  }
  /** engraved parallel lines inside a shape */
  hatch(s, ang, gap, w) {
    const [a, b, c, d] = s.box,
      R = hyp(c - a, d - b) / 2 + gap,
      p = new Path2D();
    for (let t = -R; t <= R; t += gap) {
      p.moveTo(-R, t);
      p.lineTo(R, t);
    }
    this.clip(s, () => this.line(w, p, "ink", (a + c) / 2, (b + d) / 2, ang));
  }
}
/** ticks round a face, heavier at the quarters */
export const ticks = (P, x, y, r, n, len, w, how) => {
  for (let i = 0; i < n; i++)
    P.line(i % (n / 4) ? w : w * 2.1, [polar(r, (i * 360) / n, x, y), polar(r - len, (i * 360) / n, x, y)], how);
};
/** something to draw on. Firefox gets one in memory, as it would have to fetch every picture back from the graphics chip */
export const board = () =>
  document.createElement("canvas").getContext("2d", { alpha: false, willReadFrequently: !navigator.vendor });

/** what never changes is drawn once for every size of the window, and then only copied */
export class Still {
  /** where it lies: left, top, width and height. What is soft anyway can be drawn many times smaller */
  constructor(box, small = 1) {
    Object.assign(this, { box, small, v: null, of: null, k: null });
  }
  /** puts it on the plate, moved by dx, dy if it is a soft one. It is drawn again for another view, or another of */
  put(P, v, of, paint, dx = 0, dy = 0) {
    const [l, t, w, h] = this.box,
      z = v.k / this.small,
      [x, y] = [v.cx * v.dpr + l * v.k, v.cy * v.dpr + t * v.k],
      [X, Y] = this.small > 1 ? [x, y] : [Math.floor(x), Math.floor(y)]; // whole pixels stay sharp
    this.k ||= board();
    const { k } = this,
      c = k.canvas;
    P.k.save();
    if (k.isContextLost?.()) {
      // the graphics chip has just been restarted: for a moment there is nothing to copy
      this.v = null;
      P.k.translate(dx, dy);
      paint(P);
    } else {
      if (this.v !== v || this.of !== of) {
        c.width = Math.ceil(w * z) + 1;
        c.height = Math.ceil(h * z) + 1;
        k.setTransform(z, 0, 0, z, x - X - l * z, y - Y - t * z);
        k.lineCap = k.lineJoin = "round";
        paint(new Pen(k));
        Object.assign(this, { v, of });
      }
      P.k.setTransform(this.small, 0, 0, this.small, X + dx * v.k, Y + dy * v.k);
      P.k.drawImage(c, 0, 0);
    }
    P.k.restore();
  }
}
