// ---------- extras.js ----------
// ===== extras: daily challenge + training lessons =====
(function (BR) {
  // ---------- daily challenge ----------
  BR.DAILY_REWARD = 120;
  const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  BR.todayStr = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  BR.dailyFor = (date) => {
    const h = hash('bolts-daily-' + date);
    const arenas = BR.ARENAS.filter((a) => a.id !== 'press');
    const mods = BR.CHAOS_MODS.filter((m) => m.id !== 'slowmo');
    return { date, arena: arenas[h % arenas.length].id, mod: mods[(h >>> 8) % mods.length].id };
  };
  BR.claimDaily = (save, date) => {
    if (save.dailyDone === date) return false;
    save.dailyDone = date;
    save.coins += BR.DAILY_REWARD;
    return true;
  };

  BR.Modes = BR.Modes || {};
  BR.Modes.daily = class {
    constructor(m) {
      this.m = m;
      this.d = (m.cfg && m.cfg.daily) || BR.dailyFor(BR.todayStr());
      this.arenaPool = [BR.ARENA_BY_ID[this.d.arena]];
      this.mod = BR.CHAOS_MODS.find((x) => x.id === this.d.mod);
    }
    setupRound(world) {
      world.chaos = { mods: [this.mod], minigame: null };
      this.mod.apply(world);
      this.m.emit('ruleCard', { title: this.mod.name, desc: this.mod.desc, minigame: false, icons: [this.mod.icon] });
      this.m.timer = 3.4;
    }
    step(dt, world) { if (this.mod.update) this.mod.update(dt, world); }
  };

  // ---------- training lessons ----------
  const P = () => BR.P;
  BR.LESSONS = [
    { id: 'move', title: 'Move', hint: 'Walk left or right', start: (r) => ({ x: r.center().x }), check: (r, w, s) => Math.abs(r.center().x - s.x) >= 250 },
    { id: 'jump', title: 'Jump', hint: 'Jump into the air', start: () => ({}), check: (r) => !r.grounded && P().vel(r.pts[2]).y < -300 },
    { id: 'double', title: 'Double jump', hint: 'Jump again while in the air', start: () => ({}), check: (r) => !r.grounded && r.airJumps === 0 && P().vel(r.pts[2]).y < -200 },
    { id: 'wall', title: 'Wall jump', hint: 'Slide down a tall wall while holding toward it, then jump', start: () => ({}), check: (r) => r.flipT > 0 },
    { id: 'climb', title: 'Climb a ledge', hint: 'Jump at the tall block, grab its edge and keep pushing toward it', start: () => ({}), check: (r) => (r.climbCd || 0) > 0 },
    { id: 'pickup', title: 'Grab a weapon', hint: 'Walk into the crate', start: () => ({}), check: (r) => !!r.weapon, setup: 'crate' },
    { id: 'shoot', title: 'Shoot', hint: 'Aim at the target robot and fire', start: (r, w) => ({ hp: w.dummy ? w.dummy.hp : 0 }), check: (r, w, s) => !!w.dummy && w.dummy.hp < s.hp, setup: 'dummy' },
    { id: 'block', title: 'Block', hint: 'Block a bullet at the right moment (perfect blocks reflect it)', start: (r, w) => ({ t: w.time }), check: (r, w, s) => (r.lastBlockOk || -1) > s.t, setup: 'shooter' },
    { id: 'shove', title: 'Shove', hint: 'Get close to the target and shove it', start: (r, w) => ({ t: w.time }), check: (r, w, s) => !!w.dummy && (w.dummy.lastShovedT || -1) > s.t, setup: 'dummy' },
    { id: 'throw', title: 'Throw', hint: 'Throw your weapon at the target (heavy guns hit harder)', start: () => ({}), check: (r, w) => w.projectiles.some((p) => p.type === 'thrown' && p.owner === r), setup: 'dummy' },
  ];
  BR.TRAINING_REWARD = 50;
})(globalThis.BR = globalThis.BR || {});

// ===== training + draft helpers (pure, tested) =====
(function (BR) {
  // drop the crate on whichever side of the player has more room, inside the walls
  BR.trainingCrateX = (px) => {
    const lo = 140, hi = 1140;
    const right = hi - px, left = px - lo;
    const x = right >= left ? px + Math.min(220, Math.max(140, right * 0.6)) : px - Math.min(220, Math.max(140, left * 0.6));
    return Math.max(lo, Math.min(hi, x));
  };
  BR.lessonWantsWeapon = (l) => !!l && (l.setup === 'dummy' || l.setup === 'shooter');
  // rising edges of a gamepad for menus: left/right move, A (jump) picks
  BR.padEdges = (prev, pad) => {
    if (!pad) return { left: false, right: false, pick: false };
    const p = prev || {};
    return { left: !!pad.left && !p.left, right: !!pad.right && !p.right, pick: !!pad.up && !p.up };
  };
})(globalThis.BR = globalThis.BR || {});


