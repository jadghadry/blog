// ── the clock ───────────────────────────────────────────────────────────────
// A picture is only drawn when there is something new to see.  After each one the game says how many it wants
// a second: FAST while something moves, SLOW while only the sea does, a few for the grain, none when nobody is there.
export const FAST = 60,
  SLOW = 30;

let game, // what to do: frame, coarser and rest (see main.js)
  rate = 0,
  last = 0, // when the last picture was drawn
  seen = 0, // when somebody was last there
  timer = 0,
  due = 0,
  tally = {}, // for each pace: pictures since the last check, by how much they were late, and slow checks in a row
  from = 0, // pictures count from then on
  pause = 1000,
  quick = 0, // quick checks since there was trouble
  trust = 0, // how many of them it takes until the fine grain gets another chance
  lazy = false; // half as many pictures, when even the coarse grain is too much
const anew = () => {
  for (const pace of [FAST, SLOW]) tally[pace] = { n: 0, late: 0, slow: 0 };
};

const ask = () => {
  due ||= requestAnimationFrame(tick);
};
/** the next picture, just in time for the right beat of the screen */
const next = () => {
  clearTimeout(timer);
  const wait = rate < FAST ? last + 1000 / rate - 9 - performance.now() : 0;
  if (wait > 1) timer = setTimeout(ask, wait);
  else ask();
};
const tick = (t) => {
  due = 0;
  if (document.hidden) {
    rate = 0;
    return;
  }
  const gap = t - last;
  // too early?  Browsers like to call at once after a pause, and some screens are faster than anybody can see
  if (gap < (rate < FAST ? 1000 / rate - 5 : lazy ? 26 : 9.5)) return ask();
  const c = t > from && tally[rate];
  if (c) {
    c.n++;
    c.late += Math.min(gap, 250) - 1000 / (lazy ? SLOW : rate);
  }
  last = t;
  rate = game.frame(Math.min(gap / 1000, rate < FAST ? 0.25 : 0.05), (t - seen) / 1000);
  if (!rate)
    timer = setTimeout(game.rest, 4 * 60e3, true); // the music goes on for a while
  else if (c && ((c.n >= 60 && rate < FAST) || c.late > 1000)) check(c);
  else next();
};
/** Is the machine too slow?  Not if the screen is just as slow with nothing to draw, as on a phone that saves power */
const check = (c) => {
  const by = c.late / c.n;
  let k = 0,
    then;
  c.n = c.late = 0;
  if (by < 7.5) {
    c.slow = 0;
    if (c === tally[FAST]) quick++;
    return next();
  }
  quick = 0;
  if (lazy) return next();
  const beat = (t) => {
    due = 0;
    if (++k === 3) then = t; // by now the last picture is done
    if (k < 9) return (due = requestAnimationFrame(beat));
    if (t - then > 6 * 20) from = t + (pause *= 10);
    else if (++c.slow > 1) {
      // twice in a row, so it was not just busy for a moment
      anew();
      trust = trust * 8 || 4;
      lazy = !game.coarser();
    }
    next();
  };
  due = requestAnimationFrame(beat);
};
/** has all been well for a while after some trouble?  Every time it comes back that takes longer */
export const recovered = () => {
  if (!trust || quick < trust) return false;
  quick = 0;
  lazy = false;
  anew();
  return true;
};

/** somebody is there, or something has changed: from now on at least so many pictures a second */
export const wake = (least = FAST) => {
  if (!game) return;
  seen = performance.now();
  if (rate >= least) return;
  if (!rate) game.rest(false);
  rate = least;
  last = Math.max(last, seen - 16); // what stood still did not move during the pause
  if (!due) next();
};

export const start = (o) => {
  game = o;
  from = performance.now() + pause;
  anew();
  const on = (l, f) => l.split(" ").forEach((e) => addEventListener(e, f, { capture: true, passive: true }));
  on("pointerdown pointerup pointercancel click keydown keyup pageshow", () => wake());
  on("pointermove wheel focus blur", () => wake(rate || FAST));
  document.addEventListener("visibilitychange", () => {
    clearTimeout(timer);
    game.rest(document.hidden);
    if (!document.hidden) wake();
  });
  wake();
};
