// ---------- robot.js ----------
// ===== robot: active ragdoll, movement, drawing =====
(function (BR) {
  const P = BR.P;
  const STEP = P.STEP;
  BR.KILL_BOUNDS = { x: -500, y: -700, w: 2280, h: 1800 };
  BR.clampDt = (dt) => (dt > 0.1 ? 0.1 : dt < 0 ? 0 : dt);

  BR.makeWorld = (rects) => ({
    robots: [], projectiles: [], crates: [], rects: rects || [], hazards: [], mods: {}, zones: [],
    time: 0, timeScale: 1, gravity: { x: 0, y: 2200 }, events: [], teams: false, bounds: BR.KILL_BOUNDS,
    beams: [], items: [], nextId: 1,
  });

  // point indices
  const HEAD = 0, NECK = 1, CHEST = 2, PELVIS = 3, ELB_B = 4, HAND_B = 5, ELB_F = 6, HAND_F = 7, KNEE_B = 8, FOOT_B = 9, KNEE_F = 10, FOOT_F = 11;
  BR.PART = { HEAD, NECK, CHEST, PELVIS, ELB_B, HAND_B, ELB_F, HAND_F, KNEE_B, FOOT_B, KNEE_F, FOOT_F };
  // rest pose relative to pelvis (scale 1), facing right
  const REST = [[0, -41], [0, -30], [0, -22], [0, 0], [-4, -12], [-6, -2], [6, -12], [10, -4], [-3, 15], [-5, 30], [3, 15], [5, 30]];
  const MASS = [1.1, 0.8, 2, 2, 0.7, 0.6, 0.7, 0.6, 0.9, 0.9, 0.9, 0.9];
  const RAD = [10, 4, 7, 6, 4, 4, 4, 4, 4, 4.5, 4, 4.5];
  const LINKS = [[HEAD, NECK], [NECK, CHEST], [CHEST, PELVIS], [CHEST, ELB_B], [ELB_B, HAND_B], [CHEST, ELB_F], [ELB_F, HAND_F],
    [PELVIS, KNEE_B], [KNEE_B, FOOT_B], [PELVIS, KNEE_F], [KNEE_F, FOOT_F], [HEAD, CHEST], [NECK, PELVIS]];
  // bones for hit tests: [a, b, radius, part]
  const BONES = [[HEAD, HEAD, 10, HEAD], [NECK, PELVIS, 8, CHEST], [CHEST, ELB_B, 4, HAND_B], [ELB_B, HAND_B, 4, HAND_B], [CHEST, ELB_F, 4, HAND_F], [ELB_F, HAND_F, 4, HAND_F],
    [PELVIS, KNEE_B, 5, FOOT_B], [KNEE_B, FOOT_B, 5, FOOT_B], [PELVIS, KNEE_F, 5, FOOT_F], [KNEE_F, FOOT_F, 5, FOOT_F]];
  // pose spring strength per point (fraction per step)
  const K = [0.17, 0.15, 0.2, 0.12, 0.2, 0.3, 0.24, 0.42, 0.2, 0.3, 0.2, 0.3];
  const WOBBLE = 0.14;

  const SPEED = 430, ACC_G = 4000, ACC_A = 2400, JUMP_V = 800, DJUMP_V = 700;

  class Robot {
    constructor(o) {
      this.id = o.id || 0;
      this.slot = o.slot || 0;
      this.team = o.team === undefined ? this.slot : o.team;
      this.color = o.color || BR.TEAM_COLORS[this.slot % 4];
      this.loadout = o.loadout || BR.defaultLoadout(0);
      this.isBot = !!o.isBot;
      this.name = o.name || '';
      this.baseScale = o.scale || 1;
      this.scale = this.baseScale;
      this.maxHp = o.hp || 100;
      this.hp = this.maxHp;
      this.alive = true;
      this.facing = 1;
      this.aim = 0;
      this.aimVis = 0;
      this.weapon = null;
      this.blockT = -99; this.blockCd = 0; this.shoveCd = 0; this.shoveT = -99;
      this.stagger = 0; this.ctrl = 1;
      this.status = { frozen: 0, shrink: 0, gravFlip: 0, dance: 0, pinned: 0, burn: 0 };
      this.knockMul = o.knockMul || 1;
      this.grounded = false; this.groundRect = null; this.coyote = 0; this.jumpBuf = 0; this.airJumps = 1;
      this.dropT = 0; this.landT = 0; this.walkPh = 0; this.idleT = Math.random() * 10;
      this.prev = {}; this.deathT = 0; this.headOff = false; this.lastHitBy = null; this.lastHitT = -99;
      this.kills = 0; this.flash = 0; this.invuln = 0; this.trail = [];
      this.pts = REST.map((r, i) => {
        const p = P.point(o.x + r[0] * this.scale, o.y + r[1] * this.scale, RAD[i] * this.scale, MASS[i]);
        p.fr = 0; p.ox = p.x; p.oy = p.y; p.idx = i;
        return p;
      });
      this.links = LINKS.map(([a, b]) => P.link(this.pts[a], this.pts[b], undefined, a === HEAD && b === CHEST ? 0.15 : (a === NECK && b === PELVIS ? 0.5 : 1)));
      this.tgt = REST.map(() => ({ x: 0, y: 0 }));
    }

    center() { const c = this.pts[CHEST], p = this.pts[PELVIS]; return { x: (c.x + p.x) / 2, y: (c.y + p.y) / 2 }; }
    get chest() { return this.pts[CHEST]; }
    get head() { return this.pts[HEAD]; }
    handPos() { return this.pts[HAND_F]; }
    muzzle() {
      const h = this.pts[HAND_F];
      const len = (this.weapon && this.weapon.def.len ? this.weapon.def.len : 22) * this.scale;
      return { x: h.x + Math.cos(this.aim) * len, y: h.y + Math.sin(this.aim) * len };
    }
    vel() { return P.vel(this.pts[CHEST]); }

    setScale(s) {
      const f = s / this.scale;
      if (Math.abs(f - 1) < 1e-6) return;
      const c = this.pts[PELVIS];
      for (const p of this.pts) {
        const nx = c.x + (p.x - c.x) * f, ny = c.y + (p.y - c.y) * f;
        p.px += nx - p.x; p.py += ny - p.y; p.x = nx; p.y = ny; p.r *= f;
      }
      for (const l of this.links) l.len *= f;
      this.scale = s;
    }

    applyImpulse(ix, iy, part) {
      const m = this.knockMul * (this.scale < 0.9 ? 1.6 : 1) * (this.status.frozen > 0 ? 1.3 : 1);
      ix *= m; iy *= m;
      for (const p of this.pts) P.impulse(p, ix * 0.65, iy * 0.65);
      if (part !== undefined && this.pts[part]) {
        P.impulse(this.pts[part], ix * 0.8, iy * 0.8);
        // neighbours get a share for a twisting tumble
        for (const l of this.links) {
          if (l.a.idx === part) P.impulse(l.b, ix * 0.3, iy * 0.3);
          else if (l.b.idx === part) P.impulse(l.a, ix * 0.3, iy * 0.3);
        }
      }
      const mag = Math.hypot(ix, iy);
      if (mag > 250) this.stagger = Math.max(this.stagger, Math.min(0.55, mag / 2400));
    }

    damage(amount, ix, iy, part, src) {
      if (!this.alive) return;
      this.hp -= amount;
      this.lastDmgT = this.worldTime || 0;
      if (amount > 1) this.flash = 0.12;
      // headshots get their own call-out and a snap of the head
      if (part === HEAD && amount >= 8 && BR.Fx) { const h = this.pts[HEAD]; BR.Fx.emit('text', h.x, h.y - 28, { text: 'HEADSHOT', color: '#ff3b5c', size: 20, life: 0.7 }); BR.Fx.emit('spark', h.x, h.y, { n: 6, color: '#ffffff' }); }
      if (src && src !== this) { this.lastHitBy = src; this.lastHitT = this.worldTime || 0; if (src.part && amount > 0) BR.pstat(src.part).dmg += Math.min(amount, Math.max(0, this.hp + amount)); }
      if (ix || iy) this.applyImpulse(ix, iy, part);
      if (this.hp <= 0) this.kill(ix, iy, src, part);
    }

    kill(ix = 0, iy = 0, src, part) {
      if (!this.alive) return;
      if (this.secondWind > 0 && !this.outOfBounds) {
        this.secondWind--; this.hp = Math.round(this.maxHp * 0.4); this.invuln = 1.2; this.stagger = 0;
        if (BR.Fx) { const c = this.center(); BR.Fx.emit('ring', c.x, c.y, { size: 90, color: '#7dff5a' }); BR.Fx.emit('energy', c.x, c.y, { n: 24, color: '#7dff5a' }); BR.Fx.emit('text', c.x, c.y - 70, { text: 'SECOND WIND!', color: '#7dff5a', size: 26 }); }
        if (BR.Audio) BR.Audio.sfx('parry', { x: this.center().x });
        return;
      }
      this.alive = false;
      this.lastHitPart = part;
      this.hp = 0;
      this.ctrl = 0;
      this.deathT = 0;
      for (const p of this.pts) { p.fr = 0.35; p.gs = 1; }
      this.status.frozen = 0; this.status.dance = 0;
      if (!this.outOfBounds) BR.deathFx(this, ix, iy, part);
      if (this.onDeath) this.onDeath(this, src || this.lastHitBy, part);
    }

    detachHead() {
      if (this.headOff) return;
      this.headOff = true;
      this.links = this.links.filter((l) => l.a.idx !== HEAD && l.b.idx !== HEAD);
    }

    hitTest(x0, y0, x1, y1, rad = 0) {
      let best = null;
      for (const [a, b, r, part] of BONES) {
        if (this.headOff && a === HEAD) continue;
        const A = this.pts[a], B = this.pts[b];
        const res = P.segSegDist(x0, y0, x1, y1, A.x, A.y, B.x, B.y);
        const hs = a === HEAD ? (this.headScale || 1) : 1;
        if (res.d < r * this.scale * hs + rad && (!best || res.t < best.t)) best = { t: res.t, part: part === CHEST && a === NECK ? CHEST : part };
      }
      if (best && best.part === CHEST) {
        // distinguish head shots on the neck end
        const h = this.pts[HEAD];
        if (!this.headOff && P.segPointDist(x0, y0, x1, y1, h.x, h.y) < 11 * this.scale + rad) best.part = HEAD;
      }
      return best;
    }

    // ---------- per-step update ----------
    update(dt, intent, world) {
      const pts = this.pts;
      this.worldTime = world.time;
      this.intent = intent;
      if (intent && intent.emote && !this.prevEmote && this.alive) { this.emoteI = ((this.emoteI || 0) + 1) % BR.EMOTES.length; this.emoteT = 1.8; if (BR.Audio) BR.Audio.sfx('beep', { vol: 0.3, pitch: 1.4 }); }
      this.prevEmote = !!(intent && intent.emote);
      if (this.emoteT > 0) this.emoteT -= dt;
      for (const p of pts) { p.ox = p.x; p.oy = p.y; }
      const st = this.status;
      for (const k in st) if (st[k] > 0) st[k] = Math.max(0, st[k] - dt);
      if (this.flash > 0) this.flash -= dt;
      if (this.alive && this.regen && world.time - (this.lastDmgT || -99) > 2) this.hp = Math.min(this.maxHp, this.hp + this.regen * dt);
      if (this.alive && this.burnT > 0) {
        this.burnT -= dt;
        this.damage(this.burnDps * dt, 0, 0, undefined, this.burnSrc);
        if (BR.Fx && Math.random() < 0.4) { const c = this.center(); BR.Fx.emit('fire', c.x + BR.rand(-8, 8), c.y + BR.rand(-20, 10), { n: 1, scale: 0.35, speed: 0.2 }); }
        if (!this.alive) return;
      }
      if (this.invuln > 0) this.invuln -= dt;
      this.blockCd = Math.max(0, this.blockCd - dt);
      this.shoveCd = Math.max(0, this.shoveCd - dt);
      this.idleT += dt;

      // scale effects
      const wantScale = this.baseScale * (st.shrink > 0 ? 0.6 : 1) * (world.mods.robotScale || 1);
      if (Math.abs(wantScale - this.scale) > 0.001) this.setScale(BR.lerp(this.scale, wantScale, 0.12));
      const gflip = st.gravFlip > 0 || world.mods.gravFlipAll ? -1 : 1;
      this.gflipVis = gflip;
      for (const p of pts) p.gs = gflip * (world.mods.gravScale || 1) * (this.gravMul || 1);

      if (!this.alive) {
        this.deathT += dt;
        this.physics(dt, world, 0.99);
        return;
      }

      const frozen = st.frozen > 0;
      const dancing = st.dance > 0;
      const canAct = !frozen && !dancing && st.pinned <= 0;
      if (this.stagger > 0) this.stagger -= dt;
      const ctrlTarget = frozen ? 0 : this.stagger > 0 ? 0.3 : 1;
      this.ctrl = ctrlTarget < this.ctrl ? ctrlTarget : Math.min(1, this.ctrl + dt * 4);
      // getting back up after being knocked silly: a little crouch-and-pop with a puff of dust
      if (this.ctrl < 0.35) this.downT = (this.downT || 0) + dt;
      else { if (this.downT > 0.25 && this.anim && this.alive) { this.anim.sq = 0.22; this.anim.sqv = -3; if (BR.Fx) { const fp = this.pts[FOOT_F]; BR.Fx.emit('dust', fp.x, fp.y, { n: 3 }); } } this.downT = 0; }

      // ground
      this.groundRect = null;
      for (const i of [FOOT_B, FOOT_F, KNEE_B, KNEE_F, PELVIS]) {
        const g = gflip > 0 ? pts[i].ground : pts[i].ceil;
        if (g) { this.groundRect = g; break; }
      }
      const wasGrounded = this.grounded;
      this.grounded = !!this.groundRect && this.ctrl > 0.2;
      if (this.grounded) { this.coyote = 0.1; this.airJumps = world.mods.noJump ? 0 : 1 + (this.extraJumps || 0); } else this.coyote -= dt;
      // hanging off a ledge (upper body resting on a platform, legs below its top): treat as a grip
      this.ledge = null;
      if (!this.groundRect && this.ctrl > 0.2) {
        for (const i of [CHEST, NECK, HEAD, ELB_F, ELB_B, HAND_F, HAND_B]) {
          const g = gflip > 0 ? pts[i].ground : pts[i].ceil;
          if (!g) continue;
          const top = gflip > 0 ? g.y : g.y + g.h;
          if ((pts[PELVIS].y - top) * gflip > 4) { this.ledge = g; break; }
        }
      }
      if (this.ledge) { this.coyote = 0.1; this.ledgeT = (this.ledgeT || 0) + dt; } else this.ledgeT = 0;
      const vy = P.vel(pts[CHEST]).y * gflip;
      if (this.grounded && !wasGrounded && vy > 450) this.landT = Math.min(1, vy / 1200);
      this.landT = Math.max(0, this.landT - dt * 4);
      const A = this.anim || (this.anim = { air: 0, peak: 0, sq: 0, sqv: 0, ghosts: [], ghostT: 0, ghostCd: 0, step: 0, skidCd: 0 });
      if (!this.grounded) { A.air += dt; if (vy > A.peak) A.peak = vy; }
      if (this.grounded && !wasGrounded && this.alive) this.onLand(A.peak, A.air, gflip);
      if (this.grounded) { A.air = 0; A.peak = 0; }

      // aim
      const mx = intent.move;
      if (intent.hasAim) {
        const c = pts[CHEST];
        this.aim = Math.atan2(intent.aimY - c.y, intent.aimX - c.x);
      } else if (canAct) {
        if (mx) this.facing = mx;
        let base = this.facing > 0 ? 0 : Math.PI;
        let a = base + intent.aimTilt * (Math.PI / 4) * this.facing;
        if (this.autoAim !== undefined) a = this.autoAim;
        this.aim = BR.angleLerp(this.aim, a, 0.35);
      }
      if (canAct || intent.hasAim) {
        const cosA = Math.cos(this.aim);
        if (cosA > 0.08) this.facing = 1; else if (cosA < -0.08) this.facing = -1;
      }
      this.aimVis = BR.angleLerp(this.aimVis, this.aim, 0.5);

      // horizontal movement: shift whole body velocity toward target
      const speedMul = (world.mods.speedMul || 1) * (this.scale < 0.9 ? 1.1 : 1) * (this.isBoss && this.baseScale > 1.3 ? 0.7 : 1);
      if (canAct && this.ctrl > 0.25) {
        const target = mx * SPEED * speedMul * (this.speedMul || 1);
        const cur = P.vel(pts[PELVIS]).x;
        const icy = this.groundRect && this.groundRect.friction !== undefined && this.groundRect.friction < 0.1;
        let acc = (this.grounded ? (icy ? (mx ? 650 : 260) : ACC_G) : ACC_A) * dt * Math.min(1, this.ctrl * 1.25);
        if (!mx && !this.grounded) acc *= 0.25;
        const dv = BR.clamp(target - cur, -acc, acc);
        if (mx || this.grounded) for (const p of pts) p.px -= dv * STEP;
      }

      // jump (edge), with buffer + coyote + double jump
      const jumpEdge = intent.jump && !this.prev.jump;
      if (jumpEdge) this.jumpBuf = 0.12; else this.jumpBuf -= dt;
      // ledge: jump, or keep pushing toward the platform, to climb onto it
      if (this.ledge && canAct && (this.climbCd || 0) <= 0) {
        const L = this.ledge, toward = Math.sign(L.x + L.w / 2 - pts[PELVIS].x) || 1;
        if (this.jumpBuf > 0 || (mx === toward && this.ledgeT > 0.12)) { this.climb(toward, gflip, L); this.jumpBuf = 0; this.coyote = 0; }
      }
      this.climbCd = Math.max(0, (this.climbCd || 0) - dt);
      if (this.climbT > 0) {
        this.climbT -= dt;
        if (this.climbT <= 0) for (const p of pts) { const v = P.vel(p); P.setVel(p, this.climbDir * 280, v.y); }
      }
      if (canAct && this.jumpBuf > 0 && this.ctrl > 0.25 && !world.mods.noJump) {
        if (this.coyote > 0) { this.doJump(JUMP_V * (this.jumpMul || 1), gflip, world); this.coyote = 0; this.jumpBuf = 0; }
        else if (this.wallDir && !this.grounded && (this.wallCd || 0) <= 0 && mx === this.wallDir) { this.wallJump(gflip, world); this.jumpBuf = 0; }
        else if (this.airJumps > 0) { this.airJumps--; this.doJump(DJUMP_V * (this.jumpMul || 1), gflip, world, true); this.jumpBuf = 0; }
      }
      // wall slide
      this.wallCd = Math.max(0, (this.wallCd || 0) - dt);
      this.sliding = canAct && !this.grounded && this.wallDir !== 0 && mx === this.wallDir && vy > 0;
      if (this.sliding) {
        for (const p of pts) { const v = P.vel(p); if (v.y * gflip > 260) P.setVel(p, v.x, 260 * gflip); }
        if (BR.Fx && Math.random() < 0.35 && this.wallPt) BR.Fx.emit('spark', this.wallPt.x + this.wallDir * 3, this.wallPt.y, { n: 1, angle: -Math.PI / 2 * gflip, spread: 0.6, speed: 0.5 });
      }
      if (this.flipT > 0) this.flipT -= dt;
      // variable jump height
      // (not while climbing a ledge: that lift is sized exactly and must not be cut short)
      if (this.launchT > 0) this.launchT -= dt;
      if (!intent.jump && vy < -200 && !this.grounded && !(this.climbCd > 0) && !(this.launchT > 0)) for (const p of pts) p.ay += 2200 * gflip * 0.9;

      // drop through one-way platforms
      if (intent.drop && canAct && this.groundRect && this.groundRect.oneWay) this.dropT = 0.22;
      this.dropT -= dt;
      for (const p of pts) p.drop = this.dropT > 0;
      // crouch: hold down while standing still on solid ground
      const crouching = intent.drop && this.grounded && !intent.move && !(this.groundRect && this.groundRect.oneWay);
      this.crouchT = BR.clamp((this.crouchT || 0) + (crouching ? 16 : -11) * dt, 0, 1);

      // pose springs
      this.computePose(dt, world, gflip, mx);
      this.animate(dt, world, gflip, mx, vy);
      if (frozen) this.holdFrozen();
      else this.applyPose(this.ctrl);

      this.physics(dt, world, this.grounded ? 0.992 : 0.996);

      // pinned to a wall
      if (st.pinned > 0 && this.pinAt) { for (const p of pts) { p.px = p.x; p.py = p.y; } }

      // bounds
      const B = world.bounds;
      const c = pts[CHEST];
      if (c.x < B.x || c.x > B.x + B.w || c.y < B.y || c.y > B.y + B.h) {
        this.outOfBounds = true;
        this.kill(0, 0, this.lastHitBy && world.time - this.lastHitT < 6 ? this.lastHitBy : null);
      }
      this.prev.jump = intent.jump;
      // trail sampling
      if ((this.trail.length === 0 || Math.hypot(c.x - this.trail[0].x, c.y - this.trail[0].y) > 6)) {
        this.trail.unshift({ x: c.x, y: c.y, t: world.time });
        if (this.trail.length > 16) this.trail.pop();
      }
    }

    // ---- animation helpers (visual only) ----
    onLand(peak, air, gflip) {
      const A = this.anim, k = BR.clamp((peak - 320) / 1300, 0, 1), F = BR.Fx;
      const fb = this.pts[FOOT_B], ff = this.pts[FOOT_F], fx = (fb.x + ff.x) / 2, fy = Math.max(fb.y, ff.y) * (gflip > 0 ? 1 : 0) + Math.min(fb.y, ff.y) * (gflip > 0 ? 0 : 1);
      if (peak < 200 || air < 0.12) return;
      A.sq = Math.max(A.sq, 0.08 + k * 0.34); A.sqv = 0;
      if (!F) return;
      F.emit('dust', fx - 10, fy, { n: 2 + Math.round(k * 9) }); F.emit('dust', fx + 10, fy, { n: 2 + Math.round(k * 9) });
      if (k > 0.3) F.emit('ring', fx, fy, { size: 30 + k * 70, life: 0.22 + k * 0.15, color: 'rgba(230,215,190,0.8)' });
      if (k > 0.55) { F.emit('spark', fx, fy, { n: 4 + Math.round(k * 10), angle: -Math.PI / 2 * gflip, spread: 1.3, speed: 0.8 }); F.shake(0.06 + k * 0.18); if (BR.Audio) BR.Audio.sfx('clank', { vol: 0.25 + k * 0.4, x: fx, pitch: 0.7 }); }
      if (k > 0.85) { F.emit('smoke', fx, fy - 6 * gflip, { n: 4 }); if (BR.Audio) BR.Audio.sfx('slam', { vol: 0.35, x: fx }); this.trailGhosts(0.12); }
    }
    trailGhosts(t) { const A = this.anim; if (A) A.ghostT = Math.max(A.ghostT, t); }
    animate(dt, world, gflip, mx, vy) {
      const A = this.anim; if (!A) return;
      // squash & stretch spring: stretch while flying fast, settle with a little bounce
      const v = P.vel(this.pts[PELVIS]);
      const tgt = this.grounded ? 0 : -BR.clamp((Math.abs(v.y) - 350) / 3000, 0, 0.13);
      A.sqv += (-(A.sq - tgt) * 300 - A.sqv * 17) * dt; A.sq = BR.clamp(A.sq + A.sqv * dt, -0.3, 0.42);
      // afterimages for flips, dashes, big knockbacks and long falls
      const sp = Math.hypot(v.x, v.y);
      if (sp > 1350 || (!this.grounded && v.y * gflip > 1150)) A.ghostT = Math.max(A.ghostT, 0.05);
      A.ghostCd -= dt;
      if (A.ghostT > 0) { A.ghostT -= dt; if (A.ghostCd <= 0 && this.rq) { A.ghostCd = 0.035; A.ghosts.unshift({ q: this.rq.map((p) => ({ x: p.x, y: p.y })), a: 0.55 }); if (A.ghosts.length > 7) A.ghosts.pop(); } }
      for (const g of A.ghosts) g.a -= dt * 2.6;
      while (A.ghosts.length && A.ghosts[A.ghosts.length - 1].a <= 0) A.ghosts.pop();
      if (!BR.Fx || !this.alive) return;
      // footsteps kick up dust when running
      const stepI = Math.floor((this.walkPh || 0) / Math.PI);
      if (this.grounded && Math.abs(v.x) > 230 && stepI !== A.step) { const f = stepI % 2 ? this.pts[FOOT_F] : this.pts[FOOT_B]; BR.Fx.emit('dust', f.x, f.y + 3 * gflip, { n: Math.abs(v.x) > 420 ? 2 : 1 }); }
      A.step = stepI;
      // skid when turning around at speed
      A.skidCd -= dt;
      if (this.grounded && mx && Math.sign(v.x) === -mx && Math.abs(v.x) > 260 && A.skidCd <= 0) { A.skidCd = 0.05; const f = this.pts[FOOT_F]; BR.Fx.emit('dust', f.x, f.y + 3 * gflip, { n: 2 }); if ((A.skidN = (A.skidN || 0) + 1) % 3 === 0) BR.Fx.emit('spark', f.x, f.y, { n: 1, angle: mx > 0 ? Math.PI : 0, spread: 0.5, speed: 0.4 }); }
      // wall slide: a stream of grit along the wall
      if (this.sliding && this.wallPt && (A.slideN = ((A.slideN || 0) + 1) % 4) === 0) BR.Fx.emit('dust', this.wallPt.x + this.wallDir * 4, this.wallPt.y, { n: 1 });
    }

    wallJump(gflip, world) {
      const wd = this.wallDir;
      if (this.anim) { this.anim.sq = -0.2; this.anim.sqv = 0; }
      this.trailGhosts(0.38);
      for (const p of this.pts) P.setVel(p, -wd * 560, -760 * gflip);
      this.facing = -wd; this.airJumps = 1 + (this.extraJumps || 0); this.wallCd = 0.2; this.flipT = 0.46; this.flipDir = -wd; this.sliding = false;
      const w = this.wallPt || this.pts[CHEST];
      if (BR.Fx) {
        BR.Fx.emit('ring', w.x, w.y, { size: 46, life: 0.25, color: '#9fe8ff' });
        BR.Fx.emit('dust', w.x, w.y, { n: 10 });
        BR.Fx.emit('spark', w.x, w.y, { n: 12, angle: wd > 0 ? Math.PI : 0, spread: 0.9 });
        BR.Fx.shake(0.08);
      }
      if (BR.Camera) BR.Camera.punch = Math.min(0.05, (BR.Camera.punch || 0) + 0.02);
      if (BR.Audio) { BR.Audio.sfx('jump2', { vol: 0.6, x: w.x }); BR.Audio.sfx('clank', { vol: 0.35, x: w.x }); }
    }

    // mantle: pop up and over the edge we are hanging from
    climb(toward, gflip, L) {
      const pel = this.pts[PELVIS], top = gflip > 0 ? L.y : L.y + L.h;
      // phase 1: unhook limbs tucked under the platform, then rise straight up beside the edge
      const edgeX = toward < 0 ? L.x + L.w : L.x;
      for (const p of this.pts) {
        const below = (p.y - top) * gflip > -2, under = (p.x - edgeX) * toward > -(p.r + 1);
        if (below && under && Math.abs(p.x - edgeX) < 24 * this.scale) { const nx = edgeX - toward * (p.r + 1.5); p.px += nx - p.x; p.x = nx; }
      }
      const need = Math.max(0, (pel.y - top) * gflip) + 46 * this.scale; // lift the feet clear of the top
      const vUp = Math.min(950, Math.sqrt(2 * 2200 * Math.abs(gflip) * need) + 80);
      for (const p of this.pts) P.setVel(p, -toward * 30, -vUp * gflip);
      // phase 2 (in update): once risen, swing over the top
      this.climbT = 0.15; this.climbDir = toward; if (this.anim) { this.anim.sq = -0.18; this.anim.sqv = 0; } this.trailGhosts(0.22);
      this.facing = toward; this.climbCd = 0.4; this.ledge = null; this.ledgeT = 0;
      if (BR.Fx) BR.Fx.emit('dust', pel.x + toward * 8, top, { n: 6 });
      if (BR.Audio) BR.Audio.sfx('jump', { vol: 0.4, x: pel.x });
    }

    doJump(v, gflip, world, double) {
      for (const p of this.pts) {
        const cur = P.vel(p);
        P.setVel(p, cur.x, -v * gflip + (double ? 0 : Math.min(0, cur.y * 0.2)));
      }
      // flick the legs for a lively hop
      P.impulse(this.pts[FOOT_B], 0, 120 * gflip);
      P.impulse(this.pts[FOOT_F], 0, 120 * gflip);
      this.landT = 0;
      if (this.anim) { this.anim.sq = double ? -0.16 : -0.22; this.anim.sqv = 0; if (double) { this.trailGhosts(0.22); if (BR.Fx) BR.Fx.emit('ring', this.pts[PELVIS].x, this.pts[PELVIS].y + 20 * gflip, { size: 34, life: 0.22, color: this.color }); } }
      if (BR.Fx) BR.Fx.emit('dust', this.pts[FOOT_F].x, this.pts[FOOT_F].y + 4 * gflip, { n: double ? 5 : 8 });
      if (BR.Audio) BR.Audio.sfx(double ? 'jump2' : 'jump', { vol: 0.5, x: this.pts[CHEST].x });
    }

    holdFrozen() {
      if (!this.frozenShape) {
        const c = this.pts[PELVIS];
        this.frozenShape = this.pts.map((p) => ({ x: p.x - c.x, y: p.y - c.y }));
      }
      const c = this.pts[PELVIS];
      this.pts.forEach((p, i) => {
        if (i === PELVIS) return;
        const tx = c.x + this.frozenShape[i].x, ty = c.y + this.frozenShape[i].y;
        p.x += (tx - p.x) * 0.9; p.y += (ty - p.y) * 0.9;
        p.px += (tx - p.px) * 0.9 - (tx - p.x) * 0; p.py += (ty - p.py) * 0.9;
      });
    }

    physics(dt, world, damp) {
      const pts = this.pts;
      const g = world.gravity;
      const R = this.carryRect;
      if (R && !R.off && (R.dx || R.dy)) for (const p of pts) { p.x += R.dx || 0; p.px += R.dx || 0; p.y += R.dy || 0; p.py += R.dy || 0; }
      P.integrate(pts, dt, g.x, g.y, damp);
      // a shove is a push, not a launch: the sideways slide bleeds off quickly instead of carrying across the map
      const frozenSlide = this.status.frozen > 0 && !!this.carryRect;
      if (frozenSlide || world.time - (this.lastShovedT || -9) < 0.6) { const k = 1 - Math.min(0.5, (frozenSlide ? 2.6 : 1.8) * dt); for (const p of pts) { const vx = p.x - p.px; p.px = p.x - vx * k; } }
      const rects = world.rects;
      for (let it = 0; it < 2; it++) {
        P.solveLinks(this.links, 3);
        for (let i = 0; i < pts.length; i++) P.collideRects(pts[i], rects);
      }
      if (!this.ledge && !(this.climbCd > 0) && !(this.status.pinned > 0)) this.unstraddle(rects);
      // remember what we stand on (for carrying) and which side a wall is on
      this.carryRect = null; this.wallDir = 0;
      for (const i of [FOOT_B, FOOT_F, KNEE_B, KNEE_F, PELVIS, CHEST]) { const q = pts[i]; if (q.ground || q.ceil) { this.carryRect = q.ground || q.ceil; break; } }
      for (const i of [CHEST, PELVIS, HAND_F, HAND_B, KNEE_F, KNEE_B, FOOT_F, FOOT_B]) if (pts[i].wall && pts[i].wallRect && pts[i].wallRect.h >= 60) { this.wallDir = pts[i].wall; this.wallPt = pts[i]; break; }
      if (this.status.frozen <= 0) this.frozenShape = null;
    }

    // a body must never be threaded through a solid platform (legs below it, hips above it, or the
    // reverse): the collision pushes each limb out on its nearest side while the bones and the pose
    // springs pull it back, so it stays impaled. Put the stray limbs back on the side that holds most
    // of the body's mass, moving with the platform.
    unstraddle(rects) {
      const pts = this.pts;
      for (let k = 0; k < rects.length; k++) {
        const R = rects[k];
        if (R.off || R.oneWay || R.h > 90) continue;
        const mid = R.y + R.h / 2;
        let mUp = 0, mDown = 0, inX = 0;
        for (let i = 0; i < pts.length; i++) {
          const p = pts[i];
          if (p.x < R.x - 1 || p.x > R.x + R.w + 1) continue;
          inX++;
          if (p.y < mid) mUp += MASS[i]; else mDown += MASS[i];
        }
        if (inX < 2 || !mUp || !mDown) continue;
        const up = mUp >= mDown;
        // only a real crossing: something on the far side of the slab, not just a point resting on a face
        let crossing = false;
        // (limbs within a few px of an edge are hanging past it, e.g. gripping a ledge: leave those to the collision)
        const M = 8;
        for (const p of pts) if (p.x > R.x + M && p.x < R.x + R.w - M && (up ? p.y > R.y + 2 : p.y < R.y + R.h - 2)) crossing = true;
        if (!crossing) continue;
        const vy = R.dy || 0;
        for (const p of pts) {
          if (p.x < R.x + M || p.x > R.x + R.w - M) continue;
          if (up && p.y > R.y - p.r) { p.y = R.y - p.r; p.py = Math.min(p.py, p.y - vy); }
          else if (!up && p.y < R.y + R.h + p.r) { p.y = R.y + R.h + p.r; p.py = Math.max(p.py, p.y - vy); }
        }
      }
    }

    // build target pose (world coords) into this.tgt
    computePose(dt, world, gflip, mx) {
      const s = this.scale, f = this.facing, pts = this.pts, T = this.tgt;
      const pel = pts[PELVIS];
      const v = P.vel(pel);
      const up = gflip; // 1 normal, -1 flipped
      let ax = pel.x, ay = pel.y;
      const hipH = 30 * s * (1 - this.landT * 0.35) * (1 - (this.crouchT || 0) * 0.42);
      if (this.groundRect) {
        const R = this.groundRect;
        const top = up > 0 ? R.y : R.y + R.h;
        ay = top - (hipH + 4.5 * s) * up;
      }
      const speed = Math.abs(v.x);
      const lean = BR.clamp(v.x / 1400, -0.28, 0.28) + (this.grounded ? 0 : BR.clamp(v.x / 2600, -0.15, 0.15));
      const breathe = Math.sin(this.idleT * 2.4) * 1.2 * s;
      const sway = Math.sin(this.idleT * 1.3) * 1.5 * s;
      const cosL = Math.cos(lean), sinL = Math.sin(lean);
      const rot = (x, y) => [x * cosL - y * sinL * up, y * cosL + x * sinL * up];
      const set = (i, x, y) => { T[i].x = x; T[i].y = y; };
      // spine
      let [hx, hy] = rot(sway * 0.6, (-41 * s + breathe) * up);
      set(HEAD, ax + hx, ay + hy);
      [hx, hy] = rot(sway * 0.4, (-30 * s + breathe * 0.7) * up);
      set(NECK, ax + hx, ay + hy);
      [hx, hy] = rot(sway * 0.3, (-22 * s + breathe * 0.5) * up);
      set(CHEST, ax + hx, ay + hy);
      set(PELVIS, ax, ay);
      const chX = T[CHEST].x, chY = T[CHEST].y;

      this.flipCenter = { x: ax, y: ay - 14 * s * up };
      // look toward the aim: head pivots on the neck (up to ~60° up, ~40° down), smoothed
      let rel = f > 0 ? this.aimVis : Math.PI - this.aimVis;
      rel = BR.angleLerp(0, rel, 1) * up;
      const want = BR.clamp(rel, -1.05, 0.7);
      this.look = BR.lerp(this.look || 0, want, 0.18);
      const th = this.look * 0.75 * f * up;
      const hl = 11 * s;
      set(HEAD, T[NECK].x + Math.sin(th) * hl * up, T[NECK].y - Math.cos(th) * hl * up);

      // legs
      if (this.grounded) {
        if (speed > 40) this.walkPh += (speed * dt) / (16 * s);
        else this.walkPh = BR.lerp(this.walkPh, Math.round(this.walkPh / Math.PI) * Math.PI, 0.1);
        const dir = v.x >= 0 ? 1 : -1;
        const stride = Math.min(1, speed / SPEED) * 13 * s;
        const lift = Math.min(1, speed / SPEED) * 9 * s;
        const top = ay + (hipH + 1.5) * up; // feet press slightly into the floor so contact never flickers
        const legs = [[FOOT_B, KNEE_B, 0], [FOOT_F, KNEE_F, Math.PI]];
        const GR = this.groundRect;
        if (!this.plant) this.plant = {};
        for (const [fi, ki, off] of legs) {
          const ph = this.walkPh + off;
          const side = (fi === FOOT_B ? -5 : 5) * s * f * (speed > 40 ? 0.3 : 1);
          let fx = ax + Math.sin(ph) * stride * dir + side;
          // a foot on the ground stays planted (grips) until it lifts or the body moves too far from it
          const lifted = speed > 40 && Math.cos(ph) > 0;
          if (lifted || !GR) this.plant[fi] = null;
          else {
            const pl = this.plant[fi];
            if (pl === null || pl === undefined || pl.r !== GR || Math.abs(GR.x + pl.ox - (ax + side)) > (speed > 40 ? 24 : 12) * s) this.plant[fi] = { r: GR, ox: fx - GR.x };
            fx = GR.x + this.plant[fi].ox;
          }
          const fy = top - Math.max(0, Math.cos(ph)) * lift * up;
          set(fi, fx, fy);
          const mxk = (ax + fx) / 2 + 5 * s * (speed > 40 ? dir : f), myk = (ay + fy) / 2;
          set(ki, mxk, myk);
        }
        // standing still: keep the hips centred over the two planted feet (no slow sideways drift)
        const pb = this.plant[FOOT_B], pf = this.plant[FOOT_F];
        this.stanceX = speed < 40 && !mx && pb && pf ? (pb.r.x + pb.ox + pf.r.x + pf.ox) / 2 : null;
      } else {
        this.stanceX = null;
        // airborne tuck / flail
        const t = this.idleT * 9;
        const kick = BR.clamp(v.y * up / 900, -1, 1);
        if (this.plant) this.plant = {};
        if (this.sliding) {
          // wall slide: feet brace against the wall, knees bent
          const wd = this.wallDir;
          set(KNEE_B, ax + wd * 7 * s, ay + 9 * s * up); set(FOOT_B, ax + wd * 11 * s, ay + 22 * s * up);
          set(KNEE_F, ax + wd * 9 * s, ay + 6 * s * up); set(FOOT_F, ax + wd * 12 * s, ay + 16 * s * up);
        } else {
          set(KNEE_B, ax + (-2 * s + Math.sin(t) * 2 * s) * f, ay + (11 - kick * 3) * s * up);
          set(FOOT_B, ax - 7 * s * f, ay + (24 - kick * 4) * s * up);
          set(KNEE_F, ax + 6 * s * f, ay + (10 - kick * 2) * s * up);
          set(FOOT_F, ax + (3 * s + Math.sin(t + 1) * 2 * s) * f, ay + (25 + kick * 2) * s * up);
        }
      }

      // arms
      const dance = this.status.dance > 0 || this.danceId;
      if (dance && BR.DANCES) {
        const fn = BR.DANCES[this.danceId || 'dance_disco'] || BR.DANCES.dance_disco;
        if (fn) { fn(this, T, this.idleT, ax, ay, s, up); return; }
      }
      const a = this.aimVis;
      const ca = Math.cos(a), sa = Math.sin(a);
      const shX = chX, shY = chY + 2 * s * up;
      const reach = this.weapon ? 21 : 16;
      set(HAND_F, shX + ca * reach * s, shY + sa * reach * s);
      set(ELB_F, shX + ca * 11 * s - sa * 3 * s * f * 0 + 0, shY + sa * 11 * s + 4 * s * up);
      if (this.weapon && this.weapon.def.twoHand) {
        set(HAND_B, shX + ca * 13 * s, shY + sa * 13 * s + 2 * s);
        set(ELB_B, shX + ca * 5 * s - 2 * s * f, shY + sa * 5 * s + 6 * s * up);
      } else {
        const swing = this.grounded ? Math.sin(this.walkPh) * Math.min(1, speed / SPEED) * 8 * s : Math.sin(this.idleT * 11) * 6 * s;
        set(ELB_B, shX - 4 * s * f + swing * 0.5, shY + 10 * s * up);
        set(HAND_B, shX - 3 * s * f + swing, shY + 19 * s * up - (this.grounded ? 0 : 10 * s * up));
      }
      // block pose: brace forward
      if (this.isBlocking && this.isBlocking(world.time)) {
        set(HAND_B, shX + ca * 16 * s, shY + sa * 16 * s - 4 * s);
      }
    }

    applyPose(ctrl) {
      if (ctrl <= 0.001) return;
      if (this.flipT > 0 && this.flipCenter) {
        const k = 1 - this.flipT / 0.46, a = BR.easeOutCubic(k) * Math.PI * 2 * this.flipDir;
        const ca = Math.cos(a), sa = Math.sin(a), cx = this.flipCenter.x, cy = this.flipCenter.y;
        for (const T of this.tgt) { const dx = T.x - cx, dy = T.y - cy; T.x = cx + dx * ca - dy * sa; T.y = cy + dx * sa + dy * ca; }
        ctrl = Math.max(ctrl, 1.6);
      }
      const pts = this.pts, T = this.tgt;
      const grounded = this.grounded;
      // in the air the pose may only change the body's shape: muscles can't push the centre of mass
      // (otherwise a limb pressed on a wall or a ledge corner holds the whole robot up = "stuck")
      let sm = 0, sx = 0, sy = 0, svx = 0, svy = 0;
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        let k = K[i] * ctrl;
        if (i === PELVIS) {
          // only vertical support on pelvis when standing
          if (!grounded) continue;
          const dy = T[i].y - p.y;
          p.y += dy * k; p.py += dy * k * (1 - WOBBLE);
          if (this.stanceX !== null && this.stanceX !== undefined) { const dx = this.stanceX - p.x; p.x += dx * k * 0.5; p.px += dx * k * 0.5; }
          continue;
        }
        if ((i === FOOT_B || i === FOOT_F || i === KNEE_B || i === KNEE_F) && !grounded) k *= 0.55;
        const dx = T[i].x - p.x, dy = T[i].y - p.y;
        p.x += dx * k; p.y += dy * k;
        p.px += dx * k * (1 - WOBBLE); p.py += dy * k * (1 - WOBBLE);
        if (!grounded) { const m = p.m; sx += m * dx * k; sy += m * dy * k; svx += m * dx * k * WOBBLE; svy += m * dy * k * WOBBLE; }
      }
      if (!grounded) {
        for (const p of pts) sm += p.m;
        const ox = sx / sm, oy = sy / sm, vx = svx / sm, vy = svy / sm;
        for (const p of pts) { p.x -= ox; p.y -= oy; p.px -= ox - vx; p.py -= oy - vy; }
      }
    }

    // ---------- drawing ----------
    draw(ctx, alpha) {
      const pts = this.pts, s = this.scale;
      const L = (i) => { const p = pts[i]; return { x: p.ox + (p.x - p.ox) * alpha, y: p.oy + (p.y - p.oy) * alpha }; };
      const q = pts.map((p, i) => L(i));
      this.rq = q;
      const metal = BR.paintFor ? BR.paintFor(this.loadout.paint, this) : { base: '#8e99ad', dark: '#4a5263', light: '#d5deec' };
      const eye = BR.eyeFor ? BR.eyeFor(this.loadout.eye) : '#22e5ff';
      const flash = this.flash > 0;
      const dead = !this.alive;
      const f = this.facing;
      // preview art style (?art=hand) swaps in the hand-drawn part painters
      const HA = BR.ART === 'hand' && BR.HandArt;
      const limb = HA ? HA.limb : limbStd, foot = HA ? HA.foot : footStd, hand = HA ? HA.hand : handStd, torso = HA ? HA.torso : torsoStd, head = HA ? HA.head : headStd;
      const AN = this.anim;
      if (AN && AN.ghosts.length && !dead) {
        ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = this.color;
        const chains = [[CHEST, ELB_B, HAND_B], [PELVIS, KNEE_B, FOOT_B], [PELVIS, KNEE_F, FOOT_F], [CHEST, ELB_F, HAND_F], [NECK, PELVIS]];
        for (const g of AN.ghosts) {
          if (g.a <= 0) continue; ctx.globalAlpha = g.a * 0.5;
          for (const ch of chains) { ctx.lineWidth = (ch.length === 2 ? 20 : 8) * s; ctx.beginPath(); ctx.moveTo(g.q[ch[0]].x, g.q[ch[0]].y); for (let i = 1; i < ch.length; i++) ctx.lineTo(g.q[ch[i]].x, g.q[ch[i]].y); ctx.stroke(); }
          ctx.fillStyle = this.color; ctx.beginPath(); ctx.arc(g.q[HEAD].x, g.q[HEAD].y, 11 * s, 0, 6.283); ctx.fill();
        }
        ctx.restore();
      }
      ctx.save();
      if (dead) ctx.globalAlpha = Math.max(0.35, 1 - this.deathT * 0.15);
      if (AN && !dead) {
        const still = this.grounded && Math.abs(q[PELVIS].x - (pts[PELVIS].ox)) < 0.6;
        const sq = AN.sq - (still ? Math.sin((this.idleT || 0) * 2.4) * 0.018 : 0);
        if (Math.abs(sq) > 0.003) {
          const g = this.gflipVis || 1, fy = g > 0 ? Math.max(q[FOOT_B].y, q[FOOT_F].y) : Math.min(q[FOOT_B].y, q[FOOT_F].y);
          const px = (q[FOOT_B].x + q[FOOT_F].x) / 2, py = this.grounded ? fy : q[PELVIS].y;
          ctx.translate(px, py); ctx.scale(1 + sq * 0.55, 1 - sq); ctx.translate(-px, -py);
        }
      }

      if (HA && HA.rim && !BR._rimPre) HA.rim(ctx, q, this, s);
      if (BR.drawCosmetics) { if (HA) ctx.filter = HA.INK_FILTER; BR.drawCosmetics(ctx, this, 'back', q); if (HA) ctx.filter = 'none'; }
      // back limbs
      limb(ctx, q[CHEST], q[ELB_B], q[HAND_B], 6.5 * s, metal, flash, 0.75);
      limb(ctx, q[PELVIS], q[KNEE_B], q[FOOT_B], 7.5 * s, metal, flash, 0.75);
      foot(ctx, q[KNEE_B], q[FOOT_B], 7 * s, metal, 0.75, f);
      // torso
      torso(ctx, q[NECK], q[CHEST], q[PELVIS], s, metal, flash, this.color, dead, this);
      if (BR.drawCosmetics) BR.drawCosmetics(ctx, this, 'body', q);
      // head
      head(ctx, q[NECK], q[HEAD], s * (this.headScale || 1), metal, flash, eye, dead, this);
      if (BR.drawCosmetics) BR.drawCosmetics(ctx, this, 'head', q);
      // front leg
      limb(ctx, q[PELVIS], q[KNEE_F], q[FOOT_F], 7.5 * s, metal, flash, 1);
      foot(ctx, q[KNEE_F], q[FOOT_F], 7 * s, metal, 1, f);
      // weapon + front arm
      if (this.weapon && this.alive && this.weapon.def.draw) {
        const h = q[HAND_F];
        ctx.save();
        ctx.translate(h.x, h.y);
        ctx.rotate(this.aimVis);
        if (Math.cos(this.aimVis) < 0) ctx.scale(1, -1);
        ctx.scale(s, s);
        // recoil: heavy guns slam back and tip up; dry fire rattles; a fresh pickup pops in
        const wd = this.weapon.def, kick = this.weapon.kickT ? this.weapon.kickT * (5 + Math.min(10, (wd.recoil || 0) / 45)) : 0;
        ctx.translate(-kick, 0);
        if (kick) ctx.rotate(-this.weapon.kickT * Math.min(0.35, 0.05 + (wd.recoil || 0) / 1400));
        if (this.weapon.emptyT > 0) ctx.rotate(Math.sin(this.weapon.emptyT * 40) * 0.12 * this.weapon.emptyT / 0.35);
        if (this.weapon.pickT > 0) { const pk = 1 + Math.sin(this.weapon.pickT / 0.35 * Math.PI) * 0.35; ctx.scale(pk, pk); }
        if (this.weapon.gold) { ctx.shadowColor = '#ffd700'; ctx.shadowBlur = 14; }
        this.weapon.def.draw(ctx, this.weapon, this);
        if (this.weapon.gold) { ctx.shadowBlur = 0; ctx.shadowColor = 'transparent'; }
        ctx.restore();
      }
      limb(ctx, q[CHEST], q[ELB_F], q[HAND_F], 6.5 * s, metal, flash, 1);
      hand(ctx, q[HAND_F], 4 * s, metal);
      if (BR.drawCosmetics) { if (HA) ctx.filter = HA.INK_FILTER; BR.drawCosmetics(ctx, this, 'front', q); if (HA) ctx.filter = 'none'; }

      // frozen ice block
      if (this.status.frozen > 0) {
        let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
        for (const p of q) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
        ctx.fillStyle = 'rgba(150,230,255,0.35)';
        ctx.strokeStyle = 'rgba(220,250,255,0.9)';
        ctx.lineWidth = 2;
        roundRect(ctx, x0 - 12, y0 - 12, x1 - x0 + 24, y1 - y0 + 24, 6);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.fillRect(x0 - 6, y0 - 6, 4, (y1 - y0) * 0.6);
      }
      ctx.restore();
    }
  }
  BR.Robot = Robot;
  BR.EMOTES = ['😂', '👋', '😎', '💀', '😡', '🤡'];

  // ---------- combat: block, shove, hits ----------
  BR.BLOCK = { DUR: 0.35, CD: 1.2, PERFECT: 0.12 };
  BR.SHOVE = { CD: 0.8, RANGE: 46, FORCE: 680, STAGGER: 0.5 };
  Robot.prototype.blockReady = -99;
  Robot.prototype.shoveReady = -99;
  Robot.prototype.tryBlock = function (now) {
    if (!this.alive || now < this.blockReady) return false;
    this.blockT = now;
    if (this.blink && this.worldRef) this.blinkTo(this.worldRef);
    this.blockReady = now + BR.BLOCK.DUR * (this.blockDurMul || 1) + BR.BLOCK.CD * (this.blockCdMul || 1);
    if (BR.Audio) BR.Audio.sfx('block', { vol: 0.5, x: this.pts[CHEST].x });
    return true;
  };
  // Blink Shield: hop a short way toward where you aim, stopping before walls
  Robot.prototype.blinkTo = function (world) {
    const c = this.center(), dx = Math.cos(this.aim) * this.blink, dy = Math.sin(this.aim) * this.blink;
    const hit = BR.P.raycast(c.x, c.y, c.x + dx, c.y + dy, world.rects || []);
    const t = hit ? Math.max(0, hit.t - 30 / this.blink) : 1;
    if (t < 0.15) return;
    let mx = dx * t, my = dy * t;
    const A = world.view || { x: 0, w: 1280 };
    const grounded = (k) => BR.P.raycast(c.x + dx * k, c.y + dy * k, c.x + dx * k, c.y + dy * k + 700, world.rects || [], { oneWay: true }) && c.x + dx * k > A.x + 20 && c.x + dx * k < A.x + A.w - 20;
    if (!grounded(t)) { let k = t; while (k > 0.15 && !grounded(k)) k -= 0.1; if (k <= 0.15) return; mx = dx * k; my = dy * k; }
    if (BR.Fx) BR.Fx.emit('energy', c.x, c.y, { n: 14, color: '#b46bff' });
    this.trailGhosts(0.15);
    for (const p of this.pts) { p.x += mx; p.y += my; p.px += mx; p.py += my; }
    if (BR.Fx) BR.Fx.emit('energy', c.x + mx, c.y + my, { n: 14, color: '#b46bff' });
    if (BR.Audio) BR.Audio.sfx('flip', { x: c.x, vol: 0.4 });
  };
  Robot.prototype.isBlocking = function (now) { return this.alive && now >= this.blockT && now - this.blockT < BR.BLOCK.DUR * (this.blockDurMul || 1); };
  // shield direction = aim direction (mouse for mouse players, facing + tilt on keyboard)
  Robot.prototype.shieldAng = function () { return Number.isFinite(this.aim) ? this.aim : (this.facing > 0 ? 0 : Math.PI); };
  BR.SHIELD_ARC = 1.25; // half-width of the arc that blocks, in radians (~72°)
  Robot.prototype.isPerfectBlock = function (now) { return this.isBlocking(now) && (this.mirror || now - this.blockT < BR.BLOCK.PERFECT); };
  Robot.prototype.blockCharge = function (now) { return this.blockReady <= now ? 1 : 1 - (this.blockReady - now) / (BR.BLOCK.DUR * (this.blockDurMul || 1) + BR.BLOCK.CD * (this.blockCdMul || 1)); };
  Robot.prototype.shoveCharge = function (now) { return this.shoveReady <= now ? 1 : 1 - (this.shoveReady - now) / (BR.SHOVE.CD * (this.shoveCdMul || 1)); };
  Robot.prototype.tryShove = function (world) {
    const now = world.time;
    if (!this.alive || now < this.shoveReady) return [];
    this.shoveReady = now + BR.SHOVE.CD * (this.shoveCdMul || 1);
    this.shoveT = now;
    if (this.anim) { this.anim.sq = -0.16; this.anim.sqv = 0; } this.trailGhosts(0.12);
    const c = this.center();
    const f = this.facing;
    const R = BR.SHOVE.RANGE * this.scale;
    const hit = [];
    for (const o of world.robots) {
      if (o === this || !o.alive) continue;
      const oc = o.center();
      const dx = oc.x - c.x, dy = oc.y - c.y;
      if (dx * f < -8 || Math.abs(dx) > R + 18 * o.scale || Math.abs(dy) > 50 * Math.max(this.scale, o.scale)) continue;
      hit.push(o);
      const F = BR.SHOVE.FORCE * (world.mods.shoveMul || 1) * (this.shoveMul || 1);
      o.applyImpulse(f * F, -F * 0.34, BR.PART.CHEST);
      o.stagger = Math.max(o.stagger, BR.SHOVE.STAGGER);
      o.trailGhosts(0.3);
      o.lastHitBy = this; o.lastHitT = now; o.lastShovedT = now; if (this.part) BR.pstat(this.part).shoves++;
      if (o.onShoved) o.onShoved(o, this);
    }
    // own body lunges a little
    for (const p of this.pts) BR.P.impulse(p, f * 120, 0);
    BR.P.impulse(this.pts[HAND_F], f * 500, 0); BR.P.impulse(this.pts[HAND_B], f * 500, 0);
    if (BR.Fx) {
      BR.Fx.emit('ring', c.x + f * 24, c.y, { size: 40, life: 0.2, color: '#9fe8ff' });
      if (hit.length) { BR.Fx.emit('ring', c.x + f * 34, c.y, { size: 84, life: 0.26, color: '#ffffff' }); BR.Fx.shake(0.25); BR.Fx.hitstop(40); BR.Fx.emit('spark', c.x + f * 30, c.y, { n: 8, angle: f > 0 ? 0 : Math.PI, spread: 0.8 }); }
    }
    if (BR.Audio) BR.Audio.sfx(hit.length ? 'shove' : 'whoosh', { vol: 0.7, x: c.x });
    if (world.stats && hit.length && !this.isBot) world.stats.shoves = (world.stats.shoves || 0) + hit.length;
    return hit;
  };

  // central damage resolution
  BR.resolveHit = (world, target, h) => {
    if (!target.alive) return 'immune';
    const src = h.src;
    if (src && src !== target && world.teams && src.team === target.team) return 'immune';
    if (target.invuln > 0) return 'immune';
    const now = world.time;
    let dmg = h.dmg || 0;
    const kind = h.kind || 'bullet';
    if (world.mods.oneShot && dmg > 0 && kind !== 'explosion') dmg = 999;
    if (target.isBlocking(now)) {
      if (kind === 'explosion') {
        dmg *= 0.5;
      } else {
        // only shots coming into the shield's arc
        const ix = h.ix || 0, iy = h.iy || 0, il = Math.hypot(ix, iy), sa = target.shieldAng();
        const fromFront = il < 1e-6 || (-ix * Math.cos(sa) - iy * Math.sin(sa)) / il > Math.cos(BR.SHIELD_ARC);
        if (fromFront) {
          const perfect = target.isPerfectBlock(now);
          if (BR.Fx) {
            const c = target.center();
            BR.Fx.emit('energy', c.x + Math.cos(target.shieldAng()) * 18, c.y + Math.sin(target.shieldAng()) * 18, { n: perfect ? 16 : 8, color: perfect ? '#f5c542' : '#22e5ff' });
            if (perfect) { BR.Fx.emit('text', c.x, c.y - 60 * target.scale, { text: 'PARRY!', color: '#f5c542', size: 28 }); BR.Fx.hitstop(60); BR.Fx.shake(0.2); }
          }
          if (BR.Audio) BR.Audio.sfx(perfect ? 'parry' : 'block', { x: target.center().x });
          target.applyImpulse((h.ix || 0) * 0.15, (h.iy || 0) * 0.15);
          target.lastBlockOk = now;
          if (perfect) { if (world.stats && !target.isBot) world.stats.parries = (world.stats.parries || 0) + 1; return 'reflected'; }
          return 'blocked';
        }
      }
    }
    if (h.part === HEAD && kind === 'bullet') dmg *= 1.5;
    if (target.status && target.status.shrink > 0) dmg *= 1.3; // shrunk robots are fragile
    dmg *= world.mods.dmgMul || 1;
    if (target.dmgTaken !== undefined) target.dmgTaken += dmg;
    target.damage(dmg, h.ix || 0, h.iy || 0, h.part, src);
    if (BR.Fx && dmg > 0) {
      const p = target.pts[h.part !== undefined ? h.part : CHEST];
      BR.Fx.emit('spark', p.x, p.y, { n: 4 + dmg / 6, angle: Math.atan2(h.iy || 0, h.ix || 1), spread: 0.9 });
      BR.Fx.emit('oil', p.x, p.y, { n: 2 + dmg / 10, angle: Math.atan2(h.iy || 0, h.ix || 1), spread: 0.7 });
      if (dmg >= 30) BR.Fx.hitstop(30);
    }
    if (BR.Audio && dmg > 0) BR.Audio.sfx('hit', { x: target.center().x, vol: 0.6 });
    return 'hit';
  };

  // death spectacle (oil, bolts, plates, maybe head pops off)
  BR.deathFx = (r, ix, iy, part) => {
    if (!BR.Fx) return;
    const c = r.center();
    BR.Fx.emit('oil', c.x, c.y, { n: 26 });
    BR.Fx.emit('bolt', c.x, c.y, { n: 9 });
    BR.Fx.emit('plate', c.x, c.y, { n: 6, color: r.metalBase || '#8e99ad' });
    BR.Fx.emit('plate', c.x, c.y, { n: 3, color: r.color });
    BR.Fx.emit('ring', c.x, c.y, { size: 70, life: 0.3, color: r.color });
    BR.Fx.emit('spark', c.x, c.y, { n: 24, speed: 1.3 });
    BR.Fx.emit('smoke', c.x, c.y, { n: 6 });
    BR.Fx.hitstop(70);
    BR.Fx.shake(0.45);
    if (part === HEAD || Math.random() < 0.4) {
      r.detachHead();
      BR.P.impulse(r.pts[HEAD], (ix || 0) * 0.6 + BR.rand(-200, 200), -BR.rand(400, 750));
      BR.Fx.emit('spark', r.pts[NECK].x, r.pts[NECK].y, { n: 14, angle: -Math.PI / 2, spread: 0.6, color: '#9fe8ff' });
    }
    if (BR.Audio) BR.Audio.sfx('death', { x: c.x });
  };

  // ---------- drawing helpers ----------
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  BR.roundRect = roundRect;

  function seg(ctx, a, b, w, color) {
    ctx.strokeStyle = color; ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  function shade(m, k) { return k >= 1 ? m.base : m.dark; }
  function limbStd(ctx, a, b, c, w, m, flash, depth) {
    ctx.lineCap = 'round';
    const base = flash ? '#ffffff' : depth < 1 ? m.dark : m.base;
    seg(ctx, a, b, w + 3, '#06080e');
    seg(ctx, b, c, w + 2.5, '#06080e');
    seg(ctx, a, b, w, base);
    seg(ctx, b, c, w * 0.9, base);
    // highlight stripe
    ctx.globalAlpha *= 0.55;
    seg(ctx, { x: a.x - 1, y: a.y - 1 }, { x: b.x - 1, y: b.y - 1 }, w * 0.28, m.light);
    seg(ctx, { x: b.x - 1, y: b.y - 1 }, { x: c.x - 1, y: c.y - 1 }, w * 0.25, m.light);
    ctx.globalAlpha /= 0.55;
    { const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1, nx = -dy / L * w * 0.55, ny = dx / L * w * 0.55;
      seg(ctx, { x: a.x + dx * 0.15 + nx, y: a.y + dy * 0.15 + ny }, { x: a.x + dx * 0.55 + nx, y: a.y + dy * 0.55 + ny }, Math.max(1.4, w * 0.3), '#06080e');
      seg(ctx, { x: a.x + dx * 0.55 + nx, y: a.y + dy * 0.55 + ny }, { x: a.x + dx * 0.85 + nx, y: a.y + dy * 0.85 + ny }, Math.max(0.8, w * 0.14), flash ? '#fff' : m.light); }
    // joint bolt
    ctx.fillStyle = '#06080e';
    ctx.beginPath(); ctx.arc(b.x, b.y, w * 0.62, 0, 6.283); ctx.fill();
    ctx.fillStyle = m.dark;
    ctx.beginPath(); ctx.arc(b.x, b.y, w * 0.45, 0, 6.283); ctx.fill();
    ctx.fillStyle = m.light;
    ctx.beginPath(); ctx.arc(b.x - w * 0.12, b.y - w * 0.12, w * 0.16, 0, 6.283); ctx.fill();
  }
  function footStd(ctx, knee, ft, w, m, depth, f) {
    const ang = Math.atan2(ft.y - knee.y, ft.x - knee.x) - Math.PI / 2;
    ctx.save();
    ctx.translate(ft.x, ft.y);
    ctx.rotate(ang * 0.3);
    ctx.fillStyle = '#06080e';
    roundRect(ctx, -w * 0.9 + f * w * 0.3, -w * 0.35, w * 1.8 + 1.5, w * 0.95, w * 0.3); ctx.fill();
    ctx.fillStyle = depth < 1 ? m.dark : m.base;
    roundRect(ctx, -w * 0.8 + f * w * 0.3, -w * 0.25, w * 1.6, w * 0.7, w * 0.25); ctx.fill();
    ctx.restore();
  }
  function handStd(ctx, h, r, m) {
    ctx.fillStyle = '#06080e'; ctx.beginPath(); ctx.arc(h.x, h.y, r + 1.4, 0, 6.283); ctx.fill();
    ctx.fillStyle = m.base; ctx.beginPath(); ctx.arc(h.x, h.y, r, 0, 6.283); ctx.fill();
  }
  function torsoStd(ctx, neck, chest, pel, s, m, flash, teamColor, dead, robot) {
    const ang = Math.atan2(pel.y - chest.y, pel.x - chest.x) - Math.PI / 2;
    const len = Math.hypot(pel.x - neck.x, pel.y - neck.y);
    ctx.save();
    ctx.translate(neck.x, neck.y);
    ctx.rotate(ang);
    const w = 22 * s;
    // outline + plates
    ctx.fillStyle = '#06080e';
    roundRect(ctx, -w / 2 - 1.5, -2, w + 3, len + 6, 6 * s); ctx.fill();
    const g = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
    g.addColorStop(0, flash ? '#fff' : m.dark);
    g.addColorStop(0.45, flash ? '#fff' : m.base);
    g.addColorStop(1, flash ? '#fff' : m.dark);
    ctx.fillStyle = g;
    roundRect(ctx, -w / 2, -0.5, w, len * 0.62, 5 * s); ctx.fill();
    ctx.fillStyle = flash ? '#fff' : m.dark;
    roundRect(ctx, -w / 2 + 2 * s, len * 0.6, w - 4 * s, len * 0.42, 4 * s); ctx.fill();
    // abdominal grooves
    ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 1.2;
    for (let i = 0; i < 2; i++) { const y = len * (0.72 + i * 0.12); ctx.beginPath(); ctx.moveTo(-w / 2 + 4 * s, y); ctx.lineTo(w / 2 - 4 * s, y); ctx.stroke(); }
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    for (let i = 0; i < 3; i++) roundRect(ctx, -w / 2 + 3 * s, len * (0.14 + i * 0.085), 4.5 * s, 1.4 * s, 0.6 * s), ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(w / 2 - 3.5 * s, len * 0.06); ctx.lineTo(w / 2 - 3.5 * s, len * 0.52); ctx.stroke();
    if (!flash) { ctx.save(); roundRect(ctx, -w / 2 + 2 * s, len * 0.92, w - 4 * s, 2.2 * s, 1 * s); ctx.clip(); ctx.fillStyle = '#f5c542'; ctx.fillRect(-w, len * 0.9, w * 2, 4 * s); ctx.fillStyle = '#111'; for (let x = -w / 2; x < w / 2; x += 3.2 * s) { ctx.beginPath(); ctx.moveTo(x, len * 0.92 + 2.2 * s); ctx.lineTo(x + 1.6 * s, len * 0.92); ctx.lineTo(x + 3 * s, len * 0.92); ctx.lineTo(x + 1.4 * s, len * 0.92 + 2.2 * s); ctx.fill(); } ctx.restore(); }
    // chest core light in team color
    const core = dead ? '#333' : teamColor;
    ctx.fillStyle = '#06080e';
    ctx.beginPath(); ctx.arc(0, len * 0.3, 5 * s, 0, 6.283); ctx.fill();
    ctx.fillStyle = core;
    ctx.globalAlpha *= dead ? 1 : 0.85 + Math.sin((robot.idleT || 0) * 5) * 0.15;
    ctx.beginPath(); ctx.arc(0, len * 0.3, 3.4 * s, 0, 6.283); ctx.fill();
    ctx.globalAlpha = 1 * (dead ? Math.max(0.35, 1 - robot.deathT * 0.15) : 1);
    // shoulder bolts
    ctx.fillStyle = m.light;
    ctx.beginPath(); ctx.arc(-w / 2 + 3.5 * s, 3.5 * s, 1.3 * s, 0, 6.283); ctx.arc(w / 2 - 3.5 * s, 3.5 * s, 1.3 * s, 0, 6.283); ctx.fill();
    // highlight edge
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    roundRect(ctx, -w / 2 + 2 * s, 1 * s, 3 * s, len * 0.5, 2 * s); ctx.fill();
    ctx.restore();
  }
  function headStd(ctx, neck, h, s, m, flash, eye, dead, robot) {
    let ang = Math.atan2(h.y - neck.y, h.x - neck.x) + Math.PI / 2;
    ctx.save();
    ctx.translate(h.x, h.y);
    ctx.rotate(ang);
    const f = robot.facing;
    const w = 22 * s, hh = 19 * s;
    // neck stub
    ctx.fillStyle = '#06080e';
    roundRect(ctx, -w / 2 - 1.5, -hh / 2 - 1.5, w + 3, hh + 3, 5 * s); ctx.fill();
    const g = ctx.createLinearGradient(0, -hh / 2, 0, hh / 2);
    g.addColorStop(0, flash ? '#fff' : m.light);
    g.addColorStop(0.35, flash ? '#fff' : m.base);
    g.addColorStop(1, flash ? '#fff' : m.dark);
    ctx.fillStyle = g;
    roundRect(ctx, -w / 2, -hh / 2, w, hh, 4.5 * s); ctx.fill();
    // ear bolts
    ctx.fillStyle = m.dark;
    ctx.fillRect(-w / 2 - 2.5 * s, -2 * s, 2.5 * s, 5 * s);
    ctx.fillRect(w / 2, -2 * s, 2.5 * s, 5 * s);
    // visor
    const vx = f * 2.5 * s;
    const ly = BR.clamp(robot.look || 0, -1, 1) * 2.2 * s; // eyes glance up/down with the aim
    ctx.fillStyle = '#05070c';
    roundRect(ctx, -w / 2 + 3 * s + vx, -hh / 2 + 5 * s, w - 6 * s, 7 * s, 3 * s); ctx.fill();
    if (!dead) {
      const glow = BR.Fx && BR.Fx.glowSprite ? BR.Fx.glowSprite(eye, 14) : null;
      if (glow) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha *= 0.55; ctx.drawImage(glow, vx + f * 3 * s - 14, -hh / 2 + 8.5 * s - 14 + ly); ctx.globalAlpha /= 0.55; ctx.globalCompositeOperation = 'source-over'; }
      ctx.fillStyle = eye;
      const blink = (robot.idleT % 4.2) < 0.12 ? 0.25 : 1;
      if (robot.status && robot.status.dance > 0) {
        ctx.fillRect(-w / 2 + 5 * s + vx, -hh / 2 + 7 * s, 4 * s, 3 * s);
        ctx.fillRect(w / 2 - 9 * s + vx, -hh / 2 + 7 * s, 4 * s, 3 * s);
      } else {
        roundRect(ctx, vx + f * 3 * s - 4.5 * s, -hh / 2 + 8.5 * s - 2 * s * blink + ly, 9 * s, 4 * s * blink, 1.5 * s); ctx.fill();
      }
    } else {
      ctx.strokeStyle = '#ff3b5c'; ctx.lineWidth = 1.5 * s;
      const cx = vx, cy = -hh / 2 + 8.5 * s;
      ctx.beginPath(); ctx.moveTo(cx - 3 * s, cy - 2 * s); ctx.lineTo(cx + 3 * s, cy + 2 * s); ctx.moveTo(cx + 3 * s, cy - 2 * s); ctx.lineTo(cx - 3 * s, cy + 2 * s); ctx.stroke();
    }
    if (!dead) { ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 0.9 * s; ctx.beginPath(); ctx.moveTo(-w / 2 + 5 * s + vx, -hh / 2 + 10.5 * s); ctx.lineTo(-w / 2 + 7.5 * s + vx, -hh / 2 + 6.2 * s); ctx.stroke(); }
    ctx.fillStyle = 'rgba(0,0,0,0.4)'; for (let i = 0; i < 2; i++) ctx.fillRect(-f * (w / 2 - 2.5 * s) - (f > 0 ? 0 : 3 * s), hh / 2 - 7 * s + i * 2 * s, 3 * s, 0.9 * s);
    ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(-w / 2 + 2 * s, -hh / 2 + 3 * s); ctx.lineTo(w / 2 - 2 * s, -hh / 2 + 3 * s); ctx.stroke();
    // mouth grille
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    for (let i = 0; i < 3; i++) ctx.fillRect(-4 * s + i * 3 * s + vx * 0.5, hh / 2 - 4.5 * s, 1.6 * s, 2.2 * s);
    // antenna
    if (!(robot.loadout && robot.loadout.head)) {
      ctx.strokeStyle = '#06080e'; ctx.lineWidth = 2.4 * s;
      const sw = Math.sin((robot.idleT || 0) * 6) * 2 * s;
      ctx.beginPath(); ctx.moveTo(-f * 5 * s, -hh / 2); ctx.quadraticCurveTo(-f * 6 * s, -hh / 2 - 5 * s, -f * 7 * s + sw, -hh / 2 - 9 * s); ctx.stroke();
      ctx.fillStyle = dead ? '#444' : robot.color;
      ctx.beginPath(); ctx.arc(-f * 7 * s + sw, -hh / 2 - 9 * s, 2.2 * s, 0, 6.283); ctx.fill();
    }
    ctx.restore();
  }

  BR.sanitizePoints = (robot) => {
    let fixed = false;
    const c = robot.pts[BR.PART.PELVIS];
    let cx = Number.isFinite(c.x) ? c.x : 640, cy = Number.isFinite(c.y) ? c.y : 300;
    for (const p of robot.pts) {
      const bad = !Number.isFinite(p.x) || !Number.isFinite(p.y) || !Number.isFinite(p.px) || !Number.isFinite(p.py);
      if (bad) { p.x = p.px = cx; p.y = p.py = cy; fixed = true; continue; }
      const vx = p.x - p.px, vy = p.y - p.py;
      const v = Math.hypot(vx, vy);
      const MAX = 60; // px per step (7200 px/s)
      if (v > MAX) { p.px = p.x - (vx / v) * MAX; p.py = p.y - (vy / v) * MAX; fixed = true; }
    }
    return fixed;
  };
})(globalThis.BR = globalThis.BR || {});


