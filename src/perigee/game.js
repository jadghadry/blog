import { FAST, SLOW, recovered, wake } from "./clock.js";
import { deal } from "./dice.js";
import { FINALE } from "./finale.js";
import { Keys } from "./hands.js";
import { HOW } from "./how.js";
import { plan } from "./layout.js";
import { REDUCED, TAU, clamp, easeInOut, hyp, lerp, smooth, watch } from "./math.js";
import { OBSERVATORY, phase } from "./observatory.js";
import { Press } from "./press.js";
import { drawRing, glow, shine } from "./ring.js";
import { Save } from "./save.js";
import { all } from "./shapes.js";
import { inRow, sign } from "./signs.js";
import { Sound } from "./sound.js";
import { Level, RIDDLES } from "./stage.js";
import { $, V, cv, fx, now, setV } from "./state.js";
import { TITLE } from "./title.js";
import { UI } from "./ui.js";

/** puts everything in its place */
const lay = () => {
  const D = window.devicePixelRatio || 1,
    w = Math.max(200, cv.clientWidth),
    h = Math.max(200, cv.clientHeight),
    dpr = (D <= 2.5 ? D : D / (D > 3.5 ? 2 : 1.5)) * now.q; // simple ratios keep the grain even
  setV(plan(w, h, dpr, now.scene));
  Press.size(Math.round(w * dpr), Math.round(h * dpr));
  UI.place();
  if (now.L) now.L.view = V;
};
/** the window has changed */
export const fit = () => {
  lay();
  if (now.fly) landed();
  if (now.phase === "solve") grind(now.L.def.code);
  wake();
};
export const px = (x, y) => [V.cx + x * V.scale, V.cy + y * V.scale];

// ── printing ────────────────────────────────────────────────────────────────
const wipe = (k) => {
  k.setTransform(1, 0, 0, 1, 0, 0);
  k.globalAlpha = 1;
  k.globalCompositeOperation = "source-over";
  k.fillStyle = "#000";
  k.fillRect(0, 0, k.canvas.width, k.canvas.height);
};
/** draws the plate again */
const draw = (L) => {
  wipe(Press.k);
  L.plate(Press.k);
  Keys.mark(L);
  if (now.scene === "riddle") drawRing(L.pen, L);
};
const print = (fresh) => {
  const L = now.L,
    d = L.def,
    r = V.dpr,
    env = typeof d.env === "function" ? d.env(L) : d.env,
    time = REDUCED ? 3 : now.time,
    no = now.shake > 0 ? Math.sin(now.shake * 46) * now.shake * 16 : 0;
  if (fresh) draw(L);
  const picture = {
    dpr: r,
    time,
    airTime: env.sea[1] ? time : Math.floor(time * REST) / REST, // clouds are in no hurry
    pol: d.pol || 0,
    reveal: fx.reveal,
    dust: fx.dust,
    stars: d.stars ?? 1,
    calm: REDUCED ? 0 : 1,
    flood: fx.flood,
    wave: [fx.at[0] * r, fx.at[1] * r, fx.wave * r],
    box: fx.box,
    to: fx.to,
    rip: now.rip.map((q) => ({ x: q.x * r, y: q.y * r, t: q.t, a: q.a })),
    light: [fx.lx * r, fx.ly * r],
    cx: V.cx * r,
    cy: V.cy * r,
    scale: V.k,
    env,
    sheet: V.sheet.map((q) => q * r),
    orb: now.scene === "riddle" ? [(V.orb[0] + no) * r, V.orb[1] * r, V.orb[2] * r, fx.orb] : [0, 0, 0, 0],
  };
  Press.print(picture, fresh);
};
/** the signs of an answer, large, in one row or two */
const large = (code) => {
  const half = Math.ceil(code.length / 2),
    rows = code.length > 5 ? [code.slice(0, half), code.slice(half)] : [code];
  return all(
    rows
      .map((r, n) => {
        const { row, width } = inRow(r, rows.length > 1 ? 210 : 250, 46),
          f = Math.min(1, 800 / width);
        return row.map(([s, x, h]) => sign(s, h * f).at(x * f, rows.length > 1 ? (n - 0.5) * 270 : 0));
      })
      .flat(),
  );
};
/** the answer in light: print it once, and grind it into dust */
const grind = (code) => {
  const k = Press.k,
    s = large(code),
    [x, y, z] = [V.cx * V.dpr, V.cy * V.dpr, V.k],
    [a, b, c, d] = s.box,
    dust = s.grains(Press.DUST);
  wipe(k);
  k.setTransform(z, 0, 0, z, x, y);
  k.fillStyle = "#f00";
  k.fill(s.path);
  Press.keep();
  fx.box = [x + a * z, y + b * z, (c - a) * z, (d - b) * z];
  for (let i = 0; i < dust.length; i += 2) {
    dust[i] = x + dust[i] * z;
    dust[i + 1] = Press.h - y - dust[i + 1] * z;
  }
  Press.sow(dust);
};
export const ripple = (x, y, a) => {
  if (REDUCED) return;
  now.rip.push({ x, y, t: 0, a });
  if (now.rip.length > 5) now.rip.shift();
};

// ── from one scene to the next ──────────────────────────────────────────────
/** lets the picture sink into the night, then does something */
export const leave = (f) => {
  if (now.leave) return;
  now.L?.drop();
  now.ptr = null;
  Keys.off();
  if (now.fly) landed();
  if (REDUCED || !now.L || fx.reveal <= 0) {
    fx.reveal = 0;
    f();
  } else now.leave = f;
};
const show = (scene, L, white) => {
  now.scene = document.body.dataset.scene = scene;
  now.L = L;
  if (!now.fly && recovered()) now.q = 1; // here nobody sees the grain change
  lay();
  wake();
  Object.assign(now, { phase: "live", pt: 0, idle: 0, hurry: 1, mask: 0, sel: [], shake: 0 });
  Object.assign(fx, { wave: 0, reveal: white || REDUCED ? 1 : 0, orb: 0.02, orbTo: 0.02 });
  if (!now.fly) fx.dust = 1;
};
/** a riddle one has walked away from is still as one left it */
export const kept = { i: -1, L: null, sel: [] };
export const open = (i) => {
  const again = kept.i === i;
  now.i = i;
  Save.write(); // from now on the dice are cast
  show("riddle", again ? kept.L : new Level(deal(i)));
  if (again) now.sel = kept.sel;
  fx.orbTo = waxing();
  kept.i = -1;
  UI.riddle(i);
};
export const enter = (white) => {
  if (now.scene === "riddle" && now.phase === "live") Object.assign(kept, { i: now.i, L: now.L, sel: now.sel });
  now.i = -1;
  show("observatory", new Level(OBSERVATORY()), white);
  Sound.key(0);
  UI.observatory();
};
export const title = () => {
  now.i = -1;
  fx.wax = Save.solved.size;
  show("title", new Level(TITLE()));
  $("title").classList.remove("go");
  UI.title();
};
/** how to play: written on the moon that has just been pulled near */
const explain = () => {
  now.i = -1;
  show("how", new Level(HOW()), true);
  $("how").classList.remove("go");
};
const ending = () => {
  Save.end = true;
  Save.write();
  show("end", new Level(FINALE()));
  UI.end();
};

// ── the signs and the moon ──────────────────────────────────────────────────
const waxing = () => Math.min(0.02 + now.sel.length * 0.035, 0.22),
  open1 = () => now.scene === "riddle" && now.phase === "live" && !now.leave && now.shake <= 0;
export const press = (n) => {
  if (!open1()) return;
  const j = now.sel.indexOf(n);
  now.idle = 0;
  if (j >= 0) {
    now.sel.splice(j, 1);
    Sound.pluck(12 + n * 2, 0.04, 0, 0.5);
  } else {
    now.sel.push(n);
    now.line = 0;
    Sound.sign(n);
  }
  fx.orbTo = waxing();
  UI.signs();
  wake();
};
export const submit = () => {
  if (!open1()) return;
  wake();
  const { code, nine } = now.L.def,
    s = now.sel.map((n) => nine[n]);
  if (!s.length) {
    Sound.click();
    return UI.empty();
  }
  if (s.join() === code.join()) return solve();
  const same = s.length === code.length && s.every((x) => code.includes(x));
  now.shake = 0.75;
  fx.orbTo = same ? 0.25 : 0;
  if (!same) fx.orb = 0;
  Sound.wrong(same);
  UI.wrong(same);
};
const solve = () => {
  now.L.drop();
  Keys.off();
  Object.assign(now, { ptr: null, phase: "solve", pt: 0, hurry: 1, mask: 0, shake: 0 });
  fx.orbTo = 0.5;
  Save.add(now.i);
  Sound.bell(24, 0.05, 0, 3);
  UI.solved();
  grind(now.L.def.code); // nothing moves yet, so nobody notices the work
};
/** the dust has reached the moon */
const landed = () => {
  const i = now.fly.i;
  now.fly = null;
  fx.dust = 1;
  Press.unmask();
  if (V.moon) ripple(V.moon[0], V.moon[1], 0.8);
  Sound.land(i);
};
/** an answer: it lights up, the night runs over the picture, and it blows away to the moon outside */
const solving = (dt) => {
  now.pt += dt * now.hurry;
  if (!now.mask && now.pt > 0.75) {
    now.mask = 1;
    fx.dust = 0;
    fx.at = V.orb.slice(0, 2);
    Sound.chord(now.i);
  }
  if (!now.mask) return;
  fx.wave = 1 + easeInOut(clamp((now.pt - 0.75) / (REDUCED ? 0.1 : 1.25))) * (hyp(V.w, V.h) + 160);
  if (now.pt < 3.1) return;
  now.fly = { t: 0, i: now.i };
  now.mask = 0;
  now.last = Save.solved.size === RIDDLES.length && !Save.end;
  enter();
  // every grain of it lands where the moon will be a little brighter
  fx.to = [...V.moon.map((q) => q * V.dpr), Math.cos(TAU * phase(Save.solved.size))];
  Sound.dust();
};
const flow = (dt) => {
  const L = now.L;
  now.line = Math.min(1, now.line + dt * 5);
  fx.orb += (fx.orbTo - fx.orb) * (1 - Math.exp(-dt * (now.phase === "solve" ? 3.4 : 9)));
  fx.wax += (Save.solved.size - (now.fly ? 1 : 0) - fx.wax) * (1 - Math.exp(-dt * 1.8));
  if (now.shake > 0 && (now.shake -= dt) <= 0) {
    now.shake = 0;
    now.sel = [];
    fx.orbTo = 0.02;
    UI.signs();
  }
  if (now.leave) {
    fx.reveal -= dt * 3.4;
    if (fx.reveal > 0) return;
    const f = now.leave;
    fx.reveal = 0;
    now.leave = null;
    return f();
  }
  if (now.fly) {
    now.fly.t += dt * now.hurry;
    fx.dust = clamp(now.fly.t / 1.7, 0.0001);
    if (fx.dust >= 1) landed();
  }
  if (now.phase === "solve") return solving(dt);
  if (fx.reveal < 1 && !(now.fly?.t < 0.9)) fx.reveal = Math.min(1, fx.reveal + dt * 0.95 * (now.hurry > 1 ? 1.6 : 1));
  if (now.scene === "title") {
    const u = L.ps[0].U;
    fx.flood = smooth(0.66, 1.02, u);
    if (L.data.go && !$("title").classList.contains("go")) {
      $("title").classList.add("go");
      Sound.swell();
    }
    if (u > 1.06) Save.told && !L.data.ask ? enter(true) : explain();
    return;
  }
  if (now.scene === "how" && L.data.go) {
    // the moon is white already, so only the ink has to go
    fx.flood = Math.min(1, fx.flood + dt * 2.6);
    if (fx.flood === 1) enter(true);
    return;
  }
  if (fx.flood > 0) fx.flood = Math.max(0, fx.flood - dt * 1.1);
  if (now.scene !== "observatory") return;
  const { open: i, end } = L.data;
  if (i !== undefined) leave(() => open(i));
  else if (end || (now.last && !now.fly && fx.wax > RIDDLES.length - 0.03)) {
    now.last = 0;
    leave(ending);
  }
};

// ── small life ──────────────────────────────────────────────────────────────
/** things that can be moved sway a little until somebody notices */
const hello = (dt) => {
  const L = now.L,
    home = now.scene === "observatory",
    on = now.phase === "live" && !REDUCED && fx.reveal >= 1 && !L.hand;
  now.idle = L.hand ? 0 : now.idle + (on ? dt : 0);
  const c = on ? now.idle - (home ? 0.5 : L.moved ? 24 : 1.2) : -1;
  L.ps.forEach((p, n) => {
    const t =
        c < 0 || (home && Save.solved.has(p.d.riddle)) ? 0 : ((c % (home ? 9 : 14)) - Math.min(n * 0.13, 1.6)) / 1.05,
      to = t > 0 && t < 1 ? Math.sin(t * 15) * Math.sin(t * Math.PI) * (home || L.moved ? 0.5 : 0.9) : 0;
    p.wig += (to - p.wig) * (1 - Math.exp(-dt * 40));
  });
};
export const quiet = () => {
  now.idle = 0;
  for (const p of now.L.ps) p.wig = 0;
};
/** what a picture has to tell */
const NEWS = {
  set(x, y, v) {
    ripple(...px(x, y), 0.42 * v);
    Sound.set(v);
  },
  tick() {
    Sound.click();
  },
  bell(x, y, v) {
    Sound.bell(24 + v, 0.04, 0, 1.6);
  },
  note(x, y, v) {
    Sound.note(v);
  },
};
const step = (dt) => {
  now.time += dt * tide;
  Keys.step(dt);
  hello(dt);
  now.L.step(dt, dt * tide);
  flow(dt);
  if (now.scene === "riddle") shine(dt);
  for (const [what, ...o] of now.L.news.splice(0).slice(0, 6)) NEWS[what](...o);
  for (const r of now.rip) r.t += dt;
  now.rip = now.rip.filter((r) => r.t < 2.6);
  // the light comes from the moon's side, and leans a little towards the hand
  const k = 1 - Math.exp(-dt * 3),
    [mx, my] = V.moon || (V.side ? V.orb : [V.w * 0.82, -V.h * 0.1]);
  fx.lx += (lerp(mx, now.mx, 0.3) - fx.lx) * k;
  fx.ly += (lerp(my, now.my, 0.2) - fx.ly) * k;
};

// ── what is new to see? ─────────────────────────────────────────────────────
// Everything is measured in twentieths of a pixel or so: smaller steps can't be seen.
const REST = 5, // pictures a second for the grain, when nothing else moves
  things = watch(0.05),
  sways = watch(0.05),
  effects = watch(0.05),
  light = watch(0.05);
let tide = 1, // how fast the world goes: it ebbs when nobody is there
  still = 0, // for how long nothing has changed
  view = null;
/** one picture, dt seconds after the last one. alone: for how long nobody has been there. Says how many it wants a second */
export const frame = (dt, alone = 0) => {
  const here = alone < (now.scene === "end" ? 240 : document.hasFocus() ? 60 : 20);
  tide += ((here ? 1 : 0) - tide) * (1 - Math.exp(-dt * (here ? 8 : 1.5)));
  step(dt);
  const L = now.L,
    { def: d, ps } = L,
    chosen = now.scene === "riddle" && now.phase === "live" && now.sel.length > 0,
    moved = things([
      ...ps.flatMap((p) => [p.X * 4, p.Y * 4, p.R * 8, p.U * 800, p.lift * 40]),
      ps.indexOf(Keys.at),
      now.line * 40,
      ...now.sel,
      ...glow.map((g) => g * 40),
    ]),
    swayed = sways(ps.map((p) => p.wig * 8)),
    changed = effects([
      fx.reveal * 200,
      fx.flood * 200,
      fx.dust * 200,
      fx.wave,
      fx.orb * 400,
      now.shake * 100,
      now.rip.length,
    ]),
    lit = light([fx.lx / 20, fx.ly / 20, fx.wax * 20]),
    fresh = moved || swayed || L.fresh || chosen || !!d.moves || V !== view || Press.stale,
    busy = now.leave || now.fly || now.phase === "solve" || (now.last && now.scene === "observatory"),
    fast = moved || changed || L.fresh || busy || (swayed && !d.moves) || Keys.busy || now.rip.length;
  still = fast || swayed || lit ? 0 : still + dt;
  L.fresh = false;
  view = V;
  print(fresh);
  if (!V.label && !REDUCED) UI.rock(0.5 - 0.5 * Math.cos((now.time * TAU) / 5.2));
  if (fast) return FAST;
  if (!here && tide < 0.02) return 0;
  let pace = d.moves || (d.sea ? SLOW : chosen ? 12 : REST);
  if (REDUCED) pace = now.scene === "end" || still < 2 ? REST : 0;
  return swayed || lit ? Math.max(SLOW, pace) : pace;
};
