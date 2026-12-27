import { RAD, angDiff, clamp, hyp, lerp, smooth } from "./math.js";
import { Pen, Still } from "./pen.js";
import { NONE, box } from "./shapes.js";

// ── the stage: one picture at a time ────────────────────────────────────────
// Units: 0, 0 is the middle of the picture, y points down, and the picture is 920 × 780.
// pol 0 prints ink on paper, 1 prints light in the dark.
export const SW = 920,
  SH = 780;
export const SHEET = box(-SW / 2, -SH / 2, SW, SH);
/** for things that can be held anywhere in the picture */
export const ANYWHERE = box(-3000, -3000, 6000, 6000);

export const RIDDLES = [];
/** a riddle: its name, two hints, a maker that deals it from dice, and the signs it can't use */
export const riddle = (name, say, make, not = []) => RIDDLES.push({ name, say, make, not });

/** the part of a riddle's background that never changes */
export const ground = new Still([-SW / 2, -SH / 2, SW, SH]);

/** something that moves: its shape, where it is found [x, y, turn, u], and how it is moved (mv).
 *  Let go near its home, it falls into place */
export const thing = (s, from, o = {}) => ({ s, from, mv: "free", ...o });
/** something turned by dragging anywhere: u grows by 1 along k units; stops are places where it clicks */
export const dial = (o) => thing(NONE, [0, 0, 0, 0], { hull: ANYWHERE, mv: "dial", raise: false, flat: true, ...o });

/** x, y, r, u are where a thing should be; X, Y, R, U follow softly and are what is drawn */
class Piece {
  constructor(d, i) {
    Object.assign(this, { d, i, mv: d.mv, z: i, lift: 0, held: false, wig: 0, m: {} });
    this.set(d.from);
    this.snap();
  }
  set([x, y, r = 0, u = 0]) {
    Object.assign(this, { x, y, r, u });
  }
  snap() {
    [this.X, this.Y, this.R, this.U] = [this.x, this.y, this.r, this.u];
  }
  /** what a finger can hit */
  get hull() {
    const h = this.d.hull || this.d.s;
    return typeof h === "function" ? h(this) : h;
  }
  local(x, y) {
    const a = -this.R * RAD,
      dx = x - this.X,
      dy = y - this.Y;
    return [dx * Math.cos(a) - dy * Math.sin(a), dx * Math.sin(a) + dy * Math.cos(a)];
  }
}

export class Level {
  constructor(def, view) {
    Object.assign(this, { def, view, t: 0, data: {}, news: [], hints: 0, moved: false, hand: null, slip: 9 });
    this.fresh = true; // something has changed that the pieces themselves don't tell
    this.ps = def.p.map((d, i) => new Piece(d, i));
    this.top = this.ps.length;
    def.init?.(this);
  }
  snapAll() {
    this.ps.forEach((p) => p.snap());
  }
  /** something fell into place: the game answers with a glint and a sound */
  tell(kind, x = 0, y = 0, v = 1) {
    this.news.push([kind, x, y, v]);
  }

  // ── drawing ──
  drawPiece(P, p) {
    const { d, wig } = p,
      k = P.k,
      round = p.mv === "turn" || p.mv === "dial";
    k.save();
    k.translate(p.X + (round ? 0 : wig * 8), p.Y);
    k.rotate((p.R + (p.mv === "turn" ? wig * 4 : 0)) * RAD);
    if (p.lift > 0.01 && !d.exact) k.scale(1 + p.lift * 0.016, 1 + p.lift * 0.016);
    d.art?.(P, p, this);
    if (!d.flat) P.lift(lerp(d.lift ?? 0.34, 1, p.lift * 0.8), d.s);
    k.restore();
  }
  order() {
    return this.ps.slice().sort((a, b) => a.z - b.z);
  }
  /** draws everything the press needs for this frame */
  plate(k) {
    const { def, view: v } = this;
    if (this.pen?.k !== k) this.pen = new Pen(k);
    const P = this.pen,
      run = (f) => {
        if (!f) return;
        k.save();
        f(P, this, this.t);
        k.restore();
      };
    k.save();
    k.setTransform(v.k, 0, 0, v.k, v.cx * v.dpr, v.cy * v.dpr);
    k.lineCap = k.lineJoin = "round";
    if (!def.bare) k.clip(SHEET.path);
    if (def.ground) ground.put(P, v, def, def.ground);
    run(def.bg);
    for (const p of this.order()) this.drawPiece(P, p);
    run(def.over);
    k.restore();
  }

  // ── hands ──
  /** the thing at x, y, or the nearest one no further than slop; what can be held anywhere comes last */
  pick(x, y, slop) {
    let best = null,
      near = slop,
      any = null;
    for (const p of this.order().reverse()) {
      const h = p.hull,
        b = h.box,
        [u, v] = p.local(x, y);
      if (h === ANYWHERE) any ||= p;
      else if (u > b[0] - slop && v > b[1] - slop && u < b[2] + slop && v < b[3] + slop) {
        if (h.has(u, v)) return p;
        const g = h.gap(u, v);
        if (g < near) {
          near = g;
          best = p;
        }
      }
    }
    return best || any;
  }
  grab(p, x, y) {
    this.hand = {
      p,
      x0: x,
      y0: y,
      px: p.x,
      py: p.y,
      pu: p.u,
      raw: p.r,
      far: 0,
      t: this.t,
      a: Math.atan2(y - p.Y, x - p.X) / RAD,
    };
    p.held = true;
    this.moved = this.fresh = true;
    if (p.d.raise !== false) p.z = ++this.top;
  }
  /** a value that likes to rest on its stops */
  rest(p, v, grip = p.d.grip) {
    let hit = null;
    for (const s of p.d.stops || []) {
      const e = p.mv === "turn" ? angDiff(s, v) : s - v;
      if (Math.abs(e) < grip) {
        hit = s;
        v += e;
      }
    }
    if (hit !== null && p.m.stop !== hit) this.tell("set", ...(p.d.hull === ANYWHERE ? [0, 0] : [p.X, p.Y]), 0.7);
    p.m.stop = hit;
    return v;
  }
  drag(x, y) {
    const h = this.hand;
    if (!h) return;
    this.fresh = true;
    const { p } = h,
      d = p.d,
      v = this.view,
      dx = x - h.x0,
      dy = y - h.y0;
    h.far = Math.max(h.far, hyp(dx, dy));
    if (d.drag) d.drag(p, this, dx, dy, h);
    else if (p.mv === "free") {
      const [a, b, c, e] = d.lim || [v.x0, v.y0, v.x1, v.y1];
      p.x = clamp(h.px + dx, a, c);
      p.y = clamp(h.py + dy, b, e);
    } else if (p.mv === "x") p.x = this.rest(p, clamp(h.px + dx, ...d.lim));
    else if (p.mv === "dial") p.u = this.rest(p, clamp(h.pu + (d.axis === "y" ? dy : dx) / d.k, ...d.lim));
    else if (p.mv === "turn") {
      const a = Math.atan2(y - p.Y, x - p.X) / RAD;
      h.raw += angDiff(a, h.a) * smooth(4, 34, hyp(x - p.X, y - p.Y)); // near the middle a hand has no say
      h.a = a;
      p.r = this.rest(p, h.raw);
    }
  }
  /** lets go, and says what came of it */
  drop() {
    const h = this.hand;
    if (!h) return null;
    const { p } = h,
      d = p.d,
      tapped = h.far < this.slip && this.t - h.t < 0.6 && !!d.tap;
    this.fresh = true;
    p.held = false;
    this.hand = null;
    if (tapped) d.tap(p, this);
    let set = false;
    if (d.home && hyp(p.x - d.home[0], p.y - d.home[1]) < (d.near ?? 15)) {
      [p.x, p.y] = d.home;
      this.tell("set", ...d.home);
      set = true;
    }
    d.drop?.(p, this, h);
    return { p, tapped, set, far: h.far };
  }
  /** arranges the picture so that part n of the answer can be read (hints use this) */
  show(n) {
    this.drop();
    this.def.looks[n](this);
    this.moved = this.fresh = true;
  }
  reset() {
    this.drop();
    this.data = {};
    this.moved = false;
    this.fresh = true;
    this.ps.forEach((p) => {
      p.set(p.d.from);
      p.m = {};
      p.z = p.i;
    });
    this.top = this.ps.length;
    this.def.init?.(this);
  }
  /** hands go with dt, and what moves by itself with the tide */
  step(dt, tide = dt) {
    this.t += tide;
    this.def.tick?.(this, tide);
    for (const p of this.ps) {
      const k = 1 - Math.exp(-dt * (p.held ? 34 : 13));
      p.X += (p.x - p.X) * k;
      p.Y += (p.y - p.Y) * k;
      p.R += (p.r - p.R) * k;
      p.U += (p.u - p.U) * k;
      p.lift += ((p.held ? 1 : 0) - p.lift) * (1 - Math.exp(-dt * 14));
    }
  }
}

// ── the air behind a picture ────────────────────────────────────────────────
/** s sky [top, horizon, mist], m moon [x, y, radius, phase], mb its halo, sea the height of the horizon */
export const sky = ({ s, m, mb = [0.1, 0.9], sea = 9999, deep = 0.5, glade = 0.9 }) => ({
  sky: [...s, 0],
  moon: m || [0, -2000, 10, 0.5],
  moonB: [m ? 1 : 0, ...mb, 0],
  sea: [sea, sea > 9000 ? 0 : deep, glade, 0.3],
});
export const dark = (o) => sky({ s: [0.012, 0.085, 0.07], mb: [0.2, 0.3], deep: 0.1, glade: 1, ...o });
/** an empty night, for riddles that bring their own stars */
export const NIGHT = dark({ s: [0, 0, 0] });
/** a bright sheet with nothing on it but a little weather */
export const blank = (a, b) => sky({ s: [a, b, 0.1] });
