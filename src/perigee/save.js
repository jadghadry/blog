// ── what the browser remembers ──────────────────────────────────────────────
export const Save = (() => {
  const key = "perigee",
    roll = () => Math.floor(Math.random() * 2 ** 31);
  let d = {};
  try {
    d = JSON.parse(localStorage.getItem(key)) || {};
  } catch {}
  const solved = new Set(
      (Array.isArray(d.solved) ? d.solved : []).filter((n) => Number.isInteger(n) && n >= 0 && n < 10),
    ),
    me = {
      solved,
      seed: d.seed || roll(),
      deals: d.deals || {},
      end: !!d.end,
      mute: !!d.mute,
      told: !!d.told || solved.size > 0, // how to play
      write() {
        const { seed, deals, end, mute, told } = me;
        try {
          localStorage.setItem(key, JSON.stringify({ solved: [...solved], seed, deals, end, mute, told }));
        } catch {}
      },
      /** a solved riddle is dealt afresh the next time it is opened */
      add(i) {
        solved.add(i);
        me.deals[i] = (me.deals[i] | 0) + 1;
        me.write();
      },
      wipe() {
        solved.clear();
        Object.assign(me, { seed: roll(), deals: {}, end: false });
        me.write();
      },
    };
  return me;
})();
