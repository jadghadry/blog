import "./riddles/index.js";
import { start } from "./clock.js";
import { fit, frame, title } from "./game.js";
import { Press } from "./press.js";
import { Sound } from "./sound.js";
import { $, V, cv, now } from "./state.js";

// ── begin ───────────────────────────────────────────────────────────────────
const begin = () => {
  let ok = false;
  try {
    ok = Press.init(cv, fit);
  } catch (e) {
    console.error(e);
  }
  if (!ok) {
    $("sorry").hidden = false;
    return;
  }
  title();
  start({
    frame,
    /** a slow machine gets a coarser grain.  Says whether that was possible */
    coarser() {
      if (now.q < 1 || V.dpr < 1.75) return false;
      now.q = 0.5;
      fit();
      return true;
    },
    rest(b) {
      Sound.rest(b);
      if (b && now.L.hand) {
        now.ptr = null;
        now.L.drop();
      }
    },
  });
  let wait = 0;
  const later = () => {
    clearTimeout(wait);
    wait = setTimeout(fit, 60);
  };
  addEventListener("resize", later);
  new ResizeObserver(later).observe(cv); // Safari announces a turned phone before the new size is known
  document.fonts.addEventListener("loadingdone", later); // the pictures of "how to play" lie beside its words
};
begin();
