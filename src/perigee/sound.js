import { lerp, mod } from "./math.js";
import { Save } from "./save.js";

// ── sound: a sea, a slow chord, and glass ───────────────────────────────────
// Nothing is sampled, and silence costs nothing: whenever nobody can hear it, all of it stops.
export const Sound = (() => {
  let ac,
    bus,
    rev,
    dr = [],
    noise,
    key = 5, // the title and the ending; the observatory is a fourth lower
    last = 0,
    timer = 0,
    asleep = false;
  const me = { muted: Save.mute };
  const hz = (s) => 110 * Math.pow(2, s / 12),
    now = () => ac.currentTime,
    on = () => ac && !me.muted && !asleep,
    PENT = [0, 2, 4, 7, 9],
    deg = (n) => 12 * Math.floor(n / 5) + PENT[mod(n, 5)];
  const TURN = [
    [0, 7, 12, 16, 19, 26],
    [-3, 4, 12, 16, 19, 24],
    [-7, 5, 9, 16, 21, 24],
    [-5, 2, 11, 14, 19, 26],
  ];
  const gain = (v, to) => {
    const g = ac.createGain();
    g.gain.value = v;
    if (to) g.connect(to);
    return g;
  };
  /** louder again, in about s seconds */
  const rise = (s) => {
    clearTimeout(timer);
    bus.gain.setTargetAtTime(0.9, now(), s / 3);
    if (ac.state !== "running") ac.resume().catch(() => {});
  };
  /** fades away in s seconds, and then stops */
  const hush = (s) => {
    clearTimeout(timer);
    bus.gain.setTargetAtTime(0, now(), s / 5);
    timer = setTimeout(() => ac.suspend().catch(() => {}), s * 1000);
  };
  const boot = () => {
    if (me.muted || document.hidden) return;
    if (ac) {
      if (ac.state !== "running") ac.resume().catch(() => {});
      return;
    }
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return;
    try {
      ac = new A({ latencyHint: "balanced" });
    } catch {
      return;
    }
    bus = gain(0.9);
    const c = ac.createDynamicsCompressor();
    c.threshold.value = -16;
    c.ratio.value = 5;
    bus.connect(c);
    c.connect(ac.destination);
    const n = ac.sampleRate,
      ir = ac.createBuffer(2, n * 3.6, n);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      let y = 0;
      for (let i = 0; i < d.length; i++) {
        const t = i / d.length,
          a = 0.55 * (1 - t) + 0.02;
        y += (Math.random() * 2 - 1 - y) * a;
        d[i] = y * Math.pow(1 - t, 3.2);
      }
    }
    rev = ac.createConvolver();
    rev.buffer = ir;
    rev.connect(gain(0.8, bus));
    noise = ac.createBuffer(1, n * 7, n);
    {
      const d = noise.getChannelData(0);
      let y = 0;
      for (let i = 0; i < d.length; i++) {
        y = y * 0.985 + (Math.random() * 2 - 1) * 0.13;
        d[i] = y;
      }
      for (let i = 0; i < 4000; i++) d[i] = lerp(d[d.length - 4000 + i], d[i], i / 4000);
    }
    const lfo = (f, amt, p) => {
      const o = ac.createOscillator();
      o.frequency.value = f;
      o.connect(gain(amt, p));
      o.start();
    };
    for (const [type, f, q, v, r] of [
      ["lowpass", 380, 0.3, 0.03, 0.071],
      ["bandpass", 1500, 0.5, 0.017, 0.113],
    ]) {
      const s = ac.createBufferSource();
      s.buffer = noise;
      s.loop = true;
      s.playbackRate.value = type === "lowpass" ? 1 : 1.9;
      const b = ac.createBiquadFilter();
      b.type = type;
      b.frequency.value = f;
      b.Q.value = q;
      const g = gain(v, bus);
      lfo(r, v * 0.8, g.gain);
      s.connect(b);
      b.connect(g);
      s.start();
    }
    // The echo is dear, so the chord goes without.  On a tone that never stops it does no more than this:
    // it makes it a little louder, and not quite the same in both ears.  Two short delays for each ear do that too.
    const chord = gain(1.08, bus),
      ears = ac.createChannelMerger(2);
    ears.connect(bus);
    for (const [ear, s, v] of [
      [0, 0.1207, 0.46],
      [0, 0.3076, 0.46],
      [1, 0.0796, 0.46],
      [1, 0.174, -0.46],
    ]) {
      const d = ac.createDelay(0.5),
        g = gain(v);
      d.delayTime.value = s;
      chord.connect(d);
      d.connect(g);
      g.connect(ears, 0, ear);
    }
    for (const [s, v, r] of [
      [-12, 0.026, 0.05],
      [-5, 0.013, 0.083],
      [0, 0.01, 0.061],
      [4, 0.006, 0.043],
    ]) {
      const o = ac.createOscillator();
      o.type = s < 0 ? "sine" : "triangle";
      o.frequency.value = hz(key + s);
      const g = gain(v, chord);
      lfo(r, v * 0.7, g.gain);
      o.connect(g);
      o.start();
      dr.push([o, s]);
    }
  };
  const env = (g, t, a, v, d) => {
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  };
  const bell = (s, v = 0.1, at = 0, d = 3) => {
    if (!on()) return;
    const t = now() + at,
      f = hz(s),
      o = ac.createOscillator(),
      m = ac.createOscillator(),
      mg = gain(0),
      g = gain(0, bus);
    g.connect(rev);
    o.frequency.value = f;
    m.frequency.value = f * 2.76;
    m.connect(mg);
    mg.connect(o.frequency);
    mg.gain.setValueAtTime(f * 0.9, t);
    mg.gain.exponentialRampToValueAtTime(0.5, t + d * 0.4);
    env(g, t, 0.006, v, d);
    o.connect(g);
    for (const q of [o, m]) {
      q.start(t);
      q.stop(t + d + 0.2);
    }
  };
  const pluck = (s, v = 0.1, at = 0, d = 0.8) => {
    if (!on()) return;
    const t = now() + at,
      g = gain(0, bus);
    g.connect(rev);
    env(g, t, 0.004, v, d);
    for (const [m, a] of [
      [1, 1],
      [2.003, 0.28],
    ]) {
      const o = ac.createOscillator(),
        h = gain(a, g);
      o.type = m === 1 ? "triangle" : "sine";
      o.frequency.value = hz(s) * m;
      o.connect(h);
      o.start(t);
      o.stop(t + d + 0.1);
    }
  };
  const hiss = (f0, f1, v, a, d, q = 0.8, at = 0) => {
    if (!on()) return;
    const t = now() + at,
      s = ac.createBufferSource(),
      b = ac.createBiquadFilter(),
      g = gain(0, bus);
    g.connect(rev);
    s.buffer = noise;
    s.playbackRate.value = 2.2;
    b.type = "bandpass";
    b.Q.value = q;
    b.frequency.setValueAtTime(f0, t);
    b.frequency.exponentialRampToValueAtTime(f1, t + a + d);
    env(g, t, a, v, d);
    s.connect(b);
    b.connect(g);
    s.start(t, Math.random() * 3);
    s.stop(t + a + d + 0.1);
  };
  const low = (v, at = 0, f = 92) => {
    if (!on()) return;
    const t = now() + at,
      o = ac.createOscillator(),
      g = gain(0, bus);
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(f * 0.45, t + 0.2);
    env(g, t, 0.004, v, 0.3);
    o.connect(g);
    o.start(t);
    o.stop(t + 0.4);
  };
  return Object.assign(me, {
    boot,
    bell,
    pluck,
    key(k) {
      key = k;
      if (ac) for (const [o, s] of dr) o.frequency.setTargetAtTime(hz(key + s), now(), 1.4);
    },
    grab(n) {
      pluck(key + 12 + deg(n % 8), 0.085, 0, 0.9);
    },
    drop(n, set) {
      pluck(key + deg(n % 8), 0.1, 0, 1);
      hiss(900, 260, 0.1, 0.02, 0.5);
      if (set) bell(key + 24 + deg(n % 8), 0.035, 0.05, 1.6);
    },
    tap() {
      hiss(2600, 1100, 0.44, 0.002, 0.06, 2);
      pluck(key + 12 + deg(Math.floor(Math.random() * 5)), 0.065, 0.01, 0.4);
    },
    click() {
      if (on() && now() - last > 0.05) {
        last = now();
        hiss(3200, 1900, 0.8, 0.002, 0.05, 2.2);
      }
    },
    chord(i) {
      const c = TURN[i % 4];
      c.forEach((s, n) => bell(key + 12 + s, 0.075 - n * 0.006, n * 0.085, 3.6));
      low(0.22, 0, 70);
      hiss(240, 1500, 0.3, 0.7, 1.3, 0.6);
    },
    dust() {
      for (let n = 0; n < 16; n++) bell(key + 36 + deg(Math.floor(Math.random() * 9)), 0.014, Math.random() * 1.4, 0.9);
    },
    land(i) {
      bell(key + 24 + deg(i % 10), 0.055, 0, 2.4);
    },
    /** each place on the ring has its own note */
    sign(n) {
      bell(key + 12 + deg(n), 0.06, 0, 2);
    },
    /** and so has each star: the higher it stands, the higher it sounds */
    note(n) {
      bell(key + 24 + deg(n), 0.036, 0, 1.4);
    },
    set(v = 1) {
      bell(key + 24 + deg(Math.floor(Math.random() * 6)), 0.036 * v, 0.02, 1.3);
      hiss(2400, 1500, 0.34, 0.002, 0.05, 2.4);
    },
    wrong(same) {
      if (same) {
        bell(key + 12, 0.05, 0, 1.6);
        bell(key + 17, 0.05, 0.16, 2);
      } else {
        low(0.28, 0, 80);
        pluck(key - 1, 0.1, 0.02, 0.8);
        pluck(key - 5, 0.1, 0.16, 1.1);
      }
    },
    swell() {
      hiss(160, 2200, 0.5, 1.5, 1.2, 0.5);
    },
    mute(b) {
      me.muted = Save.mute = b;
      Save.write();
      if (!b) boot();
      if (ac) b ? hush(0.3) : rise(0.2);
    },
    /** nobody is there, or somebody is back */
    rest(b) {
      if (b === asleep) return;
      asleep = b;
      if (!ac || me.muted) return;
      if (!b) rise(1);
      else if (document.hidden) ac.suspend().catch(() => {});
      else hush(5);
    },
  });
})();
