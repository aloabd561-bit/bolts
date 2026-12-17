// ---------- audio.js ----------
// ===== audio: synthesized sfx + no music (Web Audio) =====
(function (BR) {
  let ac = null, master, sfxBus, musicBus, comp, noiseBuf;
  const recent = new Map();
  const A = (BR.Audio = {
    ready: false,
    init() {
      if (ac || typeof window === 'undefined') return;
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return;
      try { ac = new C(); } catch (e) { return; }
      comp = ac.createDynamicsCompressor();
      comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.15;
      master = ac.createGain(); sfxBus = ac.createGain(); musicBus = ac.createGain();
      sfxBus.connect(master); musicBus.connect(master); master.connect(comp); comp.connect(ac.destination);
      noiseBuf = ac.createBuffer(1, ac.sampleRate * 1.5, ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      A.ready = true;
      A.setVolumes(BR.save ? BR.save.settings : { master: 0.8, music: 0.55, sfx: 0.9 });
    },
    resume() { if (ac && ac.state === 'suspended') ac.resume(); },
    // an audio stream of everything the game plays (for clip recording)
    stream() { if (!ac || !comp || !ac.createMediaStreamDestination) return null; if (!A.dest) { A.dest = ac.createMediaStreamDestination(); comp.connect(A.dest); } return A.dest.stream; },
    setVolumes(s) {
      if (!ac) return;
      master.gain.value = s.master * 0.9;
      sfxBus.gain.value = s.sfx;
      musicBus.gain.value = s.music * 0.45;
    },
    sfx(name, o = {}) {
      if (!ac || ac.state !== 'running') return;
      const t = ac.currentTime;
      // throttle: max 6 of one sound in 50 ms
      const list = recent.get(name) || [];
      while (list.length && t - list[0] > 0.05) list.shift();
      if (list.length >= 6) return;
      list.push(t); recent.set(name, list);
      const fn = SFX[name];
      if (!fn) return;
      const out = ac.createGain();
      out.gain.value = (o.vol === undefined ? 1 : o.vol);
      let node = out;
      if (ac.createStereoPanner && o.x !== undefined) {
        const p = ac.createStereoPanner();
        const cam = BR.Camera ? BR.Camera.x : 640;
        p.pan.value = BR.clamp((o.x - cam) / 800, -0.8, 0.8);
        out.connect(p); p.connect(sfxBus);
      } else out.connect(sfxBus);
      fn(t, node, (o.pitch || 1) * (o.exact ? 1 : 0.95 + Math.random() * 0.1));
    },
  });

  // ---------- building blocks ----------
  function env(g, t, a, peak, dec, end = 0.0001) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(end, t + a + dec); }
  function osc(type, f0, f1, t, dur, peak, out, a = 0.002) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    env(g, t, a, peak, dur);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + a + dur + 0.05);
    return o;
  }
  function noise(t, dur, peak, out, ftype, f0, f1, q = 1, a = 0.001) {
    const s = ac.createBufferSource(); s.buffer = noiseBuf;
    const f = ac.createBiquadFilter(); f.type = ftype; f.frequency.setValueAtTime(f0, t); f.Q.value = q;
    if (f1 && f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ac.createGain(); env(g, t, a, peak, dur);
    s.connect(f); f.connect(g); g.connect(out);
    s.start(t, Math.random() * 0.5); s.stop(t + a + dur + 0.05);
  }
  function metal(t, out, base, dur, peak) {
    for (const r of [1, 2.76, 5.4, 8.93]) osc('triangle', base * r, base * r * 0.98, t, dur / r * 1.5, peak / r, out);
  }

  const SFX = {
    shot_pistol(t, o, p) { noise(t, 0.12, 0.7, o, 'bandpass', 2200 * p, 900, 0.8); osc('square', 180 * p, 60, t, 0.06, 0.25, o); },
    shot_heavy(t, o, p) { noise(t, 0.3, 0.9, o, 'lowpass', 1800 * p, 300, 0.7); osc('sine', 110 * p, 38, t, 0.3, 0.8, o); },
    shot_auto(t, o, p) { noise(t, 0.07, 0.55, o, 'bandpass', 2600 * p * (0.9 + Math.random() * 0.2), 1500, 0.9); osc('square', 140, 70, t, 0.04, 0.15, o); },
    shot_shotgun(t, o, p) { noise(t, 0.38, 1, o, 'lowpass', 2400 * p, 260, 0.6); osc('sine', 120, 40, t, 0.25, 0.8, o); },
    shot_sniper(t, o, p) { noise(t, 0.09, 0.9, o, 'highpass', 2500 * p, 2500, 0.7); osc('sine', 220, 40, t, 0.5, 0.7, o); noise(t + 0.05, 0.6, 0.18, o, 'lowpass', 900, 200, 0.5, 0.02); },
    shot_rail(t, o) { osc('sawtooth', 180, 2400, t, 0.18, 0.35, o); noise(t, 0.4, 0.6, o, 'bandpass', 3000, 600, 1.2); osc('sine', 80, 30, t, 0.4, 0.7, o); },
    shot_rocket(t, o) { noise(t, 0.5, 0.7, o, 'bandpass', 500, 2200, 1.2, 0.02); osc('sine', 90, 50, t, 0.2, 0.5, o); },
    shot_thump(t, o) { osc('sine', 170, 55, t, 0.16, 0.8, o); noise(t, 0.08, 0.3, o, 'lowpass', 900, 300); },
    shot_energy(t, o, p) { const x = osc('square', 700 * p, 180, t, 0.16, 0.22, o); const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 40; lg.gain.value = 60; l.connect(lg); lg.connect(x.frequency); l.start(t); l.stop(t + 0.2); },
    shot_weird(t, o) { osc('sine', 260, 1100, t, 0.22, 0.35, o); osc('triangle', 520, 300, t + 0.05, 0.15, 0.2, o); },
    shot_nail(t, o) { noise(t, 0.04, 0.5, o, 'highpass', 3000, 3000); metal(t, o, 1500, 0.12, 0.15); },
    beam(t, o) { osc('sawtooth', 110, 112, t, 0.07, 0.12, o); osc('square', 330, 335, t, 0.07, 0.05, o); },
    hum(t, o) { osc('sine', 70, 72, t, 0.07, 0.2, o); },
    zap(t, o) { noise(t, 0.18, 0.7, o, 'bandpass', 4200, 1800, 2); for (let i = 0; i < 4; i++) osc('square', 300 + Math.random() * 1200, 200, t + i * 0.03, 0.03, 0.15, o); },
    puff(t, o) { noise(t, 0.3, 0.9, o, 'lowpass', 300, 2200, 0.7, 0.01); },
    explode(t, o) { noise(t, 1.0, 1, o, 'lowpass', 1600, 70, 0.7); osc('sine', 80, 26, t, 0.7, 1, o); noise(t, 0.12, 0.5, o, 'highpass', 2000, 2000); },
    clank(t, o, p) { metal(t, o, 620 * p * (0.9 + Math.random() * 0.2), 0.18, 0.35); },
    hit(t, o) { noise(t, 0.06, 0.6, o, 'bandpass', 2800, 1200, 1.3); metal(t, o, 900 + Math.random() * 300, 0.08, 0.2); },
    beep(t, o) { osc('square', 1046, 1046, t, 0.07, 0.15, o); },
    block(t, o) { osc('sine', 1300, 760, t, 0.12, 0.3, o); noise(t, 0.08, 0.3, o, 'highpass', 5000, 5000); },
    parry(t, o) { osc('sine', 1567, 1567, t, 0.6, 0.35, o); osc('sine', 2350, 2350, t, 0.45, 0.2, o); osc('triangle', 784, 784, t, 0.3, 0.2, o); noise(t, 0.2, 0.25, o, 'highpass', 6000, 6000); },
    shove(t, o) { noise(t, 0.14, 0.8, o, 'lowpass', 700, 200, 0.7); osc('sine', 140, 60, t, 0.15, 0.7, o); metal(t, o, 400, 0.1, 0.15); },
    whoosh(t, o) { noise(t, 0.2, 0.35, o, 'bandpass', 500, 2200, 1.5, 0.03); },
    pickup(t, o) { [660, 880, 1320].forEach((f, i) => osc('square', f, f, t + i * 0.05, 0.06, 0.12, o)); },
    empty(t, o) { osc('square', 2000, 1500, t, 0.02, 0.15, o); },
    overheat(t, o) { noise(t, 0.45, 0.4, o, 'highpass', 3000, 6000, 0.5, 0.02); },
    jump(t, o) { osc('sine', 260, 520, t, 0.09, 0.12, o); },
    jump2(t, o) { osc('sine', 420, 880, t, 0.09, 0.12, o); },
    death(t, o) { osc('sawtooth', 420, 50, t, 0.55, 0.3, o); noise(t, 0.4, 0.6, o, 'lowpass', 1200, 150); metal(t + 0.05, o, 520, 0.3, 0.25); },
    freeze(t, o) { noise(t, 0.4, 0.4, o, 'highpass', 4000, 8000, 0.7); osc('sine', 2000, 3000, t, 0.25, 0.15, o); },
    shrink(t, o) { osc('sine', 1200, 200, t, 0.35, 0.3, o); },
    flip(t, o) { osc('triangle', 200, 1200, t, 0.3, 0.3, o); },
    disco(t, o) { [523, 659, 784, 1046].forEach((f, i) => osc('square', f, f, t + i * 0.07, 0.08, 0.12, o)); },
    saw(t, o) { osc('sawtooth', 800, 600, t, 0.12, 0.2, o); noise(t, 0.12, 0.3, o, 'bandpass', 3000, 3000, 2); },
    goal(t, o) { [523, 659, 784, 1046, 1318].forEach((f, i) => osc('square', f, f, t + i * 0.08, 0.14, 0.18, o)); noise(t, 0.6, 0.3, o, 'highpass', 4000, 4000); },
    boss(t, o) { osc('sawtooth', 55, 50, t, 1.4, 0.5, o, 0.2); osc('sawtooth', 58, 52, t, 1.4, 0.4, o, 0.2); noise(t, 1.2, 0.4, o, 'lowpass', 400, 100, 0.6, 0.3); },
    slam(t, o) { osc('sine', 90, 30, t, 0.4, 0.9, o); noise(t, 0.3, 0.7, o, 'lowpass', 900, 100); metal(t, o, 300, 0.3, 0.2); },
    ui_hover(t, o) { osc('sine', 2200, 2400, t, 0.03, 0.05, o); },
    ui_click(t, o) { osc('square', 520, 260, t, 0.06, 0.12, o); noise(t, 0.03, 0.2, o, 'highpass', 4000, 4000); },
    ui_back(t, o) { osc('square', 330, 165, t, 0.07, 0.1, o); },
    ui_slam(t, o) { noise(t, 0.6, 0.9, o, 'lowpass', 700, 60, 0.6); osc('sine', 70, 28, t, 0.6, 1, o); metal(t + 0.01, o, 260, 0.5, 0.3); },
    ui_open(t, o) { noise(t, 0.25, 0.25, o, 'bandpass', 400, 3000, 1.2, 0.05); },
    coin(t, o) { osc('square', 1318, 1318, t, 0.05, 0.12, o); osc('square', 1760, 1760, t + 0.06, 0.12, 0.12, o); },
    buy(t, o) { [784, 988, 1175, 1568].forEach((f, i) => osc('triangle', f, f, t + i * 0.06, 0.2, 0.2, o)); noise(t + 0.2, 0.5, 0.2, o, 'highpass', 5000, 5000); },
    count(t, o) { osc('square', 660, 660, t, 0.12, 0.2, o); },
    go(t, o) { osc('sawtooth', 440, 880, t, 0.3, 0.3, o); osc('square', 880, 880, t, 0.3, 0.15, o); noise(t, 0.3, 0.3, o, 'highpass', 3000, 3000); },
    win(t, o) { [523, 659, 784, 1046].forEach((f, i) => osc('triangle', f, f, t + i * 0.1, 0.4, 0.25, o)); },
  };

  // background music removed: the game plays sound effects only
  A.music = () => {};
})(globalThis.BR = globalThis.BR || {});


