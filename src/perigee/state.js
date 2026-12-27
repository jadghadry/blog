// ── what is going on right now ──────────────────────────────────────────────
export const $ = (id) => document.getElementById(id);
export const cv = $("press");

export const now = {
  scene: "", // title, how, observatory, riddle or end
  i: -1, // the open riddle, 0 to 9
  L: null, // what is on the stage
  phase: "live", // or "solve", while an answer dissolves
  time: 0,
  pt: 0, // seconds since the phase began
  idle: 0, // seconds since somebody touched something
  hurry: 1, // a click during a solve makes everything go faster
  leave: null, // what happens once the picture has sunk into the dark
  fly: null, // the dust of an answer on its way to the moon
  mask: 0, // the answer lights up
  last: 0, // the tenth riddle has just been solved
  rip: [], // rings on the water
  sel: [], // the signs that have been chosen, as places on the ring
  line: 1, // how far the thread to the last one has grown
  hot: -1, // the sign under the mouse
  shake: 0, // the moon says no
  mx: 0,
  my: 0,
  ptr: null, // the finger that holds something
  touch: false,
  q: 1, // coarser grain while the machine is slow
};
/** what the press is told for every picture */
export const fx = {
  reveal: 0,
  flood: 0,
  dust: 1,
  wave: 0,
  box: [0, 0, 1, 1],
  to: [0, 0, 0, 0],
  at: [0, 0],
  lx: 0,
  ly: 0,
  orb: 0.02, // the moon in the ring, 0 new to 0.5 full
  orbTo: 0.02,
  wax: 0, // how bright the moon over the observatory makes the night, in solved riddles
};
/** the view: where everything is, in css pixels (see layout.js) */
export let V = null;
export const setV = (v) => {
  V = v;
};
