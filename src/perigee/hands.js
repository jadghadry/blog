import { FAST, SLOW, wake } from "./clock.js";
import { press, px, quiet, ripple, submit } from "./game.js";
import { RAD, clamp, hyp } from "./math.js";
import { Sound } from "./sound.js";
import { ANYWHERE, SH, SHEET, SW } from "./stage.js";
import { $, V, cv, fx, now } from "./state.js";
import { UI } from "./ui.js";

// ── hands: a mouse, fingers, and the keyboard ───────────────────────────────
const spot = (e) => {
  now.mx = e.clientX;
  now.my = e.clientY;
  return [(e.clientX - V.cx) / V.scale, (e.clientY - V.cy) / V.scale];
};
export const live = () => !now.leave && now.phase === "live" && fx.reveal > 0.35;
const onSheet = (x, y) => V.full || (Math.abs(x) < SW / 2 && Math.abs(y) < SH / 2),
  /** the title, how to play and the ending have no things to pick up */
  poster = () => now.scene === "title" || now.scene === "how" || now.scene === "end";
const grab = (p, x, y) => {
  const L = now.L;
  quiet();
  L.slip = Math.max(9, (now.touch ? 14 : 5) / V.scale);
  L.grab(p, x, y);
  if (p.d.hull !== ANYWHERE && p.mv !== "door") Sound.grab(p.i);
};
const release = () => {
  const L = now.L,
    r = L.drop();
  now.idle = 0;
  if (!r || poster()) return;
  const { p, set, far, tapped } = r,
    small = p.d.hull !== ANYWHERE;
  if (tapped) Sound.tap();
  else if (small && far > 3) Sound.drop(p.i, set);
  if (small && p.mv !== "turn" && p.mv !== "door") ripple(...px(p.x, p.y), set ? 0.8 : far < L.slip ? 0.25 : 0.45);
};
cv.addEventListener("pointerdown", (e) => {
  if (e.button || now.ptr !== null) return;
  Sound.boot();
  now.touch = e.pointerType === "touch";
  const [x, y] = spot(e);
  if (now.phase === "solve") {
    now.hurry = 2.6;
    return;
  }
  if (!live()) return;
  Keys.off();
  if (now.L.def.stir && onSheet(x, y)) now.L.def.stir(now.L, x, y, 60);
  now.ptr = e.pointerId;
  try {
    cv.setPointerCapture(e.pointerId);
  } catch {}
  const p = onSheet(x, y) ? now.L.pick(x, y, (now.touch ? 25 : 8) / V.scale) : null;
  if (p) {
    grab(p, x, y);
    cv.style.cursor = p.mv === "door" ? "pointer" : "grabbing";
  } else if (onSheet(x, y) && !poster()) ripple(e.clientX, e.clientY, 0.22);
});
cv.addEventListener("pointermove", (e) => {
  if (now.ptr !== null && e.pointerId !== now.ptr) return;
  const ox = now.mx,
    oy = now.my,
    L = now.L,
    [x, y] = spot(e),
    d = hyp(now.mx - ox, now.my - oy);
  if (!L || !live()) return;
  wake(L.hand ? FAST : SLOW); // the light follows the mouse
  if (L.def.stir && d && onSheet(x, y)) L.def.stir(L, x, y, d / V.scale);
  if (L.hand && now.ptr !== null) {
    L.drag(x, y);
    now.idle = 0;
  } else if (e.pointerType === "mouse") {
    const p = onSheet(x, y) ? L.pick(x, y, 5 / V.scale) : null;
    cv.style.cursor = !p
      ? "default"
      : p.d.tap || p.d.walk
        ? "pointer"
        : p.mv === "dial"
          ? p.d.axis === "y"
            ? "ns-resize"
            : "ew-resize"
          : "grab";
    if (now.scene === "observatory") UI.point(p);
  }
});
const up = (e) => {
  Sound.boot();
  if (e.pointerId !== now.ptr) return;
  now.ptr = null;
  cv.style.cursor = "default";
  if (now.L.hand && now.phase === "live") release();
};
cv.addEventListener("pointerup", up);
cv.addEventListener("pointercancel", up);
cv.addEventListener("contextmenu", (e) => e.preventDefault());

/** the same hands, from the keyboard: a pointer that holds one thing at a time */
export const Keys = (() => {
  let p = null,
    x = 0,
    y = 0,
    held = false,
    rest = 0,
    wait = 0;
  const down = new Set(),
    fresh = new Set(),
    late = new Set(),
    list = () => now.L.ps.filter((q) => q.hull.c.length);
  const home = () => {
    const h = p.hull,
      b = h.box;
    if (h === ANYWHERE) return p.mv === "turn" ? [220, 0] : [p.X, p.Y];
    const a = p.R * RAD;
    let u = (b[0] + b[2]) / 2,
      v = (b[1] + b[3]) / 2;
    if (p.mv === "turn" && hyp(u, v) < 60) {
      u = b[2] * 0.8;
      v = 0;
    }
    return [p.X + u * Math.cos(a) - v * Math.sin(a), p.Y + u * Math.sin(a) + v * Math.cos(a)];
  };
  const take = () => {
      if (held) return;
      [x, y] = home();
      held = true;
      grab(p, x, y);
    },
    drop = () => {
      if (!held) return;
      held = false;
      if (now.L.hand) release();
    };
  const me = {
    get on() {
      return !!p;
    },
    get at() {
      return p;
    },
    /** is a key held down? */
    get busy() {
      return !!p && down.size > 0;
    },
    off() {
      drop();
      if (p) p.lift = 0;
      p = null;
      down.clear();
      fresh.clear();
      late.clear();
    },
    pick(d) {
      const l = list();
      drop();
      if (!l.length) return false;
      const n = p ? l.indexOf(p) + d : d > 0 ? 0 : l.length - 1;
      if (n < 0 || n >= l.length) {
        p = null;
        return false;
      }
      p = l[n];
      p.lift = 1;
      Sound.click();
      if (now.scene === "observatory") UI.point(p);
      return true;
    },
    /** even the shortest press counts: it is let go only after it has been seen */
    key(k, on) {
      if (on) {
        if (!down.has(k)) fresh.add(k);
        down.add(k);
        late.delete(k);
      } else if (fresh.has(k)) late.add(k);
      else down.delete(k);
    },
    /** four corners round the thing that the keyboard holds, or round the picture if it has no shape */
    mark(L) {
      if (!p) return;
      const P = L.pen,
        k = P.k,
        h = p.hull === ANYWHERE && p.d.s.c.length ? p.d.s : p.hull,
        pg = h === ANYWHERE,
        b = pg ? [-420, -350, 420, 350] : h.box,
        g = pg ? 0 : 12,
        e = pg ? 46 : clamp(Math.min(b[2] - b[0], b[3] - b[1]) * 0.26, 13, 34);
      k.save();
      k.setTransform(V.k, 0, 0, V.k, V.cx * V.dpr, V.cy * V.dpr);
      if (!V.full) k.clip(SHEET.path);
      k.lineCap = k.lineJoin = "round";
      if (!pg) {
        k.translate(p.X, p.Y);
        k.rotate(p.R * RAD);
      }
      for (const [w, how] of [
        [10, "paper"],
        [4.4, "ink"],
      ])
        for (const [X, Y, u, v] of [
          [b[0] - g, b[1] - g, 1, 1],
          [b[2] + g, b[1] - g, -1, 1],
          [b[2] + g, b[3] + g, -1, -1],
          [b[0] - g, b[3] + g, 1, -1],
        ])
          P.line(
            w,
            [
              [X + u * e, Y],
              [X, Y],
              [X, Y + v * e],
            ],
            how,
          );
      k.restore();
    },
    tap() {
      if (!p && !me.pick(1)) return;
      if (held) return drop();
      take();
      drop();
    },
    step(dt) {
      if (!p) return;
      if (!live() || (now.L.hand && now.L.hand.p !== p) || !now.L.ps.includes(p)) {
        p = null;
        held = false;
        return;
      }
      p.lift = Math.max(p.lift, 0.55);
      const f = (down.has("Shift") ? 5 : 1) * (fresh.size ? Math.max(dt, 0.028) : dt),
        dx = (down.has("ArrowRight") ? 1 : 0) - (down.has("ArrowLeft") ? 1 : 0),
        dy = (down.has("ArrowDown") ? 1 : 0) - (down.has("ArrowUp") ? 1 : 0),
        pressed = fresh.size > 0;
      late.forEach((q) => down.delete(q));
      late.clear();
      fresh.clear();
      if (!dx && !dy) {
        if (held && (rest += dt) > 1.1) drop();
        return;
      }
      rest = 0;
      if (p.mv === "door") return;
      if (p.d.walk) {
        // from place to place: one step for every press, and more while the key is held down
        if (!pressed && (wait -= dt) > 0) return;
        wait = pressed ? 0.34 : 0.11;
        return p.d.walk(p, now.L, dx, dy);
      }
      take();
      if (!now.L.hand) return;
      if (p.mv === "turn") {
        const a = (dx || -dy) * f * 50 * RAD,
          u = x - p.X,
          v = y - p.Y;
        x = p.X + u * Math.cos(a) - v * Math.sin(a);
        y = p.Y + u * Math.sin(a) + v * Math.cos(a);
      } else {
        x += dx * f * 150;
        y += dy * f * 150;
      }
      const at = [p.x, p.y];
      now.L.drag(x, y);
      // what can be held anywhere, and has jumped to another place, takes the keyboard with it
      if (p.hull === ANYWHERE && (p.x !== at[0] || p.y !== at[1])) [x, y] = [p.x, p.y];
    },
  };
  return me;
})();
addEventListener("keydown", (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key,
    at = document.activeElement,
    on = !at || at === cv || at === document.body;
  Sound.boot();
  if (k === "m" || k === "M") return UI.mute();
  if (now.scene === "title") {
    if (on && (k === "Enter" || k === " " || k === "ArrowDown")) {
      e.preventDefault();
      $("bBegin").click();
    }
    return;
  }
  if (now.scene === "how") {
    if (k === "Escape" || (on && (k === "Enter" || k === " "))) {
      e.preventDefault();
      $("bReady").click();
    }
    return;
  }
  if (now.scene === "end") return;
  if (k === "Escape") return UI.back();
  if (now.phase === "solve") {
    now.hurry = 2.6;
    return;
  }
  if (now.scene === "riddle") {
    if (k === "h" || k === "H") return UI.hint();
    if (k === "r" || k === "R") return UI.reset();
    if (/^[1-9]$/.test(k)) {
      e.preventDefault();
      return press(k - 1);
    }
    if (k === "Backspace" && now.sel.length) return press(now.sel[now.sel.length - 1]);
    if (k === "Enter" && on) {
      e.preventDefault();
      return submit();
    }
  }
  if (!on) return;
  if (k === "Tab" && live()) {
    if (Keys.pick(e.shiftKey ? -1 : 1)) e.preventDefault();
    return;
  }
  if (k === " " || (k === "Enter" && now.scene === "observatory")) {
    e.preventDefault();
    if (live()) Keys.tap();
    return;
  }
  if (/^Arrow|^Shift$/.test(k)) {
    if (k !== "Shift") {
      e.preventDefault();
      if (!Keys.on && live()) Keys.pick(1);
    }
    Keys.key(k, true);
  }
});
addEventListener("keyup", (e) => Keys.key(e.key, false));
addEventListener("blur", () => {
  Keys.off();
});
