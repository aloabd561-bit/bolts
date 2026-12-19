
// ---------- core.js ----------
// ===== core: namespace, math, save =====
(function (BR) {
  // Address of the game server (accounts, cloud saves, public rooms), the code is in server/. null = no server.
  // It only answers the sites listed in ALLOWED_ORIGINS (server/wrangler.jsonc), so other copies play without it.
  const SERVER = 'https://bolts-server.aloabd561.workers.dev';
  BR.SERVER = typeof location !== 'undefined' && /(^|\.)(github\.io|netlify\.app)$/i.test(location.hostname || '') ? SERVER : null;
  BR.W = 1280;
  BR.H = 720;
  BR.COLORS = { bg: '#0b0f1a', cyan: '#22e5ff', amber: '#ff8a1f', gold: '#f5c542', danger: '#ff3b5c', violet: '#a46bff', lime: '#7dff5a' };
  BR.TEAM_COLORS = ['#22e5ff', '#ff8a1f', '#7dff5a', '#ff4fd8'];

  BR.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  BR.lerp = (a, b, t) => a + (b - a) * t;
  BR.rand = (a, b) => a + Math.random() * (b - a);
  BR.randi = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
  BR.pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  BR.shuffle = (arr, rng = Math.random) => {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  };
  BR.angleLerp = (a, b, t) => {
    let d = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    return a + d * t;
  };
  BR.easeOutBack = (t) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
  BR.easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

  BR.fmt = BR.fmt || ((n) => String(n));

  // ---------- save ----------
  const KEY = 'baraghi.save.v1';
  BR.defaultSettings = () => ({
    master: 0.8, music: 0.55, sfx: 0.9,
    quality: 'high', shake: 1, slowmo: true, showFps: false,
    botDiff: 'med', binds: null, lang: 'en', colorblind: false,
    hudSize: 1, nick: '', nick2: '', friendCode: '', friends: [], presence: false, cloudKey: '',
  });
  BR.defaultLoadout = (p) => ({
    head: null, body: null, paint: 'paint_steel',
    eye: p === 1 ? 'eye_amber' : 'eye_cyan', trail: null, dance: 'dance_wave',
  });
  BR.defaultSave = () => ({
    coins: 150,
    owned: ['paint_steel', 'eye_cyan', 'eye_amber', 'dance_wave'],
    equipped: [BR.defaultLoadout(0), BR.defaultLoadout(1)],
    stats: { roundWins: 0, kills: 0, parries: 0, shoves: 0, triples: 0, chaosRounds: 0, bosses: 0, matches: 0, weaponsUsed: [] },
    ach: [],
    best: { survival: 0 },
    dailyDone: '', trained: false,
    settings: BR.defaultSettings(),
  });

  function merge(def, src) {
    if (src === null || typeof src !== 'object' || Array.isArray(def)) return src === undefined ? def : (Array.isArray(def) && !Array.isArray(src) ? def : src);
    const out = {};
    for (const k of Object.keys(def)) {
      const dv = def[k], sv = src[k];
      if (sv === undefined) out[k] = dv;
      else if (dv && typeof dv === 'object' && !Array.isArray(dv)) out[k] = merge(dv, sv);
      else if (Array.isArray(dv)) out[k] = Array.isArray(sv) ? sv : dv;
      else out[k] = typeof sv === typeof dv || dv === null ? sv : dv;
    }
    // keep progress the defaults don't list (level, xp, weekly, stars, per-weapon kills…)
    for (const k of Object.keys(src)) if (!(k in def) && k !== '__proto__' && k !== 'constructor' && k !== 'prototype') out[k] = src[k];
    return out;
  }

  function defaultStorage() {
    try { return globalThis.localStorage || null; } catch (e) { return null; }
  }
  BR.loadSave = (storage) => {
    const st = storage === undefined ? defaultStorage() : storage;
    try {
      if (!st) return BR.defaultSave();
      const raw = st.getItem(KEY);
      if (!raw) return BR.defaultSave();
      const data = JSON.parse(raw);
      if (!data || typeof data !== 'object') return BR.defaultSave();
      const s = merge(BR.defaultSave(), data);
      if (!Array.isArray(s.equipped) || s.equipped.length !== 2) s.equipped = [BR.defaultLoadout(0), BR.defaultLoadout(1)];
      const okB = (b) => b && typeof b === 'object' && ['p1', 'p2'].every((p) => b[p] && typeof b[p] === 'object' && ['left', 'right', 'up', 'down', 'fire', 'block', 'shove', 'throw'].every((k) => typeof b[p][k] === 'string'));
      if (!okB(s.settings.binds)) s.settings.binds = null;
      s.equipped = s.equipped.map((l, i) => merge(BR.defaultLoadout(i), l || {}));
      return s;
    } catch (e) {
      return BR.defaultSave();
    }
  };
  BR.writeSave = (save, storage) => {
    const st = storage === undefined ? defaultStorage() : storage;
    try {
      if (!st) return false;
      st.setItem(KEY, JSON.stringify(save));
      return true;
    } catch (e) {
      return false;
    }
  };
})(globalThis.BR = globalThis.BR || {});


