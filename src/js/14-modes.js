// ---------- modes.js ----------
// ===== modes: match flow (classic), chaos rules & minigames, survival waves =====
(function (BR) {
  const BOT_NAMES = ['Echo', 'Spring', 'Cog', 'Volt', 'Cable', 'Radar', 'Pulse', 'Piston', 'Valve', 'Axle', 'Sparky', 'Dynamo'];
  const SLOT_NAMES = ['Player 1', 'Player 2', 'Player 3', 'Player 4'];
  BR.Modes = BR.Modes || {};

  class Match {
    constructor(cfg) {
      this.cfg = cfg;
      this.mode = cfg.mode || 'classic';
      this.teams = !!cfg.teams;
      this.winsTarget = cfg.winsTarget || 5;
      this.slots = cfg.slots;
      this.state = 'idle';
      this.round = 0;
      this.scores = {};
      this.earned = 0;
      this.kills = {};
      this.lastArena = null;
      this.timer = 0;
      this.champion = undefined;
      this.events = [];
      this.parts = [];
      const save = BR.save || BR.defaultSave();
      const names = BR.shuffle(BOT_NAMES.slice());
      const online = !!(BR.Net && BR.Net.connected);
      const ownName = (k) => { const v = k === 'p1' && (!online || BR.Net.role === 'host') ? save.settings.nick : k === 'p2' && !online ? save.settings.nick2 : ''; return typeof v === 'string' ? v.replace(/[<>]/g, '').trim().slice(0, 16) : ''; };
      this.slots.forEach((s, i) => {
        if (!s || s.kind === 'empty') return;
        const team = this.teams ? (i < 2 ? 0 : 1) : i;
        const LO = (this.cfg && this.cfg.loadouts) || {};
        const loadout = s.kind === 'p1' ? LO.p1 || save.equipped[0] : s.kind === 'p2' ? LO.p2 || save.equipped[1] : LO[s.kind] ? LO[s.kind] : (BR.randomLoadout ? BR.randomLoadout() : BR.defaultLoadout(i % 2));
        this.parts.push({ slot: i, kind: s.kind, diff: s.diff || save.settings.botDiff || 'med', team, loadout, name: s.kind === 'bot' ? names[i] : ownName(s.kind) || SLOT_NAMES[(+String(s.kind).slice(1) || 2) - 1] || 'Player', custom: s.kind !== 'bot' && !!ownName(s.kind), human: s.kind !== 'bot' });
        const key = this.teams ? team : i;
        this.scores[key] = 0;
      });
      this.humans = this.parts.filter((p) => p.human).length;
      this.impl = BR.Modes[this.mode] ? new BR.Modes[this.mode](this) : null;
    }

    scoreKey(r) { return this.teams ? r.team : r.slot; }
    keyName(k) {
      if (k === null || k === undefined) return 'Draw';
      if (this.teams) return k === 0 ? 'Blue Team' : 'Orange Team';
      const p = this.parts.find((q) => q.slot === k);
      return p ? p.name : '';
    }
    keyColor(k) {
      if (this.teams) return k === 0 ? '#22e5ff' : '#ff8a1f';
      return BR.TEAM_COLORS[k % 4];
    }

    pickArena() {
      const chosen = this.cfg && this.cfg.arenas && this.cfg.arenas.map((id) => BR.ARENA_BY_ID[id]).filter(Boolean);
      const pool = (this.impl && this.impl.arenaPool) || (chosen && chosen.length ? chosen : BR.ARENAS);
      let opts = pool.filter((a) => a.id !== this.lastArena);
      if (!opts.length) opts = pool;
      const a = BR.pick(opts);
      this.lastArena = a.id;
      return a;
    }

    makeRobot(p, x, y, world) {
      const r = new BR.Robot({ id: world.nextId++, slot: p.slot, team: p.team, color: this.teams ? (p.team === 0 ? '#22e5ff' : '#ff8a1f') : BR.TEAM_COLORS[p.slot % 4], loadout: p.loadout, x, y, isBot: !p.human, name: p.name, hp: this.mode === 'cards' || this.mode === 'survival' ? 100 : 130 });
      r.part = p;
      if (!p.human) r.brain = new BR.Bot(r, p.diff);
      r.onDeath = (rb, killer) => this.onDeath(rb, killer);
      return r;
    }

    startRound() {
      this.round++;
      this.recorder = null; this.replay = null; this.killT = undefined; this.killVictim = null; this.duelSaid = false; // fresh recording each round
      const world = BR.makeWorld([]);
      world.teams = this.teams;
      world.stats = { parries: 0, shoves: 0, weaponsUsed: [] };
      world.match = this;
      this.world = world;
      BR.assist = Math.max(0, Math.min(1, ((this.loseStreak || 0) - 1) / 3));
      const rule = this.impl && this.impl.beforeRound ? this.impl.beforeRound(world) : null;
      const arena = (rule && rule.arena) || this.pickArena();
      BR.Arena.load(arena, world);
      if (BR.Fx) { BR.Fx.world = world; BR.Fx.clear(); }
      BR.Crates.reset(world);
      const spawns = BR.shuffle(world.spawns.slice());
      if (!(this.impl && this.impl.spawnAll === false)) {
        this.parts.forEach((p, i) => { const s = spawns[i % spawns.length]; world.robots.push(this.makeRobot(p, s.x, s.y, world)); });
      }
      this.state = 'countdown';
      this.timer = 2.6;
      this.roundTime = 0;
      this.suddenDeath = false;
      this.pendingWinner = undefined;
      if (this.impl && this.impl.setupRound) this.impl.setupRound(world);
      this.emit('roundStart', { round: this.round, arena: arena.name, rule });
      return world;
    }

    emit(type, data) { this.events.push({ type, data }); if (this.onEvent) this.onEvent(type, data); }

    roundWinner() {
      if (this.impl && this.impl.roundWinner) { const w = this.impl.roundWinner(this.world); if (w !== 'default') return w; }
      const alive = this.world.robots.filter((r) => r.alive && r.team !== 'enemy');
      if (alive.length === 0) return null;
      if (this.teams) {
        const ts = new Set(alive.map((r) => r.team));
        return ts.size === 1 ? alive[0].team : undefined;
      }
      return alive.length === 1 ? alive[0].slot : undefined;
    }

    onDeath(rb, killer) {
      if (this.state !== 'fight' && this.state !== 'countdown') return;
      if (killer && killer !== rb && killer.part && killer.part.human && !(this.teams && killer.team === rb.team)) {
        this.earned += 5;
        killer.kills++;
        const st = BR.save && BR.save.stats; if (st) st.kills++;
      }
      if (this.impl && this.impl.onDeath) this.impl.onDeath(rb, killer);
      {
        const world = this.world, c = rb.center(), A = world.view || { x: 0, y: 0, w: 1280, h: 720 };
        let by = killer && killer !== rb ? killer : null;
        if (!by && rb.lastHitBy && rb.lastHitBy !== rb && world.time - rb.lastHitT < 6) by = rb.lastHitBy;
        const out = c.y > A.y + A.h + 20 || c.x < A.x - 60 || c.x > A.x + A.w + 60 || c.y < A.y - 400;
        const cause = rb.burnt || (world.mods.lavaY && c.y > world.mods.lavaY - 30) ? 'lava' : out ? 'fell' : killer === rb ? 'self' : by ? 'hit' : 'fell';
        let wpn = by && by.weapon && by.weapon.def ? by.weapon.def.name : null;
        this.lastCause = cause === 'hit' && rb.lastHitPart === BR.PART.HEAD ? 'head' : cause;
        if (wpn && by.weapon.def.id === 'core' && by.part && by.part.cards && by.part.cards.length) { const c = BR.CARD_BY_ID[by.part.cards[by.part.cards.length - 1]]; if (c) wpn = c.icon + ' ' + c.name; }
        // stats and the funny moments of the match
        if (rb.part) { const s = BR.pstat(rb.part); s.deaths++; if (!by || cause === 'self') s.selfs++; if ((world.fightT || 0) < 4 && !world.robots.some((o) => o !== rb && !o.alive && o.part)) s.firstOut++; }
        if (by && by.part && by.part.human && cause !== 'self' && by.weapon && by.weapon.def && BR.save && BR.save.stats) { const wk = BR.save.stats.wKills || (BR.save.stats.wKills = {}); wk[by.weapon.def.id] = (wk[by.weapon.def.id] || 0) + 1; }
        if (by && by.part && cause !== 'self') { const s = BR.pstat(by.part); s.kills++; if (cause === 'fell' || cause === 'lava') s.ringouts++; }
        this.moments = this.moments || [];
        const say = (k, n) => { if (this.moments.length < 12) this.moments.push({ k, n }); };
        if (rb.brain && rb.brain.party && rb.brain.party.kind === 'teabag') say('{n} got knocked out mid-teabag', rb.name);
        else if (cause === 'self') say('{n} blew themselves up', rb.name);
        else if (by && rb.weapon && rb.weapon.reloadT > 0 && cause === 'hit') say('{n} died reloading', rb.name);
        else if ((world.fightT || 0) < 2.5 && cause !== 'hit') say('{n} fell off in the first seconds', rb.name);
        else if (by && cause === 'fell' && by.lastShovedT !== undefined && Math.abs((rb.lastShovedT || -9) - world.time) < 1.2) say('{n} got shoved into the void', rb.name);
        if (by && cause !== 'self') { if (world.time - (by.lastKillT || -9) < 2) say('{n} got a double kill', by.name); by.lastKillT = world.time; }
        this.emit('kill', { victim: rb.name, vslot: rb.slot, vcol: rb.color, vhuman: !!(rb.part && rb.part.human), vkind: rb.part && rb.part.kind, killer: by ? by.name : null, kslot: by ? by.slot : null, kcol: by ? by.color : null, khuman: !!(by && by.part && by.part.human), weapon: wpn, cause });
      }
      // final kill cinematic
      const w = this.roundWinner();
      if (w !== undefined && this.state === 'fight') { this.killT = this.world.time; this.killVictim = rb; this.killBy = killer; }
      if (w !== undefined && this.state === 'fight' && BR.Fx && BR.Camera) {
        // the finishing blow's camera depends on how it happened
        const SM = { lava: [0.35, 1.0, 1.25], fell: [0.3, 1.5, 1.15], self: [0.2, 1.6, 1.5], head: [0.15, 1.7, 1.65], hit: [0.25, 1.3, 1.45] }[this.lastCause] || [0.25, 1.3, 1.45];
        BR.Fx.slowmo(SM[0], SM[1]);
        const c = rb.center();
        BR.Camera.focus = { x: c.x, y: c.y - 30, z: SM[2] };
        this.focusT = 1.1;
      }
    }

    mergeStats() {
      const save = BR.save, st = this.world && this.world.stats;
      if (!save || !st) return;
      save.stats.parries += st.parries || 0; save.stats.shoves += st.shoves || 0;
      for (const id of st.weaponsUsed || []) if (!save.stats.weaponsUsed.includes(id)) save.stats.weaponsUsed.push(id);
      st.parries = 0; st.shoves = 0; st.weaponsUsed = [];
    }
    awardRound(winner) {
      if (this.state === 'matchEnd') return;
      this.mergeStats();
      if (winner !== null && winner !== undefined) {
        this.scores[winner] = (this.scores[winner] || 0) + (this.impl && this.impl.winPoints || 1);
        const humanWon = this.parts.some((p) => p.human && (this.teams ? p.team === winner : p.slot === winner));
        if (humanWon) { this.earned += 10; this.hRounds = (this.hRounds || 0) + 1; if (BR.save) BR.save.stats.roundWins++; }
        if (this.parts.filter((p) => p.human).length === 1 && !this.cfg.daily && this.mode !== 'survival') this.loseStreak = humanWon ? 0 : (this.loseStreak || 0) + 1;
      }
      this.lastWinner = winner;
      // the winners celebrate: confetti, a hop and a cool-face emote
      if (winner !== null && winner !== undefined && this.world && BR.Fx) for (const r of this.world.robots) if (r.alive && r.part && (this.teams ? r.team === winner : r.slot === winner)) { const c = r.center(); BR.Fx.emit('confetti', c.x, c.y - 40, { n: 40 }); r.emoteI = 2; r.emoteT = 2.2; if (r.anim) { r.anim.sq = -0.22; r.anim.sqv = 0; } }
      if (winner !== null && winner !== undefined && this.world) { const w = this.world.robots.find((r) => r.alive && r.part && (this.teams ? r.team === winner : r.slot === winner)); if (w && w.hp < 20) { this.moments = this.moments || []; if (this.moments.length < 12) this.moments.push({ k: '{n} won a round on a sliver of health', n: w.name }); } }
      if (this.impl && this.impl.onRoundEnd) this.impl.onRoundEnd(winner);
      const champ = Object.keys(this.scores).find((k) => this.scores[k] >= this.winsTarget);
      if (champ !== undefined) {
        this.champion = +champ;
        this.state = 'matchEnd';
        const humanWon = this.parts.some((p) => p.human && (this.teams ? p.team === this.champion : p.slot === this.champion));
        if (humanWon) this.earned += 40;
        if (this.parts.some((p) => p.human)) this.earned = Math.max(this.earned, 8);
        this.finish();
        this.emit('matchEnd', { champion: this.champion, name: this.keyName(this.champion), earned: this.earned });
      } else {
        this.state = 'roundEnd';
        this.timer = 3;
        this.emit('roundEnd', { winner, name: this.keyName(winner) });
      }
    }

    finish() {
      if (this.finished) return;
      this.finished = true;
      const save = BR.save;
      if (!save) return;
      save.coins += this.earned;
      save.stats.matches++;
      // XP from what the local player actually did
      const me = this.parts.filter((p) => p.human && (!BR.Net || !BR.Net.isLocalPart || !BR.Net.lockActive || !BR.Net.lockActive() || BR.Net.isLocalPart(p)));
      let xp = 40; for (const p of me) { const s = p.st || {}; xp += (s.kills || 0) * 15 + (s.ringouts || 0) * 5 + (s.dmg || 0) / 10; }
      if (this.champion !== undefined && me.some((p) => (this.teams ? p.team : p.slot) === this.champion)) xp += 60;
      if (this.mode === 'survival' && this.impl) xp += (this.impl.wave || 0) * 12;
      this.xpBefore = { level: save.level || 1, xp: save.xp || 0 }; this.xpGain = Math.round(xp); this.levelUps = BR.addXp(save, xp);
      if (this.world && this.world.stats) {
        this.mergeStats();
      }
      if (BR.weekly) {
        const wq = BR.weekly(save), W = BR.WEEKLY[wq.i];
        if (!wq.done) {
          let add = 0;
          for (const p of me) { const s = p.st || {}; if (W.id === 'kills') add += s.kills || 0; if (W.id === 'ringouts') add += s.ringouts || 0; }
          if (W.id === 'wins') add += this.hRounds || 0;
          if (W.id === 'matches' && me.length) add += 1;
          wq.prog = Math.min(W.n, wq.prog + add);
          if (wq.prog >= W.n) { wq.done = true; save.coins += BR.WEEKLY_REWARD; this.weeklyDone = true; }
        }
      }
      if (BR.checkAchievements) this.newAch = BR.checkAchievements(save, save.stats);
      BR.writeSave(save);
    }

    // ---------- final-kill replay: record the last seconds, play them back in slow motion ----------
    // ring buffer: one Float32Array, no per-frame allocation (review2#7)
    record() {
      if (this.mode === 'survival') return;
      const rs = this.world.robots;
      let R = this.recorder;
      const rects = this.world.rects;
      if (!R || rs.length !== R.robots.length || rs.some((r, i) => r !== R.robots[i]) || R.rects !== rects || R.nr !== rects.length) {
        const np = rs.reduce((n, r) => Math.max(n, r.pts.length), 0), stride = np * 2 + 6, cap = 160;
        // platforms are recorded too (x, y, off, angle), so the replay never shows robots passing through them
        R = this.recorder = { robots: rs.slice(), np, stride, cap, buf: new Float32Array(cap * Math.max(1, rs.length) * stride), t: new Float64Array(cap), head: 0, count: 0, tick: R ? R.tick : 0,
          rects, nr: rects.length, rbuf: new Float32Array(cap * Math.max(1, rects.length) * 4) };
      }
      if (R.tick++ & 1) return; // 60 Hz is plenty
      const base = R.head * R.robots.length * R.stride, b = R.buf;
      R.robots.forEach((r, i) => {
        let o = base + i * R.stride;
        for (let k = 0; k < R.np; k++) { const p = r.pts[k] || r.pts[0]; b[o++] = p.x; b[o++] = p.y; }
        b[o++] = r.alive ? 1 : 0; b[o++] = r.aimVis; b[o++] = r.facing; b[o++] = r.look || 0; b[o++] = r.deathT || 0; b[o++] = r.headOff ? 1 : 0;
      });
      let ro = R.head * R.nr * 4;
      for (const q of R.rects) { R.rbuf[ro++] = q.x; R.rbuf[ro++] = q.y; R.rbuf[ro++] = q.off ? 1 : 0; R.rbuf[ro++] = q.ang || 0; }
      R.t[R.head] = this.world.time;
      R.head = (R.head + 1) % R.cap; R.count = Math.min(R.cap, R.count + 1);
    }
    startReplay(winner) {
      const R = this.recorder;
      if (!R || !R.count || (this.cfg && this.cfg.noReplay) || this.mode === 'survival' || (BR.save && BR.save.settings.replay === false) || this.killT === undefined) return false;
      const V = this.killVictim, hum = (r) => !!(r && r.part && r.part.human);
      if (!(hum(V) || hum(this.killBy) || (V && hum(V.lastHitBy)))) return false;
      // window: 0.9s before the final kill to 0.35s after it (slots in time order)
      const slots = [];
      const final = winner !== null && winner !== undefined && (this.scores[winner] || 0) + (this.impl && this.impl.winPoints || 1) >= this.winsTarget;
      const pre = final ? 1.9 : 0.9; // the match winner gets the long cut
      for (let k = 0; k < R.count; k++) { const s = (R.head - R.count + k + R.cap) % R.cap; const t = R.t[s]; if (t >= this.killT - pre && t <= this.killT + 0.35) slots.push(s); }
      if (slots.length < 10) return false;
      const span = R.t[slots[slots.length - 1]] - R.t[slots[0]];
      if (!(span > 0.2)) return false;
      // remember the live state so robots go back to it afterwards (review2#6)
      const live = R.robots.map((r) => ({ r, pts: r.pts.map((p) => [p.x, p.y, p.px, p.py, p.ox, p.oy]), alive: r.alive, aim: r.aim, aimVis: r.aimVis, facing: r.facing, look: r.look, deathT: r.deathT, headOff: r.headOff }));
      const liveRects = R.rects.map((q) => [q.x, q.y, q.off, q.ang, q.dx, q.dy]);
      this.replay = { slots, t: 0, dur: span / 0.45, winner, victim: this.killVictim, live, liveRects };
      this.state = 'replay';
      this.emit('replay', {});
      return true;
    }
    stepReplay(dt) {
      const P = this.replay, R = this.recorder, b = R.buf;
      P.t += dt;
      const k = Math.min(1, P.t / P.dur), idx = Math.min(P.slots.length - 1, Math.floor(k * (P.slots.length - 1)));
      const base = P.slots[idx] * R.robots.length * R.stride;
      R.robots.forEach((r, i) => {
        let o = base + i * R.stride;
        for (let j = 0; j < r.pts.length && j < R.np; j++) { const p = r.pts[j]; const x = b[o + j * 2], y = b[o + j * 2 + 1]; p.ox = p.x = x; p.oy = p.y = y; p.px = x; p.py = y; }
        o += R.np * 2;
        r.alive = b[o] > 0.5; r.aimVis = r.aim = b[o + 1]; r.facing = b[o + 2]; r.look = b[o + 3]; r.deathT = b[o + 4]; r.headOff = b[o + 5] > 0.5;
        if (BR.Camera && r === P.victim) { const c = r.pts[2]; BR.Camera.focus = { x: c.x, y: c.y - 30, z: 1.6 }; }
      });
      if (R.rects === this.world.rects && R.rbuf) {
        let ro = P.slots[idx] * R.nr * 4;
        for (const q of R.rects) { q.x = R.rbuf[ro++]; q.y = R.rbuf[ro++]; q.off = R.rbuf[ro++] > 0.5; const a = R.rbuf[ro++]; if (q.ang !== undefined || a) q.ang = a; q.dx = 0; q.dy = 0; }
      }
      if (P.t >= P.dur) {
        for (const s of P.live) {
          const r = s.r;
          s.pts.forEach(([x, y, px, py, ox, oy], j) => { const p = r.pts[j]; p.x = x; p.y = y; p.px = px; p.py = py; p.ox = ox; p.oy = oy; });
          r.alive = s.alive; r.aim = s.aim; r.aimVis = s.aimVis; r.facing = s.facing; r.look = s.look; r.deathT = s.deathT; r.headOff = s.headOff;
        }
        if (P.liveRects) R.rects.forEach((q, j) => { const v = P.liveRects[j]; q.x = v[0]; q.y = v[1]; q.off = v[2]; if (v[3] !== undefined) q.ang = v[3]; q.dx = v[4]; q.dy = v[5]; });
        this.replay = null; if (BR.Camera) BR.Camera.focus = null; this.state = 'fight'; this.awardRound(P.winner);
      }
    }
    skipReplay() { if (this.replay) this.replay.t = this.replay.dur; }

    // one fixed step of simulation
    step(dt) {
      const world = this.world;
      if (this.state === 'replay') { this.stepReplay(dt); world.time += dt; return; }
      const fighting = this.state === 'fight' || this.state === 'roundEnd' || this.state === 'matchEnd';
      BR.Arena.update(dt, world);
      if (this.impl && this.impl.preStep) this.impl.preStep(dt, world);
      for (const r of world.robots) {
        let it;
        if (!fighting || !r.alive) it = BR.emptyIntent();
        else if (r.brain) it = r.brain.think(dt, world);
        else it = BR.Game.playerIntent(r.player || { scheme: 'solo', robot: r });
        r.update(dt, it, world);
        BR.sanitizePoints(r);
      }
      BR.Combat.step(dt, world);
      if (world.stats && BR.save) { /* stats merged at finish */ }
      if (this.impl && this.impl.step) this.impl.step(dt, world);
      world.time += dt;
      this.record();
      this.update(dt);
    }

    update(dt) {
      if (this.focusT > 0) { this.focusT -= dt; if (this.focusT <= 0 && BR.Camera) BR.Camera.focus = null; }
      if (this.state === 'countdown') {
        const before = Math.ceil(this.timer);
        this.timer -= dt;
        const after = Math.ceil(this.timer);
        if (after !== before && after >= 1 && after <= 3) this.emit('count', after);
        if (this.timer <= 0) { this.state = 'fight'; if (this.mode !== 'survival') for (const r of this.world.robots) r.invuln = Math.max(r.invuln || 0, 1.2); this.emit('go'); }
      } else if (this.state === 'fight') {
        this.roundTime += dt;
        this.world.fightT = (this.world.fightT || 0) + dt;
        if (!this.suddenDeath && this.roundTime > (this.impl && this.impl.suddenAt || 55) && this.mode !== 'survival') {
          this.suddenDeath = true;
          this.world.mods.lavaY = 900;
          this.emit('sudden');
        }
        if (this.suddenDeath && this.world.mods.lavaY > -400) this.world.mods.lavaY -= dt * (this.roundTime > 110 ? 60 : 22);
        if (this.roundTime > 150 && this.mode !== 'survival') { this.awardRound(null); return; }
        if (!this.duelSaid && !this.teams && this.mode !== 'survival' && this.world.robots.length > 2 && this.world.robots.filter((r) => r.alive && r.team !== 'enemy').length === 2) { this.duelSaid = true; this.emit('duel', {}); }
        const w = this.roundWinner();
        if (w !== undefined) {
          if (this.pendingWinner === undefined) { this.pendingWinner = w; this.endDelay = 1.1; }
          this.endDelay -= dt;
          if (this.endDelay <= 0) { const fw = this.roundWinner(); const win = fw === undefined ? this.pendingWinner : fw; if (!this.startReplay(win)) this.awardRound(win); }
        }
      } else if (this.state === 'roundEnd') {
        this.timer -= dt;
        if (this.timer <= 0) this.startRound();
      }
    }
  }
  function setTimeoutSafe(fn, ms) { if (typeof setTimeout !== 'undefined') setTimeout(fn, ms); }

  // per-player match stats (kills, knock-offs, damage...) for the results screen
  // XP: level n -> n+1 needs 100 + 60*(n-1). Each level up pays 40 + 10*level bolts.
  BR.xpNeed = (lv) => 100 + 60 * (lv - 1);
  BR.LEVEL_REWARDS = { 3: 'head_antennas', 5: 'body_scarf', 7: 'head_propeller', 10: 'body_pauldrons', 13: 'head_smile', 16: 'body_vest', 20: 'head_dish', 25: 'body_cape', 30: 'body_jetpack' };
  BR.addXp = (save, xp) => {
    save.level = save.level || 1; save.xp = (save.xp || 0) + Math.max(0, Math.round(xp));
    const ups = []; while (save.xp >= BR.xpNeed(save.level)) { save.xp -= BR.xpNeed(save.level); save.level++; const star = save.level > 30 && save.level % 5 === 0, pay = 40 + 10 * save.level + (star ? 250 : 0); save.coins += pay; if (star) save.stars = (save.stars || 0) + 1; const item = BR.LEVEL_REWARDS[save.level]; let got = null; if (item && save.owned && !save.owned.includes(item)) { save.owned.push(item); got = item; } else if (item) save.coins += 60; ups.push({ level: save.level, pay, item: got }); }
    return ups;
  };
  BR.pstat = (p) => p.st || (p.st = { kills: 0, ringouts: 0, deaths: 0, selfs: 0, dmg: 0, shoves: 0, firstOut: 0 });
  BR.Match = { create: (cfg) => new Match(cfg), Class: Match };

  // =====================================================================
  // CHAOS: 20 modifiers + 6 minigames, shuffled deck, rule cards
  // =====================================================================
  const forRobots = (world, fn) => { for (const r of world.robots) fn(r); };
  const M = (o) => o;
  BR.CHAOS_MODS = [
    M({ id: 'lowgrav', name: 'Moon Gravity', desc: 'Huge jumps… and very slow falls', icon: '🌙', apply(w) { w.mods.gravScale = 0.4; } }),
    M({ id: 'bouncy', name: 'Everything Bounces', desc: 'The floor is a trampoline now', icon: '🏀', apply(w) { for (const r of w.rects) r.bounce = 0.85; w.mods.bounceBullets = true; } }),
    M({ id: 'ice', name: 'Ice Floor', desc: 'Careful not to slide out of the arena', icon: '🧊', apply(w) { for (const r of w.rects) { r.friction = 0.004; r.icy = true; } } }),
    M({ id: 'bighead', name: 'Giant Heads', desc: 'Heads are easy targets… and hilarious', icon: '🤖', apply(w) { forRobots(w, (r) => (r.headScale = 2.1)); w.mods.headScale = 2.1; } }),
    M({ id: 'tiny', name: 'Tiny Robots', desc: 'Small, light, and you fly further', icon: '🔩', apply(w) { w.mods.robotScale = 0.62; } }),
    M({ id: 'oneweapon', name: 'One Weapon For All', desc: 'Everyone carries the same gun', icon: '🔫', apply(w) { const id = BR.pick(BR.WEAPONS).id; w.mods.oneWeapon = id; this.desc = 'Everyone gets: ' + BR.WEAPON_BY_ID[id].name; forRobots(w, (r) => BR.giveWeapon(r, id)); } }),
    M({ id: 'rocketrain', name: 'Rocket Rain', desc: "Don't stand still", icon: '🚀', apply(w) { w.mods.rainT = 1.5; }, update(dt, w) { w.mods.rainT -= dt; if (w.mods.rainT <= 0) { w.mods.rainT = BR.rand(0.35, 0.7); const x = BR.rand(80, 1200); const p = BR.spawnProj(w, 'rocket', x, -80, BR.rand(-60, 60), 500, { owner: null, dmg: 40, radius: 80 }); p.acc = 600; } } }),
    M({ id: 'dark', name: 'Pitch Black', desc: 'You only see eyes and gunfire', icon: '🌑', apply(w) { w.mods.dark = true; } }),
    M({ id: 'slowmo', name: 'Slow Motion', desc: 'Everything is cinematic', icon: '🎬', apply(w) { w.timeScale = 0.55; } }),
    M({ id: 'fast', name: 'Double Speed', desc: 'Running with no brakes', icon: '⚡', apply(w) { w.mods.speedMul = 1.9; } }),
    M({ id: 'ricochet', name: 'Ricochet', desc: 'Walls send every bullet back', icon: '🎱', apply(w) { w.mods.bounceBullets = true; } }),
    M({ id: 'lavarise', name: 'Rising Lava', desc: 'Climb… fast', icon: '🌋', apply(w) { w.mods.lavaY = 820; w.mods.lavaRise = 20; }, update(dt, w) { if (w.match && w.match.state === 'fight' && w.mods.lavaY > 200) w.mods.lavaY -= w.mods.lavaRise * dt; } }),
    M({ id: 'crumble', name: 'Crumbling Floor', desc: 'Platforms fall one by one', icon: '💥', apply(w) { w.mods.crumbleT = 3; w.modUpdateRects = crumbleUpdate; } }),
    M({ id: 'gusts', name: 'Shifting Winds', desc: 'The wind keeps changing direction', icon: '🌪️', apply(w) { w.mods.wind = 0; }, update(dt, w) { w.mods.wind = Math.sin(w.time * 0.55) * 1100; } }),
    M({ id: 'explosive', name: 'Explosive Rounds', desc: 'Even the pistol is a bomb now', icon: '💣', apply(w) { w.mods.explosiveBullets = true; } }),
    M({ id: 'oneshot', name: 'One Shot Kills', desc: 'Any hit = game over', icon: '☠️', apply(w) { w.mods.oneShot = true; } }),
    M({ id: 'infammo', name: 'Infinite Ammo', desc: 'Hold the trigger and forget', icon: '♾️', apply(w) { w.mods.infiniteAmmo = true; forRobots(w, (r) => BR.giveWeapon(r, BR.Crates.pickWeapon(w))); } }),
    M({ id: 'recoil', name: 'Recoil x4', desc: 'Every shot throws you backwards', icon: '🔄', apply(w) { w.mods.recoilMul = 4; } }),
    M({ id: 'nojump', name: 'No Jumping', desc: 'Legs disabled… mostly', icon: '🚫', apply(w) { w.mods.noJump = true; } }),
    M({ id: 'gravflip', name: 'Gravity Flip', desc: 'Every 5 seconds you all fly up', icon: '🙃', apply(w) { w.mods.flipT = 5; }, update(dt, w) {
      w.mods.flipT -= dt;
      if (w.mods.gravFlipAll) { if (w.mods.flipT <= 0) { w.mods.gravFlipAll = false; w.mods.gravScale = w.mods.gravBefore === undefined ? 1 : w.mods.gravBefore; w.mods.projGrav = 1; w.mods.flipT = 5; } }
      else if (w.mods.flipT <= 0) { w.mods.gravFlipAll = true; w.mods.gravBefore = w.mods.gravScale; w.mods.gravScale = 0.38 * (w.mods.gravScale || 1); w.mods.projGrav = -1; w.mods.flipT = 1.3; if (BR.Fx) { BR.Fx.flash('#7dff5a', 0.15); BR.Fx.shake(0.3); } if (BR.Audio) BR.Audio.sfx('flip', {}); }
    } }),
  ];
  // a held fire click at round end must not skip the replay at once (review2#8)
  BR.replaySkippable = (m) => !!(m && m.state === 'replay' && m.replay && m.replay.t >= 0.3);
  const INCOMPATIBLE = [['lowgrav', 'gravflip'], ['slowmo', 'fast'], ['oneshot', 'infammo'], ['oneweapon', 'infammo'], ['bouncy', 'ice'], ['tiny', 'bighead'], ['lavarise', 'crumble']];
  const compatible = (a, b) => a.id !== b.id && !INCOMPATIBLE.some(([x, y]) => (x === a.id && y === b.id) || (x === b.id && y === a.id));

  function crumbleUpdate(dt, w) {
    if (!w.match || w.match.state !== 'fight') return;
    w.mods.crumbleT -= dt;
    const solid = w.rects.filter((r) => !r.off && !r.falling && !r.crumbling && r.w > 50 && !r.crusher);
    if (w.mods.crumbleT <= 0 && solid.length > 2) {
      w.mods.crumbleT = BR.rand(2.2, 3.4);
      const r = BR.pick(solid);
      r.crumbling = 1.1; r.shakeT = 1.1;
    }
    for (const r of w.rects) {
      if (r.crumbling > 0) { r.crumbling -= dt; r.shakeT = Math.max(r.shakeT || 0, 0.05); if (r.crumbling <= 0) { r.falling = true; r.vy = 0; if (BR.Fx) BR.Fx.emit('bolt', r.x + r.w / 2, r.y, { n: 6 }); if (BR.Audio) BR.Audio.sfx('clank', { x: r.x }); } }
      else if (r.falling && !r.swing) { r.vy += 1400 * dt; const ny = r.y + r.vy * dt; r.dy = ny - r.y; r.y = ny; if (r.y > 1300) r.off = true; }
    }
  }

  // ----- minigames -----
  const noWeapons = (w) => { w.noCrates = true; forRobots(w, (r) => (r.weapon = null)); };
  BR.MINIGAMES = [
    {
      id: 'hotbomb', name: 'Hot Bomb', desc: 'Shove it onto someone before it blows!',
      setup(w) {
        noWeapons(w);
        const give = () => { const alive = w.robots.filter((r) => r.alive); if (alive.length < 2) return; const r = BR.pick(alive); w.mg.holder = r; w.mg.fuse = BR.rand(7, 10); };
        w.mg.give = give; give();
        forRobots(w, (r) => { r.onShoved = (victim, by) => { if (w.mg.holder === by) { w.mg.holder = victim; w.mg.passCd = 0.3; if (BR.Fx) BR.Fx.emit('text', victim.center().x, victim.center().y - 70, { text: 'CATCH!', color: '#ff3b5c' }); if (BR.Audio) BR.Audio.sfx('beep', {}); } }; });
      },
      update(dt, w) {
        if (!w.match || w.match.state !== 'fight') return;
        if (!w.mg.holder) { if (w.mg.regiveT > 0) { w.mg.regiveT -= dt; if (w.mg.regiveT <= 0) w.mg.give(); } return; }
        w.mg.fuse -= dt;
        const h = w.mg.holder;
        if (!h.alive) { w.mg.give(); return; }
        if (BR.Audio && (w.mg.beepT = (w.mg.beepT || 0) - dt) <= 0) { w.mg.beepT = Math.max(0.12, w.mg.fuse / 8); BR.Audio.sfx('beep', { vol: 0.35, x: h.center().x }); }
        if (w.mg.fuse <= 0) { const c = h.center(); BR.explode(w, c.x, c.y, 120, 999, null); h.kill(0, -500, null); w.mg.holder = null; w.mg.regiveT = 1.2; }
      },
      botGoal(r, bot, w) {
        const h = w.mg.holder; if (!h) return null;
        if (h === r) { let best = null, bd = 1e9; for (const o of w.robots) { if (o === r || !o.alive) continue; const d = Math.abs(o.center().x - r.center().x); if (d < bd) { bd = d; best = o; } } return best ? { x: best.center().x, y: best.center().y, shove: true } : null; }
        const hc = h.center(); return { x: hc.x, y: hc.y, flee: Math.abs(hc.x - r.center().x) < 260 };
      },
      draw(ctx, w) {
        const h = w.mg.holder; if (!h || !h.alive) return;
        const c = h.pts[0]; const t = w.mg.fuse;
        const x = c.x, y = c.y - 34 * h.scale;
        ctx.fillStyle = '#0a0d14'; ctx.beginPath(); ctx.arc(x, y, 13, 0, 6.283); ctx.fill();
        ctx.fillStyle = '#2a2f3a'; ctx.beginPath(); ctx.arc(x, y, 11, 0, 6.283); ctx.fill();
        ctx.strokeStyle = '#f5c542'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + 5, y - 9); ctx.quadraticCurveTo(x + 12, y - 18, x + 16, y - 14); ctx.stroke();
        const g = BR.Fx && BR.Fx.glowSprite('#ff8a1f', 14); if (g) { ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(g, x + 6, y - 24, 20, 20); ctx.globalCompositeOperation = 'source-over'; }
        ctx.fillStyle = t < 2.5 ? '#ff3b5c' : '#fff'; ctx.font = "20px 'Russo One', 'Lalezar'"; ctx.textAlign = 'center'; ctx.fillText(BR.fmt(Math.max(0, Math.ceil(t))), x, y - 22);
      },
    },
    {
      id: 'king', name: 'King of the Platform', desc: 'Hold the glowing zone for 10 seconds',
      setup(w) {
        const cands = w.rects.filter((r) => !r.off && r.w >= 140 && !r.crusher && !r.sink);
        const R = cands.sort((a, b) => Math.abs(a.x + a.w / 2 - 640) - Math.abs(b.x + b.w / 2 - 640))[0];
        w.mg.zone = { rect: R, w: Math.min(160, R.w), h: 110 };
        w.mg.time = {};
      },
      zoneBox(w) { const z = w.mg.zone; const R = z.rect; return { x: R.x + R.w / 2 - z.w / 2, y: R.y - z.h, w: z.w, h: z.h }; },
      update(dt, w) {
        if (!w.match || w.match.state !== 'fight') return;
        const b = this.zoneBox(w);
        const inside = w.robots.filter((r) => r.alive && BR.P.pointInRect(r.center().x, r.center().y, b));
        w.mg.contested = new Set(inside.map((r) => w.match.scoreKey(r))).size > 1;
        if (inside.length && !w.mg.contested) { const k = w.match.scoreKey(inside[0]); w.mg.time[k] = (w.mg.time[k] || 0) + dt; }
      },
      winner(w) { for (const k in w.mg.time) if (w.mg.time[k] >= 10) return +k; return 'default'; },
      botGoal(r, bot, w) { const b = this.zoneBox(w); return { x: b.x + b.w / 2, y: b.y + b.h - 20, shove: true }; },
      draw(ctx, w) {
        const b = this.zoneBox(w); const t = w.time;
        const col = w.mg.contested ? '#ff3b5c' : '#f5c542';
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createLinearGradient(0, b.y, 0, b.y + b.h); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, w.mg.contested ? 'rgba(255,59,92,0.35)' : 'rgba(245,197,66,0.35)');
        ctx.fillStyle = g; ctx.fillRect(b.x, b.y, b.w, b.h);
        ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.setLineDash([8, 6]); ctx.lineDashOffset = -t * 30; ctx.strokeRect(b.x, b.y, b.w, b.h); ctx.setLineDash([]);
        ctx.globalCompositeOperation = 'source-over';
        // crown icon
        ctx.fillStyle = col; ctx.beginPath(); const cx = b.x + b.w / 2, cy = b.y - 12 + Math.sin(t * 3) * 3;
        ctx.moveTo(cx - 14, cy + 6); ctx.lineTo(cx - 14, cy - 6); ctx.lineTo(cx - 7, cy); ctx.lineTo(cx, cy - 9); ctx.lineTo(cx + 7, cy); ctx.lineTo(cx + 14, cy - 6); ctx.lineTo(cx + 14, cy + 6); ctx.fill();
      },
      hud(w, m) { return Object.keys(m.scores).map((k) => ({ key: +k, v: (w.mg.time[k] || 0) / 10 })); },
    },
    {
      id: 'soccer', name: 'Robot Football', desc: 'Shove the ball into the enemy goal! First goal wins',
      arena: 'classic',
      setup(w, m) {
        noWeapons(w);
        w.noCrates = false; w.weaponPool = [BR.WEAPON_BY_ID.puff]; w.maxCrates = 2;
        w.props = [];
        w.rects = [{ x: 40, y: 600, w: 1200, h: 140, style: 'arena' }, { x: 0, y: 120, w: 40, h: 620, style: 'arena' }, { x: 1240, y: 120, w: 40, h: 620, style: 'arena' },
          { x: 40, y: 430, w: 120, h: 16, style: 'arena', noCrate: true }, { x: 1120, y: 430, w: 120, h: 16, style: 'arena', noCrate: true }, { x: 520, y: 400, w: 240, h: 14, oneWay: true }];
        for (const r of w.rects) { r.baseY = r.y; }
        // teams by slot order: left = slots 0,2 ; right = slots 1,3
        const left = [], right = [];
        for (const r of w.robots) (r.slot % 2 === 0 ? left : right).push(r);
        w.mg.sides = { left: left.map((r) => r.slot), right: right.map((r) => r.slot) };
        const lH = left.length < right.length ? 0.7 : 1, rH = right.length < left.length ? 0.7 : 1;
        w.mg.goals = [{ x: 40, y: 600 - 170 * lH, w: 120, h: 170 * lH, side: 'left' }, { x: 1120, y: 600 - 170 * rH, w: 120, h: 170 * rH, side: 'right' }];
        // place robots on their halves
        left.forEach((r, i) => moveRobot(r, 360 - i * 90, 540)); right.forEach((r, i) => moveRobot(r, 920 + i * 90, 540));
        for (const r of w.robots) { r.mgTeam = r.slot % 2 === 0 ? 'left' : 'right'; r.team = w.match.teams ? r.team : r.mgTeam; }
        w.teamsBackup = w.teams; w.teams = true;
        w.ball = { x: 640, y: 300, vx: 0, vy: 0, r: 26, rot: 0 };
        w.mg.scored = null;
      },
      update(dt, w) {
        const b = w.ball; if (!b || w.mg.scored) return;
        b.vy += 1500 * dt; b.vx *= Math.exp(-0.4 * dt);
        const sp = Math.hypot(b.vx, b.vy);
        if (sp > 1300) { b.vx *= 1300 / sp; b.vy *= 1300 / sp; }
        const SUB = 4;
        for (let s = 0; s < SUB; s++) {
          b.x += b.vx * dt / SUB; b.y += b.vy * dt / SUB;
          for (const R of w.rects) {
            if (R.off || R.oneWay) continue;
            const inside = b.x > R.x && b.x < R.x + R.w && b.y > R.y && b.y < R.y + R.h;
            if (inside) {
              // push out along the shallowest side
              const dl = b.x - R.x, dr = R.x + R.w - b.x, dt2 = b.y - R.y, db = R.y + R.h - b.y, m = Math.min(dl, dr, dt2, db);
              if (m === dt2) { b.y = R.y - b.r; b.vy = -Math.abs(b.vy) * 0.6; } else if (m === db) { b.y = R.y + R.h + b.r; b.vy = Math.abs(b.vy) * 0.6; } else if (m === dl) { b.x = R.x - b.r; b.vx = -Math.abs(b.vx) * 0.6; } else { b.x = R.x + R.w + b.r; b.vx = Math.abs(b.vx) * 0.6; }
              continue;
            }
            const cx = BR.clamp(b.x, R.x, R.x + R.w), cy = BR.clamp(b.y, R.y, R.y + R.h);
            const dx = b.x - cx, dy = b.y - cy, d = Math.hypot(dx, dy);
            if (d < b.r && d > 0) { const nx = dx / d, ny = dy / d; b.x = cx + nx * b.r; b.y = cy + ny * b.r; const vn = b.vx * nx + b.vy * ny; if (vn < 0) { b.vx -= 1.65 * vn * nx; b.vy -= 1.65 * vn * ny; } }
          }
        }
        b.rot += b.vx * dt / b.r;
        for (const r of w.robots) {
          if (!r.alive) continue;
          let pushed = false;
          for (const p of r.pts) {
            const dx = b.x - p.x, dy = b.y - p.y, d = Math.hypot(dx, dy);
            if (d < b.r + p.r && d > 0) {
              if (!pushed) { const v = BR.P.vel(p); const push = BR.clamp((v.x * dx + v.y * dy) / d + 140, 140, 700); b.vx += dx / d * push * 0.35; b.vy += dy / d * push * 0.35; pushed = true; }
              // keep the ball out of the body, never down into the floor
              b.x = p.x + dx / d * (b.r + p.r); if (dy < 0) b.y = p.y + dy / d * (b.r + p.r);
            }
          }
          if (r.shoveT === w.time - dt || Math.abs(r.shoveT - w.time) < dt * 1.5) {
            const c = r.center(); if (Math.hypot(b.x - c.x, b.y - c.y) < 90 && (b.x - c.x) * r.facing > -10) { b.vx += r.facing * 900; b.vy -= 380; r.shoveT = -99; if (BR.Audio) BR.Audio.sfx('clank', { x: b.x }); }
          }
        }
        for (const g of w.mg.goals) if (BR.P.pointInRect(b.x, b.y, g)) {
          w.mg.scored = g.side === 'left' ? 'right' : 'left';
          if (BR.Fx) { BR.Fx.explosion(b.x, b.y, 80); BR.Fx.emit('confetti', b.x, b.y - 40, { n: 80 }); BR.Fx.emit('text', 640, 260, { text: 'GOOOAL!', color: '#f5c542', size: 64, life: 1.6 }); }
          if (BR.Audio) BR.Audio.sfx('goal', {});
        }
      },
      winner(w, m) {
        if (!w.mg.scored) return 'default';
        const side = w.mg.scored;
        const r = w.robots.find((q) => q.mgTeam === side);
        return r ? m.scoreKey(r) : null;
      },
      botGoal(r, bot, w) {
        const b = w.ball; if (!b) return null;
        const goalX = r.mgTeam === 'left' ? 1180 : 100;
        const behind = b.x + (goalX > b.x ? -60 : 60);
        const c = r.center();
        const onRightSide = goalX > b.x ? c.x < b.x : c.x > b.x;
        return { x: onRightSide ? b.x : behind, y: b.y, shove: Math.hypot(b.x - c.x, b.y - c.y) < 80 };
      },
      draw(ctx, w) {
        for (const g of w.mg.goals) {
          ctx.strokeStyle = g.side === 'left' ? '#22e5ff' : '#ff8a1f'; ctx.lineWidth = 4;
          ctx.strokeRect(g.x, g.y, g.w, g.h);
          ctx.globalAlpha = 0.18; ctx.fillStyle = ctx.strokeStyle; ctx.fillRect(g.x, g.y, g.w, g.h); ctx.globalAlpha = 1;
          ctx.strokeStyle = 'rgba(255,255,255,0.2)'; ctx.lineWidth = 1;
          for (let x = g.x; x < g.x + g.w; x += 12) { ctx.beginPath(); ctx.moveTo(x, g.y); ctx.lineTo(x, g.y + g.h); ctx.stroke(); }
          for (let y = g.y; y < g.y + g.h; y += 12) { ctx.beginPath(); ctx.moveTo(g.x, y); ctx.lineTo(g.x + g.w, y); ctx.stroke(); }
        }
        const b = w.ball; if (!b) return;
        ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.rot);
        ctx.fillStyle = '#0a0d14'; ctx.beginPath(); ctx.arc(0, 0, b.r + 2, 0, 6.283); ctx.fill();
        ctx.fillStyle = '#e8eefc'; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, 6.283); ctx.fill();
        ctx.fillStyle = '#1a2030';
        for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; ctx.beginPath(); ctx.arc(Math.cos(a) * b.r * 0.62, Math.sin(a) * b.r * 0.62, b.r * 0.24, 0, 6.283); ctx.fill(); }
        ctx.beginPath(); ctx.arc(0, 0, b.r * 0.28, 0, 6.283); ctx.fill();
        ctx.restore();
      },
      cleanup(w) { if (w.teamsBackup !== undefined) w.teams = w.teamsBackup; },
    },
    {
      id: 'sumo', name: 'Sumo', desc: 'The platform shrinks… shove them off!',
      arena: 'classic',
      setup(w) {
        noWeapons(w);
        w.props = [];
        w.rects = [{ x: 190, y: 520, w: 900, h: 40, style: 'arena' }];
        w.rects[0].baseY = 520;
        w.robots.forEach((r, i) => moveRobot(r, 300 + i * 220, 470));
        w.mg.full = 900;
      },
      update(dt, w) {
        if (!w.match || w.match.state !== 'fight') return;
        const R = w.rects[0];
        const nw = Math.max(170, R.w - dt * 22);
        const nx = 640 - nw / 2;
        R.dx = 0; R.x = nx; R.w = nw;
      },
      botGoal(r, bot, w) { let best = null, bd = 1e9; for (const o of w.robots) { if (o === r || !o.alive) continue; const d = Math.abs(o.center().x - r.center().x); if (d < bd) { bd = d; best = o; } } const R = w.rects[0]; const c = r.center(); if (c.x < R.x + 50) return { x: R.x + R.w / 2, y: R.y }; if (c.x > R.x + R.w - 50) return { x: R.x + R.w / 2, y: R.y }; return best ? { x: best.center().x, y: best.center().y, shove: true } : null; },
    },
    {
      id: 'presses', name: 'The Presses', desc: 'No weapons… survive the crushers',
      arena: 'press',
      setup(w) { noWeapons(w); w.mg.speed = 1; },
      update(dt, w) {
        if (!w.match || w.match.state !== 'fight') return;
        w.mg.speed = Math.min(2.6, w.mg.speed + dt * 0.04);
        for (const r of w.rects) if (r.crusher) r.crusher.period = 4.5 / w.mg.speed;
      },
    },
    {
      id: 'crown', name: 'Crown Hunt', desc: 'Hold the crown the longest… 35 seconds',
      setup(w) { w.mg.crown = { x: 640, y: 120, vy: 0, holder: null }; w.mg.time = {}; w.mg.left = 35; },
      update(dt, w) {
        if (!w.match || w.match.state !== 'fight') return;
        const cr = w.mg.crown;
        w.mg.left -= dt;
        if (cr.holder && !cr.holder.alive) { const c = cr.holder.center(); cr.holder = null; cr.x = c.x; cr.y = c.y - 40; cr.vy = -300; cr.cd = 0.6; }
        if (!cr.holder) {
          cr.vy += 1200 * dt; const ny = cr.y + cr.vy * dt;
          const hit = BR.P.raycast(cr.x, cr.y, cr.x, ny + 10, w.rects, { oneWay: true });
          if (hit) { cr.y = hit.y - 10; cr.vy = 0; } else cr.y = ny;
          if (cr.y > 900) { cr.x = 640; cr.y = 80; cr.vy = 0; }
          cr.cd = (cr.cd || 0) - dt;
          if (cr.cd <= 0) for (const r of w.robots) { if (!r.alive) continue; const c = r.center(); if (Math.hypot(c.x - cr.x, c.y - cr.y) < 46) { cr.holder = r; if (BR.Audio) BR.Audio.sfx('pickup', {}); break; } }
        } else {
          const k = w.match.scoreKey(cr.holder); w.mg.time[k] = (w.mg.time[k] || 0) + dt;
          cr.holder.onShoved = (victim, by) => { if (w.mg.crown.holder === victim) { w.mg.crown.holder = by; if (BR.Fx) BR.Fx.emit('text', by.center().x, by.center().y - 70, { text: 'STOLEN!', color: '#f5c542' }); } };
        }
      },
      winner(w, m) {
        if (w.mg.left > 0) return 'default';
        let best = null, bt = -1; for (const k in w.mg.time) if (w.mg.time[k] > bt) { bt = w.mg.time[k]; best = +k; }
        return best;
      },
      botGoal(r, bot, w) {
        const cr = w.mg.crown;
        if (cr.holder === r) { let best = null, bd = 1e9; for (const o of w.robots) { if (o === r || !o.alive) continue; const d = Math.abs(o.center().x - r.center().x); if (d < bd) { bd = d; best = o; } } return best ? { x: best.center().x, y: best.center().y, flee: bd < 300 } : null; }
        if (cr.holder) { const c = cr.holder.center(); return { x: c.x, y: c.y, shove: true }; }
        return { x: cr.x, y: cr.y };
      },
      draw(ctx, w) {
        const cr = w.mg.crown; let x = cr.x, y = cr.y;
        if (cr.holder) { const h = cr.holder.pts[0]; x = h.x; y = h.y - 22 * cr.holder.scale * (cr.holder.headScale || 1); }
        const g = BR.Fx && BR.Fx.glowSprite('#f5c542', 30); if (g) { ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(g, x - 30, y - 30, 60, 60); ctx.globalCompositeOperation = 'source-over'; }
        ctx.fillStyle = '#0a0d14'; ctx.beginPath(); ctx.moveTo(x - 15, y + 8); ctx.lineTo(x - 15, y - 8); ctx.lineTo(x - 7, y - 1); ctx.lineTo(x, y - 12); ctx.lineTo(x + 7, y - 1); ctx.lineTo(x + 15, y - 8); ctx.lineTo(x + 15, y + 8); ctx.fill();
        ctx.fillStyle = '#f5c542'; ctx.beginPath(); ctx.moveTo(x - 13, y + 6); ctx.lineTo(x - 13, y - 5); ctx.lineTo(x - 6, y + 1); ctx.lineTo(x, y - 9); ctx.lineTo(x + 6, y + 1); ctx.lineTo(x + 13, y - 5); ctx.lineTo(x + 13, y + 6); ctx.fill();
      },
      hud(w, m) { return Object.keys(m.scores).map((k) => ({ key: +k, v: (w.mg.time[k] || 0) / 35 })); },
    },
  ];
  function moveRobot(r, x, y) { const c = r.pts[3]; const dx = x - c.x, dy = y - c.y; for (const p of r.pts) { p.x += dx; p.y += dy; p.px += dx; p.py += dy; p.ox = p.x; p.oy = p.y; } }

  class ChaosDeck {
    constructor(o = {}) {
      this.rng = o.rng || Math.random;
      this.share = o.minigameShare === undefined ? 0.3 : o.minigameShare;
      this.stack = o.stackChance === undefined ? 0.25 : o.stackChance;
      this.modBag = []; this.mgBag = [];
    }
    drawMod(except) {
      if (!this.modBag.length) this.modBag = BR.shuffle(BR.CHAOS_MODS.slice(), this.rng);
      if (!except) return this.modBag.pop();
      const i = this.modBag.findIndex((m) => compatible(m, except));
      if (i < 0) return null;
      return this.modBag.splice(i, 1)[0];
    }
    next() {
      if (this.rng() < this.share) {
        if (!this.mgBag.length) this.mgBag = BR.shuffle(BR.MINIGAMES.slice(), this.rng);
        return { mods: [], minigame: this.mgBag.pop() };
      }
      const a = this.drawMod();
      const mods = [a];
      if (this.rng() < this.stack) { const b = this.drawMod(a); if (b) mods.push(b); }
      return { mods, minigame: null };
    }
  }
  BR.ChaosDeck = ChaosDeck;

  BR.Modes.classic = class { constructor(m) { this.m = m; } };

  BR.Modes.chaos = class {
    constructor(m) { this.m = m; this.deck = new ChaosDeck(); this.force = null; }
    beforeRound(world) {
      const d = this.force || this.deck.next();
      this.force = null;
      this.cur = d;
      world.mg = {};
      const arena = d.minigame && d.minigame.arena ? BR.ARENA_BY_ID[d.minigame.arena] : null;
      return { arena, mods: d.mods, minigame: d.minigame };
    }
    setupRound(world) {
      const d = this.cur;
      world.chaos = d;
      for (const mod of d.mods) mod.apply(world);
      if (d.minigame) d.minigame.setup(world, this.m);
      world.botGoal = d.minigame && d.minigame.botGoal ? (r, bot) => d.minigame.botGoal(r, bot, world) : null;
      if (BR.save) BR.save.stats.chaosRounds++;
      const title = d.minigame ? d.minigame.name : d.mods.map((x) => x.name).join(' + ');
      const desc = d.minigame ? d.minigame.desc : d.mods.map((x) => x.desc).join(' — ');
      this.m.emit('ruleCard', { title, desc, minigame: !!d.minigame, icons: d.mods.map((x) => x.icon) });
      this.m.timer = 3.4; // longer countdown so the card can be read
    }
    step(dt, world) {
      const d = world.chaos; if (!d) return;
      for (const mod of d.mods) if (mod.update) mod.update(dt, world);
      if (d.minigame && d.minigame.update) d.minigame.update(dt, world, this.m);
      if (world.mods.headScale) for (const r of world.robots) r.headScale = world.mods.headScale;
    }
    roundWinner(world) {
      const d = world.chaos;
      if (d && d.minigame && d.minigame.winner) return d.minigame.winner(world, this.m);
      return 'default';
    }
    get suddenAt() { return this.cur && this.cur.minigame && (this.cur.minigame.id === 'crown' || this.cur.minigame.id === 'soccer') ? 999 : 75; }
  };

  BR.Modes.koth = class extends BR.Modes.chaos {
    beforeRound(world) { this.force = { mods: [], minigame: BR.MINIGAMES.find((g) => g.id === 'king') }; return super.beforeRound(world); }
    get suddenAt() { return 999; }
  };

  // weekly challenge: one goal per calendar week, progress kept in the save
  BR.WEEKLY = [
    { id: 'kills', text: 'Get {n} kills', n: 40 },
    { id: 'wins', text: 'Win {n} rounds', n: 15 },
    { id: 'ringouts', text: 'Knock {n} robots off the map', n: 12 },
    { id: 'matches', text: 'Play {n} matches', n: 8 },
  ];
  BR.WEEKLY_REWARD = 300;
  BR.weekNo = (d = new Date()) => Math.floor((Math.floor(d.getTime() / 86400000) + 3) / 7);
  BR.weekly = (save) => { const wk = BR.weekNo(); if (!save.weekly || save.weekly.wk !== wk) save.weekly = { wk, i: wk % BR.WEEKLY.length, prog: 0, done: false }; return save.weekly; };

  // =====================================================================
  // SURVIVAL: waves of enemy robots, a boss every 5 waves
  // =====================================================================
  const BOSS_WEAPONS = ['volcano', 'cyclone', 'vortex'];
  const BOSS_TYPES = [
    { id: 'brute', name: 'THE BRUTE', scale: 1.8, hp: 600, knock: 0.3, weapons: ['volcano', 'cyclone', 'vortex'] },
    { id: 'skyhunter', name: 'SKY HUNTER', scale: 1.45, hp: 450, knock: 0.5, gravMul: 0.35, extraJumps: 4, weapons: ['stubborn', 'bolt', 'falcon'] },
    { id: 'sawlord', name: 'SAW LORD', scale: 1.7, hp: 520, knock: 0.35, shoveMul: 2.2, weapons: ['saw', 'barrel', 'magnet'] },
  ];
  BR.Modes.survival = class {
    constructor(m) {
      this.m = m;
      this.arenaPool = ['classic', 'roof', 'lab', 'crane', 'wind'].map((id) => BR.ARENA_BY_ID[id]);
      for (const p of m.parts) p.team = 0;
      m.teams = true;
      m.scores = { 0: 0 };
    }
    get suddenAt() { return 1e9; }
    setupRound(world) {
      world.survival = this;
      world.teams = true;
      this.wave = 0; this.gap = 2.2; this.queue = 0; this.spawnT = 0; this.over = false;
      this.boss = null;
      for (const r of world.robots) r.team = 0;
    }
    enemiesAlive(world) { return world.robots.filter((r) => r.alive && r.team === 'enemy').length; }
    startWave(world) {
      this.wave++;
      const n = this.wave;
      if (n > 1 && (n - 1) % 5 === 0) { this.m.earned += 25; if (BR.Fx) { BR.Fx.emit('text', 640, 260, { text: 'WAVE BONUS +25', color: '#f5c542', size: 30, life: 1.6 }); BR.Fx.emit('confetti', 640, 240, { n: 40 }); } }
      this.queue = Math.min(2 + n, 8);
      this.diff = n >= 8 ? 'hard' : n >= 4 ? 'med' : 'easy';
      this.spawnT = 0.3;
      this.bossWave = n % 5 === 0;
      if (this.bossWave) this.queue = Math.max(2, Math.floor(this.queue / 2));
      BR.Crates.spawn(world);
      this.m.emit('wave', { wave: n, boss: this.bossWave });
      if (this.bossWave) this.spawnBoss(world);
    }
    spawnEnemy(world, o = {}) {
      const sp = BR.pick(world.spawns);
      const x = sp.x + BR.rand(-40, 40), y = Math.min(sp.y, 200) - BR.rand(0, 120);
      const loadout = BR.randomLoadout ? BR.randomLoadout() : BR.defaultLoadout(0);
      loadout.eye = 'eye_red';
      const r = new BR.Robot({ id: world.nextId++, slot: 5, team: 'enemy', color: '#ff3b5c', loadout, x, y, isBot: true, scale: o.scale || 1, hp: o.hp || 100, knockMul: o.knockMul || 1, name: o.name || '' });
      r.brain = new BR.Bot(r, o.diff || this.diff);
      r.isEnemy = true;
      r.onDeath = (rb, killer) => this.m.onDeath(rb, killer);
      if (Math.random() < Math.min(0.85, 0.25 + this.wave * 0.08)) BR.giveWeapon(r, BR.Crates.pickWeapon(world));
      world.robots.push(r);
      if (BR.Fx) { BR.Fx.emit('ring', x, y, { size: 60, color: '#ff3b5c' }); BR.Fx.emit('energy', x, y, { n: 14, color: '#ff3b5c' }); }
      return r;
    }
    spawnBoss(world) {
      // three bosses in rotation: wave 5 brute, 10 sky hunter, 15 saw lord, then repeat
      const type = BOSS_TYPES[(Math.floor(this.wave / 5) - 1) % BOSS_TYPES.length];
      const b = this.spawnEnemy(world, { scale: type.scale, hp: type.hp, knockMul: type.knock, diff: 'hard', name: type.name });
      b.isBoss = true; b.infAmmo = true; b.bossW = 0; b.bossT = 0; b.bossType = type.id; b.bossWeapons = type.weapons;
      if (type.gravMul) b.gravMul = type.gravMul;
      if (type.extraJumps) b.extraJumps = type.extraJumps;
      if (type.shoveMul) { b.shoveMul = type.shoveMul; b.shoveCdMul = 0.6; }
      BR.giveWeapon(b, type.weapons[0]);
      this.boss = b;
      if (BR.Fx) { BR.Fx.shake(0.6); BR.Fx.flash('#ff3b5c', 0.25); }
      if (BR.Audio) BR.Audio.sfx('boss', {});
    }
    onDeath(rb, killer) {
      if (rb.team === 'enemy' && killer && killer.part && killer.part.human) this.m.earned += 3;
      if (rb.isBoss) { this.m.earned += 50; if (BR.save) BR.save.stats.bosses++; this.boss = null; if (BR.Fx) BR.Fx.emit('confetti', rb.center().x, rb.center().y, { n: 80 }); }
    }
    step(dt, world) {
      const m = this.m;
      if (m.state !== 'fight' || this.over) return;
      // game over first: no reviving the last robot standing
      if (!world.robots.some((r) => r.alive && r.part && r.part.human)) {
        this.over = true;
        const save = BR.save;
        const reached = Math.max(0, this.wave - 1);
        this.isBest = save ? reached > save.best.survival : false;
        if (save && this.isBest) save.best.survival = reached;
        m.state = 'matchEnd';
        m.champion = null;
        m.finish();
        m.emit('survivalEnd', { wave: reached, best: save ? save.best.survival : reached, isBest: this.isBest, earned: m.earned });
        return;
      }
      // boss weapon cycle
      if (this.boss && this.boss.alive) {
        this.boss.bossT += dt;
        if (this.boss.bossT > 8) { const ws = this.boss.bossWeapons || BOSS_WEAPONS; this.boss.bossT = 0; this.boss.bossW = (this.boss.bossW + 1) % ws.length; BR.giveWeapon(this.boss, ws[this.boss.bossW]); }
      }
      // spawning
      if (this.queue > 0) {
        this.spawnT -= dt;
        if (this.spawnT <= 0) { this.spawnEnemy(world); this.queue--; this.spawnT = 0.55; }
      } else if (this.enemiesAlive(world) === 0) {
        if (this.wave > 0 && !this.cleared) {
          this.cleared = true;
          m.earned += 15;
          m.emit('waveClear', { wave: this.wave });
          // revive fallen teammates
          for (const p of m.parts) {
            const alive = world.robots.find((r) => r.part === p && r.alive);
            if (!alive) {
              world.robots = world.robots.filter((r) => r.part !== p);
              const sp = BR.pick(world.spawns);
              const nr = m.makeRobot(p, sp.x, sp.y - 60, world); nr.hp = 60; nr.invuln = 1.5;
              world.robots.push(nr);
              if (BR.Game && BR.Game.bindPlayers) BR.Game.bindPlayers();
            }
          }
          this.gap = 3;
        }
        this.gap -= dt;
        if (this.gap <= 0) { this.cleared = false; this.startWave(world); }
      }
      // cleanup old enemy bodies
      world.robots = world.robots.filter((r) => r.alive || r.team !== 'enemy' || r.deathT < 4);
    }
    roundWinner() { return undefined; }
  };

  // world-space drawing for modes
  BR.Modes.drawWorld = (ctx, world) => {
    const d = world.chaos;
    if (d && d.minigame && d.minigame.draw) d.minigame.draw(ctx, world);
    if (world.survival && BR.Modes.survival.drawWorld) BR.Modes.survival.drawWorld(ctx, world);
  };
  let darkCanvas = null;
  BR.Modes.drawScreen = (ctx, world) => {
    if (!world.mods.dark || typeof document === 'undefined') return;
    if (!darkCanvas) { darkCanvas = document.createElement('canvas'); darkCanvas.width = 640; darkCanvas.height = 360; }
    const g = darkCanvas.getContext('2d');
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = 'rgba(2,3,8,0.94)'; g.fillRect(0, 0, 640, 360);
    g.globalCompositeOperation = 'destination-out';
    const hole = (wx, wy, rad, a) => {
      const s = BR.Camera.toScreen(wx, wy); const x = s.x / 2, y = s.y / 2, r = rad * BR.Camera.zoom / 2;
      const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(0,0,0,' + a + ')'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    };
    for (const r of world.robots) if (r.alive) { const h = r.pts[0]; hole(h.x + r.facing * 30, h.y, 120, 0.85); hole(h.x, h.y, 50, 1); }
    for (const p of world.projectiles) hole(p.x, p.y, p.r > 8 ? 120 : 60, 0.8);
    for (const b of world.beams) { hole(b.x0, b.y0, 90, 0.9); hole(b.x1, b.y1, 90, 0.9); }
    for (const c of world.crates) hole(c.x, c.y, 50, 0.6);
    if (world.lavaY || world.mods.lavaY) { /* lava glows through */ }
    ctx.drawImage(darkCanvas, 0, 0, 1280, 720);
  };
})(globalThis.BR = globalThis.BR || {});


