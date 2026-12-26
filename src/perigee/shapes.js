import { RAD, TAU, clamp, hyp, lerp, mod } from "./math.js";

// ── shapes: flattened outlines we can transform, combine, hit-test and fill ─
// A contour is an array of [x,y]. Positive area = solid, negative area = hole (non-zero fill).
const areaOf = (c) => {
  let a = 0;
  for (let i = 0, n = c.length; i < n; i++) {
    const p = c[i],
      q = c[(i + 1) % n];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a / 2;
};
const solid = (c) => (areaOf(c) < 0 ? c.slice().reverse() : c);

export class Shape {
  constructor(contours) {
    this.c = contours;
    this._p = null;
    this._b = null;
  }
  /** Path2D, built on first use */
  get path() {
    if (!this._p) {
      const p = new Path2D();
      for (const c of this.c) {
        if (c.length < 2) continue;
        p.moveTo(c[0][0], c[0][1]);
        for (let i = 1; i < c.length; i++) p.lineTo(c[i][0], c[i][1]);
        p.closePath();
      }
      this._p = p;
    }
    return this._p;
  }
  /** a moved / turned (degrees) / scaled copy */
  at(x = 0, y = 0, r = 0, sx = 1, sy = sx) {
    const a = r * RAD,
      co = Math.cos(a),
      si = Math.sin(a),
      flip = sx * sy < 0;
    return new Shape(
      this.c.map((c) => {
        const o = c.map(([px, py]) => {
          const X = px * sx,
            Y = py * sy;
          return [x + X * co - Y * si, y + X * si + Y * co];
        });
        return flip ? o.reverse() : o;
      }),
    );
  }
  plus(...s) {
    return new Shape(this.c.concat(...s.map((q) => q.c)));
  }
  minus(...s) {
    return new Shape(this.c.concat(...s.map((q) => q.c.map((c) => c.slice().reverse()))));
  }
  get box() {
    if (!this._b) {
      let a = 1e9,
        b = 1e9,
        c = -1e9,
        d = -1e9;
      for (const k of this.c)
        for (const [x, y] of k) {
          if (x < a) a = x;
          if (x > c) c = x;
          if (y < b) b = y;
          if (y > d) d = y;
        }
      this._b = [a, b, c, d];
    }
    return this._b;
  }
  has(x, y) {
    const b = this.box;
    if (x < b[0] || y < b[1] || x > b[2] || y > b[3]) return false;
    let w = 0;
    for (const c of this.c)
      for (let i = 0, n = c.length; i < n; i++) {
        const [ax, ay] = c[i],
          [bx, by] = c[(i + 1) % n];
        if (ay <= y) {
          if (by > y && (bx - ax) * (y - ay) - (x - ax) * (by - ay) > 0) w++;
        } else if (by <= y && (bx - ax) * (y - ay) - (x - ax) * (by - ay) < 0) w--;
      }
    return w !== 0;
  }
  /** distance from a point to the nearest edge */
  gap(x, y) {
    let m = 1e9;
    for (const c of this.c)
      for (let i = 0, n = c.length; i < n; i++) {
        const [ax, ay] = c[i],
          [bx, by] = c[(i + 1) % n],
          dx = bx - ax,
          dy = by - ay,
          l = dx * dx + dy * dy;
        const t = l ? clamp(((x - ax) * dx + (y - ay) * dy) / l) : 0,
          q = (ax + dx * t - x) ** 2 + (ay + dy * t - y) ** 2;
        if (q < m) m = q;
      }
    return Math.sqrt(m);
  }
  /** n random places inside, evenly spread, as one list of x and y: the shape is cut into 200 thin slices */
  grains(n) {
    const [, top, , low] = this.box,
      d = (low - top) / 200,
      cuts = [], // where a cut begins, its height, and the length of all the cuts before it
      o = new Float32Array(n * 2);
    let sum = 0;
    for (let y = top + d / 2; y < low; y += d) {
      const hits = [];
      for (const c of this.c)
        c.forEach(([bx, by], i) => {
          const [ax, ay] = c[i ? i - 1 : c.length - 1];
          if (ay <= y !== by <= y) hits.push([ax + ((y - ay) / (by - ay)) * (bx - ax), by > ay ? 1 : -1]);
        });
      hits.sort((p, q) => p[0] - q[0]);
      let w = 0;
      hits.forEach(([x, s], i) => {
        if (!(w += s)) return; // a hole, or the outside
        cuts.push([x, y, sum]);
        sum += hits[i + 1][0] - x;
      });
    }
    for (let i = 0, j = 0; i < n; i++) {
      const at = ((i + Math.random()) / n) * sum;
      while (cuts[j + 1]?.[2] <= at) j++;
      o[i * 2] = cuts[j][0] + at - cuts[j][2];
      o[i * 2 + 1] = cuts[j][1] + (Math.random() - 0.5) * d;
    }
    return o;
  }
}
export const NONE = new Shape([]);
export const all = (...s) => new Shape([].concat(...s.flat().map((q) => q.c)));

// ── makers ──────────────────────────────────────────────────────────────────
export const poly = (pts) => new Shape([solid(pts)]);
export const box = (x, y, w, h) =>
  poly([
    [x, y],
    [x + w, y],
    [x + w, y + h],
    [x, y + h],
  ]);
export const oval = (x, y, rx, ry = rx, n = 0) => {
  n = n || clamp(Math.round(Math.max(rx, ry) * 0.9), 14, 160);
  const p = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    p.push([x + Math.cos(a) * rx, y + Math.sin(a) * ry]);
  }
  return poly(p);
};
export const disc = (x, y, r) => oval(x, y, r, r);
export const ring = (x, y, R, r) => disc(x, y, R).minus(disc(x, y, r));
export const rbox = (x, y, w, h, r) => {
  r = Math.min(r, w / 2, h / 2);
  const p = [],
    q = (cx, cy, a) => {
      for (let i = 0; i <= 8; i++) {
        const t = (a + i * 11.25) * RAD;
        p.push([cx + Math.cos(t) * r, cy + Math.sin(t) * r]);
      }
    };
  q(x + w - r, y + r, -90);
  q(x + w - r, y + h - r, 0);
  q(x + r, y + h - r, 90);
  q(x + r, y + r, 180);
  return poly(p);
};
/** wedge of a ring between two angles (degrees, clockwise from east) */
export const arcband = (x, y, R, r, a0, a1) => {
  const n = Math.max(4, Math.ceil(Math.abs(a1 - a0) / 3)),
    p = [];
  for (let i = 0; i <= n; i++) {
    const a = lerp(a0, a1, i / n) * RAD;
    p.push([x + Math.cos(a) * R, y + Math.sin(a) * R]);
  }
  for (let i = n; i >= 0; i--) {
    const a = lerp(a0, a1, i / n) * RAD;
    p.push([x + Math.cos(a) * r, y + Math.sin(a) * r]);
  }
  return poly(p);
};
/** Catmull-Rom through points of any dimension */
export const spline = (pts, per = 12, closed = false) => {
  const n = pts.length,
    out = [],
    g = (i) => (closed ? pts[mod(i, n)] : pts[clamp(i, 0, n - 1)]);
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = g(i - 1),
      b = g(i),
      c = g(i + 1),
      d = g(i + 2);
    for (let j = 0; j < per; j++) {
      const t = j / per,
        t2 = t * t,
        t3 = t2 * t;
      out.push(
        b.map(
          (_, k) =>
            0.5 *
            (2 * b[k] +
              (c[k] - a[k]) * t +
              (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 +
              (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t3),
        ),
      );
    }
  }
  if (!closed) out.push(pts[n - 1].slice());
  return out;
};
/** soft closed outline through control points */
export const blob = (pts, per = 10) => poly(spline(pts, per, true));
/** a stroke whose width breathes: points are [x, y, width] */
export const ribbon = (pts, { per = 12, a = "round", b = "round", raw = false } = {}) => {
  const s = raw ? pts : spline(pts, per),
    n = s.length,
    L = [],
    R = [],
    cap = (p, ang, w) => {
      const o = [];
      for (let i = 1; i < 10; i++) {
        const t = ang + Math.PI * (i / 10);
        o.push([p[0] + Math.cos(t) * w, p[1] + Math.sin(t) * w]);
      }
      return o;
    };
  let a0 = 0,
    a1 = 0;
  for (let i = 0; i < n; i++) {
    const p = s[Math.max(0, i - 1)],
      q = s[Math.min(n - 1, i + 1)],
      an = Math.atan2(q[1] - p[1], q[0] - p[0]),
      w = Math.max(0.1, s[i][2] / 2);
    if (!i) a0 = an;
    a1 = an;
    L.push([s[i][0] + Math.sin(an) * w, s[i][1] - Math.cos(an) * w]);
    R.push([s[i][0] - Math.sin(an) * w, s[i][1] + Math.cos(an) * w]);
  }
  const o = L.concat(
    b === "round" ? cap(s[n - 1], a1 - Math.PI / 2, s[n - 1][2] / 2) : [],
    R.reverse(),
    a === "round" ? cap(s[0], a0 + Math.PI / 2, s[0][2] / 2) : [],
  );
  return poly(o);
};
export const bar = (x1, y1, x2, y2, w, w2 = w, caps = "flat") =>
  ribbon(
    [
      [x1, y1, w],
      [x2, y2, w2],
    ],
    { raw: true, a: caps, b: caps },
  );
/** points along a circle carrying a width, for ribbon() */
export const along = (cx, cy, r, a0, a1, w, n = 24) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n,
      a = lerp(a0, a1, t) * RAD;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r, typeof w === "function" ? w(t) : w];
  });

/** SVG path data → Shape (all commands, curves flattened) */
export const S = (d) => {
  const tk = d.match(/[a-zA-Z]|-?(?:\d*\.\d+|\d+)(?:e-?\d+)?/g),
    out = [];
  let i = 0,
    c = [],
    x = 0,
    y = 0,
    sx = 0,
    sy = 0,
    px = 0,
    py = 0,
    cmd = "";
  const num = () => parseFloat(tk[i++]),
    end = () => {
      if (c.length > 2) out.push(c);
      c = [];
    };
  const cub = (x1, y1, x2, y2, X, Y) => {
    const n = clamp(Math.ceil((hyp(x1 - x, y1 - y) + hyp(x2 - x1, y2 - y1) + hyp(X - x2, Y - y2)) / 7), 6, 40);
    for (let k = 1; k <= n; k++) {
      const t = k / n,
        u = 1 - t;
      c.push([
        u * u * u * x + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * X,
        u * u * u * y + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * Y,
      ]);
    }
    px = x2;
    py = y2;
    x = X;
    y = Y;
  };
  while (i < tk.length) {
    if (/[a-zA-Z]/.test(tk[i])) cmd = tk[i++];
    const r = cmd === cmd.toLowerCase(),
      ox = r ? x : 0,
      oy = r ? y : 0;
    switch (cmd.toUpperCase()) {
      case "M":
        end();
        x = ox + num();
        y = oy + num();
        sx = x;
        sy = y;
        c.push([x, y]);
        cmd = r ? "l" : "L";
        px = x;
        py = y;
        break;
      case "L":
        x = ox + num();
        y = oy + num();
        c.push([x, y]);
        px = x;
        py = y;
        break;
      case "H":
        x = ox + num();
        c.push([x, y]);
        px = x;
        py = y;
        break;
      case "V":
        y = oy + num();
        c.push([x, y]);
        px = x;
        py = y;
        break;
      case "C":
        cub(ox + num(), oy + num(), ox + num(), oy + num(), ox + num(), oy + num());
        break;
      case "S":
        cub(2 * x - px, 2 * y - py, ox + num(), oy + num(), ox + num(), oy + num());
        break;
      case "Q": {
        const a = ox + num(),
          b = oy + num(),
          X = ox + num(),
          Y = oy + num();
        cub(x + ((a - x) * 2) / 3, y + ((b - y) * 2) / 3, X + ((a - X) * 2) / 3, Y + ((b - Y) * 2) / 3, X, Y);
        px = a;
        py = b;
        break;
      }
      case "A": {
        let rx = Math.abs(num()),
          ry = Math.abs(num());
        const ph = num() * RAD,
          la = num(),
          sw = num(),
          X = ox + num(),
          Y = oy + num();
        const co = Math.cos(ph),
          si = Math.sin(ph),
          dx = (x - X) / 2,
          dy = (y - Y) / 2,
          u = co * dx + si * dy,
          v = -si * dx + co * dy;
        const lm = (u * u) / (rx * rx) + (v * v) / (ry * ry);
        if (lm > 1) {
          rx *= Math.sqrt(lm);
          ry *= Math.sqrt(lm);
        }
        const q =
          Math.sqrt(
            Math.max(0, (rx * rx * ry * ry - rx * rx * v * v - ry * ry * u * u) / (rx * rx * v * v + ry * ry * u * u)),
          ) * (la === sw ? -1 : 1);
        const cx = (q * rx * v) / ry,
          cy = (-q * ry * u) / rx,
          mx = co * cx - si * cy + (x + X) / 2,
          my = si * cx + co * cy + (y + Y) / 2;
        const t0 = Math.atan2((v - cy) / ry, (u - cx) / rx);
        let dt = Math.atan2((-v - cy) / ry, (-u - cx) / rx) - t0;
        if (sw && dt < 0) dt += TAU;
        if (!sw && dt > 0) dt -= TAU;
        const n = Math.max(6, Math.ceil(Math.abs(dt) / 0.07));
        for (let k = 1; k <= n; k++) {
          const t = t0 + (dt * k) / n;
          c.push([
            mx + co * rx * Math.cos(t) - si * ry * Math.sin(t),
            my + si * rx * Math.cos(t) + co * ry * Math.sin(t),
          ]);
        }
        x = X;
        y = Y;
        px = x;
        py = y;
        break;
      }
      case "Z":
        x = sx;
        y = sy;
        end();
        break;
    }
  }
  end();
  return new Shape(out.map(solid));
};
/** outer circle R at the origin with a bite of radius r centred at (d,0) */
export const crescent = (R, r, d) => {
  const ca = clamp((R * R - r * r + d * d) / (2 * d * R), -1, 1),
    a = Math.acos(ca),
    hx = R * ca,
    hy = R * Math.sin(a),
    b = Math.atan2(hy, hx - d),
    p = [],
    n = 90;
  for (let i = 0; i <= n; i++) {
    const t = lerp(a, TAU - a, i / n);
    p.push([Math.cos(t) * R, Math.sin(t) * R]);
  }
  for (let i = 0; i <= n; i++) {
    const t = lerp(TAU - b, b, i / n);
    p.push([d + Math.cos(t) * r, Math.sin(t) * r]);
  }
  return poly(p);
};
export const half = (x, y, r, a0 = -90, a1 = 90) => {
  const p = [];
  for (let i = 0; i <= 60; i++) {
    const a = lerp(a0, a1, i / 60) * RAD;
    p.push([x + Math.cos(a) * r, y + Math.sin(a) * r]);
  }
  return poly(p);
};
/** a hairline, for details cut into the ink */
export const line = (pts, w = 3, sm = true) =>
  ribbon(
    pts.map((p) => [p[0], p[1], p[2] || w]),
    sm ? {} : { raw: true },
  );
/** everything above a (tilted) waterline on a height grid → one path; plus contour strokes at the given depths */
export const landAt = (F, W, H, x0, y0, c, lev) => {
  const p = new Path2D();
  for (let j = 0; j < H - 1; j++) {
    let run = -1;
    for (let i = 0; i < W; i++) {
      let q = 0;
      if (i < W - 1) {
        const a = F[j * W + i] - lev(i),
          b = F[j * W + i + 1] - lev(i + 1),
          d = F[(j + 1) * W + i] - lev(i),
          e = F[(j + 1) * W + i + 1] - lev(i + 1);
        q = (a > 0) + (b > 0) + (e > 0) + (d > 0);
        if (q > 0 && q < 4) {
          const X = x0 + i * c,
            Y = y0 + j * c,
            P = [
              [X, Y, a],
              [X + c, Y, b],
              [X + c, Y + c, e],
              [X, Y + c, d],
            ];
          let first = true;
          for (let k = 0; k < 4; k++) {
            const u = P[k],
              w = P[(k + 1) % 4],
              put = (x, y) => {
                first ? p.moveTo(x, y) : p.lineTo(x, y);
                first = false;
              };
            if (u[2] > 0) put(u[0], u[1]);
            if (u[2] > 0 !== w[2] > 0) {
              const t = u[2] / (u[2] - w[2]);
              put(lerp(u[0], w[0], t), lerp(u[1], w[1], t));
            }
          }
          p.closePath();
        }
      }
      if (q === 4) {
        if (run < 0) run = i;
      } else if (run >= 0) {
        p.rect(x0 + run * c, y0 + j * c, (i - run) * c, c);
        run = -1;
      }
    }
  }
  return p;
};
/** the line along which the heights of a grid are lev, as one path of long unbroken strokes */
export const contour = (F, W, H, x0, y0, c, lev) => {
  // The line crosses the edges of the grid.  Edge 2k runs from point k to the right, edge 2k + 1 runs down
  const at = new Float32Array(4 * W * H), // where it crosses them
    to = new Int32Array(4 * W * H).fill(-1), // and which two edges it goes on to
    p = new Path2D(),
    cross = (e, k, d) => {
      const u = F[k] - lev,
        t = u / (u - F[k + d] + lev);
      at[2 * e] = x0 + ((k % W) + (d === 1 ? t : 0)) * c;
      at[2 * e + 1] = y0 + (Math.floor(k / W) + (d === 1 ? 0 : t)) * c;
    },
    join = (a, b) => {
      to[to[2 * a] < 0 ? 2 * a : 2 * a + 1] = b;
      to[to[2 * b] < 0 ? 2 * b : 2 * b + 1] = a;
    };
  for (let k = 0; k < W * (H - 1); k++) {
    if (k % W === W - 1) continue;
    const a = F[k] > lev,
      b = F[k + 1] > lev,
      d = F[k + W] > lev,
      e = F[k + W + 1] > lev;
    if (a === b && b === d && d === e) continue;
    const o = [];
    if (a !== b) (cross(2 * k, k, 1), o.push(2 * k));
    if (b !== e) (cross(2 * k + 3, k + 1, W), o.push(2 * k + 3));
    if (d !== e) (cross(2 * (k + W), k + W, 1), o.push(2 * (k + W)));
    if (a !== d) (cross(2 * k + 1, k, W), o.push(2 * k + 1));
    for (let n = 0; n < o.length; n += 2) join(o[n], o[n + 1]);
  }
  const follow = (e) => {
    p.moveTo(at[2 * e], at[2 * e + 1]);
    for (const first = e; ;) {
      const n = to[2 * e] >= 0 ? 2 * e : 2 * e + 1,
        next = to[n];
      if (next < 0) return;
      to[n] = -1;
      to[to[2 * next] === e ? 2 * next : 2 * next + 1] = -1;
      if (next === first) return p.closePath();
      p.lineTo(at[2 * next], at[2 * next + 1]);
      e = next;
    }
  };
  // first the lines that end at the edge of the grid, then the closed ones
  for (let e = 0; e < 2 * W * H; e++) if (to[2 * e] >= 0 && to[2 * e + 1] < 0) follow(e);
  for (let e = 0; e < 2 * W * H; e++) if (to[2 * e] >= 0) follow(e);
  return p;
};
/** walk a polyline and return n evenly spaced points */
export const resample = (pts, n) => {
  let L = 0;
  const d = pts.map((p, i) => (i ? (L += hyp(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1])) : 0)),
    o = [];
  let j = 0;
  for (let i = 0; i < n; i++) {
    const s = (i / (n - 1)) * L;
    while (j < pts.length - 2 && d[j + 1] < s) j++;
    const a = pts[j],
      b = pts[Math.min(j + 1, pts.length - 1)],
      t = clamp((s - d[j]) / ((d[j + 1] ?? d[j]) - d[j] || 1));
    o.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t)]);
  }
  return o;
};

export const sizeOf = (s) => {
  const b = s.box;
  return [b[2] - b[0], b[3] - b[1]];
};
/** many copies of small shapes in one path: list of [shape, x, y, turn] */
export const flock1 = (l) => {
  const p = new Path2D();
  for (const [s, x, y, r = 0] of l) {
    const c = Math.cos(r * RAD),
      n = Math.sin(r * RAD);
    p.addPath(s.path, new DOMMatrix([c, n, -n, c, x, y]));
  }
  return p;
};
export const polar = (r, a, x = 0, y = 0) => [x + Math.cos((a - 90) * RAD) * r, y + Math.sin((a - 90) * RAD) * r];
/** a shape made to fit into a box, centred */
export const fitIn = (s, w, h) => {
  const [a, b, c, d] = s.box,
    z = Math.min(w / (c - a), h / (d - b));
  return s.at((-(a + c) / 2) * z, (-(b + d) / 2) * z, 0, z);
};
