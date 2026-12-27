import { wake } from "./clock.js";
import { enter, kept, leave, press, quiet, ripple, submit, title } from "./game.js";
import { Keys, live } from "./hands.js";
import { seat } from "./layout.js";
import { REDUCED, clamp } from "./math.js";
import { shining } from "./observatory.js";
import { Save } from "./save.js";
import { NAMES } from "./signs.js";
import { Sound } from "./sound.js";
import { RIDDLES } from "./stage.js";
import { $, V, cv, fx, now } from "./state.js";

// ── the words and buttons round the picture ─────────────────────────────────
const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"],
  HOW = "Press the signs you find, then the moon.";

export const UI = (() => {
  const say = $("say"),
    label = $("label"),
    signs = $("signs");
  let timer = 0;

  /** puts an element over what is drawn */
  const put = (el, x, y, w, h) =>
    Object.assign(el.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
  const round = (el, x, y, r) => put(el, x - r, y - r, r * 2, r * 2);
  const score = () => (Save.solved.size ? `${Save.solved.size} of ${RIDDLES.length}` : ""),
    name = (...l) =>
      l.forEach((t, i) => {
        const el = label.children[i];
        if (el.textContent !== t) el.textContent = t;
      });
  /** the biggest type that fits */
  const size = () => {
    if (V.full) return;
    for (let f = clamp(V.w / 46, 18, 27); f > 12; f--) {
      say.style.fontSize = `${f}px`;
      if (say.scrollHeight <= V.say[3] + 2) break;
    }
  };
  /** where the words share the place of the riddle's name, it steps aside for them */
  const aside = () => label.classList.toggle("aside", now.scene === "riddle" && V.share && !!say.textContent);
  const speak = (t = "") => {
    clearTimeout(timer);
    if (say.textContent === t) return say.classList.remove("hush");
    say.classList.add("hush");
    timer = setTimeout(
      () => {
        say.textContent = t;
        say.classList.remove("hush");
        aside();
        size();
      },
      REDUCED ? 0 : 300,
    );
  };

  for (let i = 0; i < 9; i++) {
    const b = document.createElement("button");
    b.onclick = () => {
      Sound.boot();
      press(i);
      cv.focus({ preventScroll: true });
    };
    b.onpointerenter = (e) => {
      if (e.pointerType === "mouse") now.hot = i;
      wake();
    };
    b.onpointerleave = () => {
      if (now.hot === i) now.hot = -1;
      wake();
    };
    signs.append(b);
  }

  const me = {
    place() {
      if (V.label) {
        put($("bar"), ...V.bar);
        put(label, ...V.label);
        $("bar").classList.toggle("side", !!V.side);
      }
      if (now.scene === "riddle") {
        put(say, ...V.say);
        [...signs.children].forEach((b, i) => round(b, ...seat(i), V.ring[3] / 2));
        round($("moon"), V.orb[0], V.orb[1], V.orb[2] + 5);
        aside();
        size();
      } else if (!V.label) {
        const st = document.documentElement.style;
        st.setProperty("--sub", `${Math.round(V.cy + 114 * V.scale)}px`);
        st.setProperty("--end", `${Math.round(V.cy + 268 * V.scale)}px`);
        // the words on the moon lie where they find room, and the pictures go where they leave some:
        // each has a view of its own, 200 units wide
        if (now.scene === "how")
          now.L.data.at = [...document.querySelectorAll("#how i")].map((el) => {
            const b = el.getBoundingClientRect();
            return { k: (b.width / 200) * V.dpr, cx: b.x + b.width / 2, cy: b.y + b.height / 2, dpr: V.dpr };
          });
      }
    },
    signs() {
      if (now.scene !== "riddle") return;
      [...signs.children].forEach((b, i) => {
        b.setAttribute("aria-pressed", now.sel.includes(i));
        b.setAttribute("aria-label", NAMES[now.L.def.nine[i]]);
      });
    },
    riddle(i) {
      name(ROMAN[i], RIDDLES[i].name);
      say.textContent = "";
      $("bHint").disabled = $("bReset").disabled = false;
      me.signs();
      aside();
      speak(Save.solved.size ? "" : HOW);
    },
    observatory() {
      label.classList.remove("aside");
      name("the observatory", score());
    },
    /** somebody points at a thing in the observatory */
    point(p) {
      const i = p?.d.riddle;
      if (i === undefined) me.observatory();
      else name(ROMAN[i], RIDDLES[i].name + (shining(i) ? ", solved" : ""));
    },
    solved() {
      $("bHint").disabled = $("bReset").disabled = true;
      speak();
    },
    wrong(same) {
      speak(same ? "The right signs. Another order." : "");
    },
    empty() {
      speak(HOW);
    },
    /** the button on the title and on the last page rocks like a boat, u is 0 to 1 */
    rock(u) {
      const id = { title: "bBegin", end: "bAgain" }[now.scene];
      if (id) $(id).style.transform = `translateY(${5 * u}px) rotate(${-0.5 * u}deg)`;
    },
    title() {
      $("bBegin").textContent = ["pull the moon near", score()].filter(Boolean).join(" · ");
      $("bWipe").hidden = !Save.solved.size;
      $("bHow").hidden = !Save.told; // the first time it comes by itself
    },
    end() {
      Sound.key(5);
      Sound.swell();
      [0, 1, 3].forEach((c, i) => setTimeout(() => now.scene === "end" && Sound.chord(c), 1500 + i * 3600));
    },
    /** the candle: two hints, the second one for every part of the answer, and then it answers by itself */
    hint() {
      const L = now.L;
      if (now.scene !== "riddle" || !live() || now.shake > 0) return;
      const { say, looks, code, nine } = L.def,
        n = L.hints++;
      quiet();
      Sound.pluck(29, 0.05, 0, 1.4);
      if (n === 0) return speak(say[0]);
      if (n <= looks.length) {
        L.show(n - 1);
        Sound.dust();
        return speak(say[1]);
      }
      speak();
      now.sel = [];
      $("bHint").disabled = true;
      const seats = code.map((s) => nine.indexOf(s)),
        later = (f, ms) => setTimeout(() => now.L === L && now.phase === "live" && f(), ms);
      seats.forEach((s, i) => later(() => now.sel.includes(s) || press(s), 260 * i));
      later(
        () => {
          now.shake = 0;
          now.sel = seats;
          submit();
        },
        260 * seats.length + 420,
      );
    },
    reset() {
      if (now.scene !== "riddle" || !live()) return;
      now.ptr = null;
      Keys.off();
      now.L.reset();
      now.sel = [];
      fx.orbTo = 0.02;
      me.signs();
      quiet();
      ripple(V.cx, V.cy, 0.7);
      Sound.drop(0);
    },
    back() {
      if (now.leave || now.phase === "solve") return;
      if (now.scene === "riddle") leave(enter);
      else if (now.scene === "observatory") leave(title);
    },
    mute() {
      Sound.boot();
      Sound.mute(!Sound.muted);
      me.sound();
    },
    sound() {
      $("bSound").setAttribute("aria-pressed", !Sound.muted);
    },
  };

  const click = (id, f) => {
    $(id).onclick = (e) => {
      Sound.boot();
      f(e.currentTarget);
    };
  };
  click("bBack", me.back);
  click("bHint", me.hint);
  click("bReset", me.reset);
  click("bSound", me.mute);
  click("moon", () => {
    submit();
    cv.focus({ preventScroll: true });
  });
  click("bBegin", () => {
    if (now.scene === "title") now.L.data.go = true;
  });
  click("bHow", () => {
    if (now.scene === "title") now.L.data.go = now.L.data.ask = true;
  });
  click("bReady", () => {
    if (now.scene !== "how" || now.L.data.go) return;
    now.L.data.go = Save.told = true;
    $("how").classList.add("go");
    Save.write();
    Sound.swell();
    wake();
    cv.focus({ preventScroll: true });
  });
  click("bAgain", () => leave(enter));
  click("bWipe", (b) => {
    const calm = () => {
      delete b.dataset.sure;
      b.textContent = "start over";
    };
    if (b.dataset.sure) {
      calm();
      Save.wipe();
      kept.i = -1;
      ripple(V.w - 40, 26, 0.8);
      Sound.wrong(true);
      me.title();
      cv.focus({ preventScroll: true });
    } else {
      Sound.click();
      b.dataset.sure = 1;
      b.textContent = "put out the moon?";
      setTimeout(calm, 4000);
    }
  });
  me.sound();
  return me;
})();
