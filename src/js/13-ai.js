// ---------- ai.js ----------
// ===== ai: bot brains (navigation, aiming, blocking, shoving) =====
(function (BR) {
  const P = BR.P;
  const DIFF = {
    easy: { err: 0.35, react: 0.55, block: 0.15, lead: 0.3, shove: 0.25, think: 0.22 },
    med: { err: 0.15, react: 0.3, block: 0.45, lead: 0.7, shove: 0.55, think: 0.14 },
    hard: { err: 0.05, react: 0.14, block: 0.8, lead: 1, shove: 0.85, think: 0.08 },
  };
  // gravity of lobbed projectiles (must match weapons.js spawn())
  const LOB_G = { grenade: 1700, cluster: 1700, mine: 1600, barrel: 1800, saw: 1600, disco: 900, nail: 300 };
  // launch angle that lands a projectile (speed v, gravity g) on a point dx,dy away (screen y down); low arc when possible
  function lobAngle(dx, dy, v, g) {
    const x = Math.abs(dx), Y = -dy, v2 = v * v;
    const disc = v2 * v2 - g * (g * x * x + 2 * Y * v2);
    const th = disc >= 0 ? Math.atan2(v2 - Math.sqrt(disc), g * x) : Math.PI / 4;
    return dx >= 0 ? -th : Math.PI + th;
  }
  BR.lobAngle = lobAngle;
  // every bot gets a personality, so a lobby feels like different people playing
  //  rusher: in your face, shoves a lot, hops around, moves straight on after a kill
  //  sniper: keeps its distance, backs off when hurt, stands around after a kill like it went AFK
  //  showoff: jumpy, and teabags whoever it just knocked out
  //  tactician: goes after the weakest robot, looks around before moving on
  const PERSONA = {
    rusher: { keep: 0.6, shove: 1.3, hop: 0.07, hesit: 0.0, grudge: 0.8 },
    sniper: { keep: 1.4, shove: 0.7, hop: 0.015, hesit: 0.06, grudge: 0.35, retreat: 45 },
    showoff: { keep: 0.9, shove: 1.0, hop: 0.1, hesit: 0.02, grudge: 0.6 },
    tactician: { keep: 1.0, shove: 1.0, hop: 0.03, hesit: 0.035, grudge: 0.45, weakest: true },
  };
  BR.BOT_PERSONAS = Object.keys(PERSONA);
  // how far a running double jump really carries at each height (measured from the robot physics: feet rise
  // vs distance covered while still above it). Above ~205 px nothing reaches. Bots plan with a margin.
  const REACH = [[0, 500], [40, 478], [80, 452], [120, 422], [160, 380], [180, 354], [200, 268], [206, 0]];
  BR.jumpReach = (rise) => { if (rise <= 0) return 640; for (let i = 1; i < REACH.length; i++) { const [r1, g1] = REACH[i], [r0, g0] = REACH[i - 1]; if (rise <= r1) return g0 + (g1 - g0) * (rise - r0) / (r1 - r0); } return 0; };
  const RANGE = { melee: 40, pistol: 320, auto: 360, shotgun: 150, precision: 620, explosive: 400, energy: 300, weird: 240 };

  class Bot {
    // quiet catch-up: a player who keeps losing faces slightly sloppier bots (a = 0..1)
    setAssist(a) { const b = DIFF[this.diff]; this.D = a > 0 ? Object.assign({}, b, { err: b.err + a * 0.12, react: b.react * (1 + a * 0.6), block: b.block * (1 - a * 0.45), shove: b.shove * (1 - a * 0.35) }) : b; }
    constructor(robot, diff) {
      this.r = robot;
      this.diff = DIFF[diff] ? diff : 'med';
      this.D = DIFF[this.diff];
      if (BR.assist) this.setAssist(BR.assist);
      this.t = Math.random() * 0.2;
      this.target = null;
      this.move = 0; this.jumpHold = 0; this.drop = false;
      this.errA = 0; this.errV = 0;
      this.losT = 0; this.stuckT = 0; this.lastX = robot.center().x;
      this.blockCool = 0; this.shoveWant = false; this.throwWant = false;
      this.wander = BR.rand(-1, 1);
      this.intent = BR.emptyIntent();
      this.pers = robot.persona || BR.BOT_PERSONAS[Math.floor(Math.random() * BR.BOT_PERSONAS.length)];
      this.Pp = PERSONA[this.pers];
      this.pause = BR.rand(0.5, 1.2); // nobody moves on the exact frame the round starts
      this.warm = BR.rand(1.0, 1.6);   // ...or shoots before they have looked around
      this.party = null; this.partied = new Set();
    }

    enemies(world) {
      const r = this.r;
      return world.robots.filter((o) => o !== r && o.alive && !(world.teams && o.team === r.team) && !(o.team === 'enemy' && r.team === 'enemy'));
    }

    think(dt, world) {
      const r = this.r, D = this.D;
      const it = this.intent;
      it.fire = false; it.block = false; it.shove = false; it.throw = false; it.drop = false; it.hasAim = true; it.aimTilt = 0;
      if (!r.alive) { it.move = 0; it.jump = false; return it; }
      if (this.celebrate(dt, world, it)) return it;
      this.pause -= dt;
      this.t -= dt;
      this.blockCool -= dt;
      const c = r.center();

      // ----- decide (throttled) -----
      if (this.t <= 0) {
        this.t = D.think * BR.rand(0.8, 1.2);
        this.plan(world, c);
      }
      // aim error random walk
      this.errV += (Math.random() - 0.5) * 6 * dt; this.errV *= 0.95;
      this.errA = BR.clamp(this.errA + this.errV * dt * 4, -D.err, D.err);

      // ----- aim & fire -----
      const tgt = this.target && this.target.alive ? this.target : null;
      const w = r.weapon;
      if (tgt) {
        const tc = tgt.center();
        const tv = P.vel(tgt.pts[2]);
        const def = w ? w.def : null;
        const sp = def && def.speed ? def.speed : 2000;
        const dist = Math.hypot(tc.x - c.x, tc.y - c.y);
        const lead = (dist / sp) * D.lead;
        let ax = tc.x + tv.x * lead, ay = tc.y + tv.y * lead * 0.5;
        const g = def && LOB_G[def.proj] ? LOB_G[def.proj] * (world.mods.gravScale || 1) * (world.mods.projGrav || 1) : 0;
        const want = (g ? lobAngle(ax - c.x, ay - c.y, sp, g) : Math.atan2(ay - c.y, ax - c.x)) + this.errA;
        if (this.aimTgt !== tgt || this.aimA === undefined) { this.aimA = this.aimA === undefined ? want : want + (Math.random() < 0.5 ? -1 : 1) * (0.1 + D.err); this.aimTgt = tgt; }
        { let d = want - this.aimA; d = Math.atan2(Math.sin(d), Math.cos(d)); this.aimA += d * Math.min(1, dt * (this.diff === 'hard' ? 18 : this.diff === 'med' ? 13 : 9)); }
        const base = this.aimA;
        it.aimX = c.x + Math.cos(base) * 200; it.aimY = c.y + Math.sin(base) * 200;
        // line of sight
        const los = !P.raycast(c.x, c.y - 10, tc.x, tc.y, world.rects);
        this.losT = los ? this.losT + dt : 0;
        this.noLosT = los ? 0 : (this.noLosT || 0) + dt;
        if (w && w.ammo > 0 && this.losT > D.react && (world.fightT || 0) > this.warm) {
          const range = def.beam ? (def.magnet ? 420 : 900) : def.proj === 'swing' ? def.range * 0.95 : def.proj === 'chain' ? 400 : def.proj === 'air' ? 260 : 1100;
          if (dist < range) {
            it.fire = true;
            if (def.burst || (!def.auto && !def.beam && !def.spinUp && !def.chargeTime)) it.fire = Math.random() < 0.6;
            if (def.proj === 'air' && dist > 230) it.fire = false;
          }
        }
        if (w && w.ammo <= 0 && dist < 420 && los) this.throwWant = true;
        if (this.throwWant) { it.throw = true; this.throwWant = false; }
      } else {
        it.aimX = c.x + r.facing * 200; it.aimY = c.y;
      }

      // ----- block incoming -----
      if (this.blockCool <= 0) {
        for (const p of world.projectiles) {
          if (p.owner === r || p.dead || !(p.type === 'bullet' || p.type === 'pellet' || p.type === 'rocket' || p.type === 'nail' || p.type === 'ice' || p.type === 'shrink' || p.type === 'flip' || p.type === 'disco' || p.type === 'thrown')) continue;
          const dx = c.x - p.x, dy = c.y - p.y; const d = Math.hypot(dx, dy);
          if (d > 140) continue;
          const sp = Math.hypot(p.vx, p.vy) || 1;
          if ((dx * p.vx + dy * p.vy) / (d * sp) > 0.85) {
            this.blockCool = 0.4;
            if (Math.random() < D.block) { it.block = true; it.aimX = p.x; it.aimY = p.y; }
            break;
          }
        }
      }
      if (this.shoveWant) { it.shove = true; this.shoveWant = false; }

      // ----- movement -----
      it.move = this.pause > 0 && r.grounded && !this.escape && !this.climb && this.groundBelow(world, c.x, c.y, 420) ? 0 : this.move;
      // walking into an obstacle and getting nowhere: hop over it
      if (it.move && r.grounded && Math.abs(P.vel(r.pts[2]).x) < 30) { this.stuckT = (this.stuckT || 0) + dt; if (this.stuckT > 0.3) { this.jumpHold = 0.32; this.wallHop = 0.9; this.stuckT = 0; } } else if (!it.move || !r.grounded) this.stuckT = 0;
      if (this.wallHop > 0) { this.wallHop -= dt; if (!r.grounded && !r.sliding && r.airJumps > 0 && P.vel(r.pts[2]).y > -120 && this.jumpHold <= 0) { this.jumpHold = 0.2; this.wallHop = 0; } }
      if (this.jumpHold > 0) { it.jump = this.jumpHold > 0.06; this.jumpHold -= dt; } else it.jump = false;
      it.drop = this.drop;
      // climbing onto a high platform: double-jump near the top of the arc and never drift under its edge
      if (this.climb) {
        const R = this.climb.rect; this.climb.t -= dt;
        if (this.climb.t <= 0 || R.off || (r.grounded && this.climb.t < 1.0)) this.climb = null;
        else if (!r.grounded) {
          const feet = Math.max(r.pts[9].y, r.pts[11].y), vy = P.vel(r.pts[2]).y;
          if (feet > R.y - 8) {
            if (vy > -170 && r.airJumps > 0 && this.jumpHold <= 0) this.jumpHold = 0.12;
            const edge = c.x < R.x + R.w / 2 ? R.x : R.x + R.w, side = c.x < R.x + R.w / 2 ? -1 : 1;
            const off = (c.x - edge) * side; // >0 outside the platform, <0 underneath it
            it.move = off < 26 ? side : off > 60 ? -side : 0;
          } else it.move = Math.sign(BR.clamp(c.x, R.x + 24, R.x + R.w - 24) - c.x) || 0;
        }
      }
      // stuck detection
      // judged by ground covered over 0.4 s: pressed against a wall the body jitters, so speed alone lies
      this.progT = (this.progT || 0) + dt;
      if (this.progT > 0.4) { if (this.move !== 0 && r.grounded && Math.abs(c.x - (this.progX === undefined ? c.x : this.progX)) < 10) { this.jumpHold = 0.32; this.wallHop = 0.9; } this.progX = c.x; this.progT = 0; }
      this.lastX = c.x;
      // air recovery: if the current arc lands on nothing, steer for the nearest reachable floor and
      // save the air jump for when it actually reaches (lifts are predicted where they will be)
      if (!r.grounded && !this.climb) {
        const v = P.vel(r.pts[2]), feet = Math.max(r.pts[9].y, r.pts[11].y), off = feet - c.y;
        if (!this.landsOn(world, c.x, feet, v.x, v.y)) {
          let n = null, bd = 1e9;
          for (const o of world.rects) {
            if (o.off || o.w < 40 || o.tramp || (o.sink && o.y > o.baseY + 30) || o.h > 300) continue;
            const T = 0.4, oy = o.y + (o.vy || 0) * T, ox = o.x + (o.vx || 0) * T;
            if (oy < feet - 170) continue; // too high to reach
            const px = BR.clamp(c.x, ox + 20, ox + o.w - 20), d = Math.abs(px - c.x) + Math.max(0, oy - feet) * 0.25;
            if (d < bd) { bd = d; n = { x: px, y: oy }; }
          }
          if (n) {
            this.move = Math.sign(n.x - c.x) || 0; it.move = this.move;
            if (r.airJumps > 0 && this.jumpHold <= 0 && v.y > -60 && (feet > n.y - 90 || Math.abs(n.x - c.x) > 160)) { this.jumpHold = 0.12; it.jump = false; }
          }
        }
      }
      return it;
    }

    jump() { if (this.jumpHold <= 0) this.jumpHold = 0.16; }

    // after a knockout (or when the round is won), react like a person would
    celebrate(dt, world, it) {
      const r = this.r, c = r.center();
      const foes = this.enemies(world);
      if (!this.party) {
        // spot a fresh knockout of ours
        const v = this.target;
        let body = v && !v.alive && v.lastHitBy === r && !this.partied.has(v) ? v : null;
        if (!body && !foes.length) for (const o of world.robots) if (o !== r && !o.alive && !this.partied.has(o) && o.lastHitBy === r) { body = o; break; }
        if (!body) return false;
        this.partied.add(body);
        const near = foes.some((o) => { const oc = o.center(); return Math.hypot(oc.x - c.x, oc.y - c.y) < 380; });
        if (near && this.pers !== 'showoff') return false;
        const p = this.pers;
        if (p === 'showoff') this.party = { kind: 'teabag', body, t: BR.rand(1.8, 2.8), ph: 0 };
        else if (p === 'sniper') this.party = { kind: 'afk', body, t: BR.rand(0.9, 1.7) };
        else if (p === 'tactician') this.party = { kind: 'look', body, t: BR.rand(0.6, 1.0), ph: 0 };
        else this.party = { kind: 'hop', body, t: 0.55 };
        if (!foes.length) this.party.t += 2.5; // round is ours: take a bit longer
        const EM = { showoff: 5, rusher: 4, sniper: 2, tactician: 3 }[p]; if (EM !== undefined && Math.random() < 0.7) { r.emoteI = EM; r.emoteT = 1.8; }
      }
      const P2 = this.party;
      P2.t -= dt;
      // somebody comes at us: snap out of it (the show-off keeps going a little longer)
      const threat = foes.some((o) => { const oc = o.center(); return Math.hypot(oc.x - c.x, oc.y - c.y) < (this.pers === 'showoff' ? 170 : 300); });
      if (P2.t <= 0 || threat) { if (threat) r.emoteT = Math.min(r.emoteT || 0, 0.2); this.party = null; this.t = 0; return false; }
      const bc = P2.body.center();
      it.move = 0; it.jump = false; it.drop = false; it.hasAim = true; it.aimX = bc.x; it.aimY = bc.y;
      if (P2.kind === 'teabag') {
        const dx = bc.x - c.x;
        if (Math.abs(dx) > 34 && this.groundBelow(world, c.x + Math.sign(dx) * 46, c.y, 420)) it.move = Math.sign(dx);
        else { P2.ph += dt; it.drop = (P2.ph % 0.34) < 0.17; }
      } else if (P2.kind === 'afk') {
        it.aimX = c.x + r.facing * 200; it.aimY = c.y + 30; // just stands there
      } else if (P2.kind === 'look') {
        P2.ph += dt; it.aimX = c.x + Math.cos(P2.ph * 3) * 200; it.aimY = c.y - 40;
      } else if (P2.kind === 'hop') {
        it.jump = r.grounded && P2.t > 0.25;
      }
      return true;
    }
    // ballistic check: does the current arc touch down on a platform within ~1.3 s?
    landsOn(world, x, y, vx, vy) {
      const g = 2000 * ((world.mods && world.mods.gravScale) || 1), dt = 0.04;
      for (let t = 0; t < 1.3; t += dt) {
        const nx = x + vx * dt, nvy = vy + g * dt, ny = y + nvy * dt;
        for (const o of world.rects) {
          if (o.off) continue;
          const oy = o.y + (o.vy || 0) * t, ox = o.x + (o.vx || 0) * t;
          if (y <= oy + 4 && ny >= oy && nx > ox - 4 && nx < ox + o.w + 4) return o;
        }
        x = nx; y = ny; vy = nvy;
        if (y > 900) return null;
      }
      return true; // still in the air after 1.3 s (high arc): not a pit yet
    }

    groundBelow(world, x, y, depth) {
      if (world.lavaY && y + depth > world.lavaY) depth = Math.max(0, world.lavaY - y);
      return !!P.raycast(x, y, x, y + depth, world.rects, { oneWay: true });
    }
    nearestRect(world, c) {
      let best = null, bd = 1e9;
      for (const R of world.rects) {
        if (R.off || R.crusher || R.w < 40) continue;
        const cx = BR.clamp(c.x, R.x, R.x + R.w), d = Math.hypot(cx - c.x, R.y - c.y) + (R.y < c.y - 220 ? 400 : 0);
        if (d < bd) { bd = d; best = R; }
      }
      return best;
    }
    rectUnder(world, x, y) {
      const h = P.raycast(x, y, x, y + 900, world.rects, { oneWay: true });
      return h ? h.rect : null;
    }

    plan(world, c) {
      const r = this.r, D = this.D;
      const foes = this.enemies(world);
      // target: nearest enemy, sticky
      if (!this.target || !this.target.alive || Math.random() < 0.1) {
        let best = null, bd = 1e9;
        for (const o of foes) { const oc = o.center(); let d = Math.hypot(oc.x - c.x, oc.y - c.y) * (o.isBot || (world.fightT || 0) < 4 ? 1.15 : 1); let chased = 0; for (const q of world.robots) if (q !== r && q.alive && q.brain && q.brain.target === o) chased++; d *= world.teams ? 1 / (1 + chased * 0.4) : 1 + chased * 0.35; if (this.Pp.weakest) d *= 0.5 + (o.hp || 100) / (o.maxHp || 100); if (d < bd) { bd = d; best = o; } }
        this.target = best;
      }
      // whoever just hit us gets our attention (some hold a grudge more than others)
      const hb = r.lastHitBy;
      if (hb && hb !== this.target && hb.alive && foes.includes(hb) && world.time - r.lastHitT < 2.5 && Math.random() < this.Pp.grudge * 0.5) this.target = hb;
      // a moment's hesitation now and then
      if (this.pause <= 0 && Math.random() < this.Pp.hesit) this.pause = BR.rand(0.2, 0.55);
      // goal
      let goal = null, keep = 0, flee = false;
      this.brawl = false;
      const custom = world.botGoal ? world.botGoal(r, this) : null;
      const w = r.weapon;
      if (custom) { goal = custom; flee = !!custom.flee; keep = custom.keep || 0; }
      else if ((!w || w.ammo <= 0) && world.crates.some((cr) => !((this.skipCr && this.skipCr.get(cr)) > world.time))) {
        let best = null, bd = 1e9;
        const sk = this.skipCr || (this.skipCr = new Map());
        for (const cr of world.crates) { if ((sk.get(cr) || 0) > world.time) continue; const d = (Math.abs(cr.x - c.x) + Math.abs(cr.y - c.y) * 0.6) - BR.weaponValue(cr.id) * 0.8 - (cr.gold ? 150 : 0); if (d < bd) { bd = d; best = cr; } }
        goal = { x: best.x, y: best.y, crate: best };
      } else if (w && world.crates.length && BR.weaponValue(w.def.id) < 90 && world.crates.some((cr) => cr.landed && BR.weaponValue(cr.id) > BR.weaponValue(w.def.id) * 2.2 && Math.abs(cr.x - c.x) + Math.abs(cr.y - c.y) < 380)) {
        // holding junk and something much better landed close by: grab it
        const cr = world.crates.find((q) => q.landed && BR.weaponValue(q.id) > BR.weaponValue(w.def.id) * 2.2 && Math.abs(q.x - c.x) + Math.abs(q.y - c.y) < 380);
        goal = { x: cr.x, y: cr.y };
      } else if (this.target) {
        const tc = this.target.center();
        goal = { x: tc.x, y: tc.y };
        keep = w ? (w.def.magnet ? 55 : RANGE[w.def.cls]) * BR.rand(0.75, 1.1) : 30; // magnet only bites up close
        if (w && !w.def.magnet && w.def.cls !== 'melee') keep *= this.Pp.keep * (this.Pp.retreat && (r.hp || 100) < this.Pp.retreat ? 1.5 : 1);
        // can't see them from here (a wall or chimney in the way): stop holding range and go around
        if ((this.noLosT || 0) > 1.2) keep = 0;
        // empty-handed with no crate to run for: brawl an unarmed foe, but keep moving against a gun
        if (!w || w.ammo <= 0) {
          const tw = this.target.weapon, armed = tw && tw.ammo > 0;
          this.brawl = !armed;
          if (armed) { keep = 0; const side = Math.sign(c.x - tc.x) || 1; goal = { x: tc.x + side * (240 + this.wander * 60), y: tc.y }; if (Math.random() < 0.18) this.jump(); }
        } else this.brawl = false;
        // lobbed weapons: stay inside the distance the shot can actually reach
        if (w && LOB_G[w.def.proj] && w.def.speed) keep = Math.min(keep, (w.def.speed * w.def.speed) / LOB_G[w.def.proj] * 0.7);
        // a helpless target (frozen, dancing, pinned) is an opening: close in and shove
        const ts = this.target.status || {};
        if ((ts.frozen > 0 || ts.dance > 0 || ts.pinned > 0.2) && Math.hypot(tc.x - c.x, tc.y - c.y) < 420) { keep = 0; this.punish = true; } else this.punish = false;
      } else {
        goal = { x: 640 + this.wander * 300, y: 400 };
      }

      this.lastGoal = goal;
      // hazards: crushers / lasers / sinking / lava
      let danger = 0;
      for (const R of world.rects) {
        if (R.crusher && (R.warn || R.dy > 0.3) && c.x > R.x - 30 && c.x < R.x + R.w + 30 && c.y > R.y) danger = c.x < R.x + R.w / 2 ? -1 : 1;
        if (((R.sink && R.y > R.baseY + 35) || (R.crumble && R.cT > 0.2)) && r.groundRect === R && !this.escape) {
          // pick the nearest other safe platform and run for it
          let best = null, bd = 1e9;
          for (const o of world.rects) { if (o === R || o.off || o.w < 40 || o.tramp || (o.sink && o.y > o.baseY + 20) || (o.crumble && o.cT > 0)) continue; const d = Math.abs(o.x + o.w / 2 - c.x) + Math.abs(o.y - c.y); if (d < bd && o.y < R.y + 40) { bd = d; best = o; } }
          if (best) this.escape = { rect: best, t: 1.6 };
        }
      }
      const lavaY = world.mods && world.mods.lavaY;
      if (lavaY && c.y > lavaY - 150 && !this.escape) {
        let best = null, bd = 1e9;
        for (const o of world.rects) { if (o.off || o.w < 40 || o.y > lavaY - 170 || o.crusher) continue; const d = Math.abs(o.x + o.w / 2 - c.x) + Math.abs(o.y - c.y) * 0.7; if (d < bd) { bd = d; best = o; } }
        if (best) this.escape = { rect: best, t: 1.8 };
      }
      if (this.escape) {
        this.escape.t -= D.think;
        if (this.escape.t <= 0 || r.groundRect === this.escape.rect) this.escape = null;
        else { const E = this.escape.rect; goal = { x: E.x + E.w / 2, y: E.y - 40 }; keep = 0; flee = false; }
      }
      for (const h of world.hazards) {
        if (h.type !== 'laser' || !(h.warn || h.active)) continue;
        if (h.x0 === h.x1 && Math.abs(c.x - h.x0) < 50) danger = c.x < h.x0 ? -1 : 1;
        if (h.y0 === h.y1 && c.y > h.y0 - 70 && c.y < h.y0 + 45) {
          if (!this.escape) {
            let best = null, bd = 1e9;
            for (const o of world.rects) { if (o.off || o.w < 40 || o.y > h.y0 - 60) continue; const d = Math.abs(o.x + o.w / 2 - c.x) + (h.y0 - o.y); if (d < bd) { bd = d; best = o; } }
            if (best) this.escape = { rect: best, t: 1.8 };
          }
          if (h.untilOn !== undefined && h.untilOn < 0.22) this.jump();
        }
      }

      // navigation: pick next rect toward goal
      // mid-jump, plan from the platform we jumped off (what happens to be under us halfway through a leap
      // flips the route and made bots turn back in the air) until we drop below it
      if (r.groundRect) { this.lastGround = r.groundRect; this.lastGroundT = world.time; }
      const LG = this.lastGround, airFrom = !r.grounded && LG && !LG.off && c.y < LG.y + 40 && world.time - (this.lastGroundT || 0) < 1.4 ? LG : null;
      const myRect = r.groundRect || airFrom || this.rectUnder(world, c.x, c.y);
      const goalRect = this.rectUnder(world, goal.x, goal.y - 30);
      let tx = goal.x;
      let wantJump = false, hold = false;
      this.routeNext = null;
      if (myRect && goalRect && myRect !== goalRect && !flee) {
        const rt = this.route(world, myRect, goalRect);
        // no way up there from here: forget that crate for a while instead of jumping at it forever
        if (!rt && goal.crate && goalRect.y < myRect.y - 30) (this.skipCr || (this.skipCr = new Map())).set(goal.crate, world.time + 5);
        const next = rt || goalRect;
        if (next !== myRect) {
          const nx = BR.clamp(c.x, next.x + 20, next.x + next.w - 20);
          tx = nx; this.routeNext = next; this.routeNx = nx;
          const rise = myRect.y - next.y;
          if (rise > 30) {
            // go near the gap, then jump
            if (Math.abs(nx - c.x) < 170 || (c.x > next.x - 40 && c.x < next.x + next.w + 40)) wantJump = true;
            if (wantJump && rise > 110 && r.grounded && !(Math.abs(next.vx || 0) + Math.abs(next.vy || 0) > 20)) this.climb = { rect: next, t: 1.6 };
          } else if (rise < -30) {
            // below: drop through if overlapping one-way, else walk off
            if (myRect.oneWay && c.x > next.x && c.x < next.x + next.w) this.drop = true;
          } else if (Math.abs(nx - c.x) < 200 && (next.x > myRect.x + myRect.w || next.x + next.w < myRect.x)) wantJump = true;
          // moving platform: judge the jump by where it will be when we land, otherwise wait at the edge
          if (Math.abs(next.vx || 0) + Math.abs(next.vy || 0) > 20) {
            const T = 0.45, Nx = next.x + (next.vx || 0) * T, Ny = next.y + (next.vy || 0) * T;
            const px = BR.clamp(c.x, Nx + 40, Nx + next.w - 40), prise = myRect.y - Ny;
            const ok = prise < 210 && prise > -300 && Math.abs(px - c.x) < 140 && !((next.vy || 0) > 40 && prise > 50) && px > Nx + 30 && px < Nx + next.w - 30;
            if (!ok) { wantJump = false; hold = true; }
          }
        }
      }
      this.drop = this.drop && !!myRect && !!myRect.oneWay;
      if (!(myRect && goalRect && goalRect.y > myRect.y + 30 && myRect.oneWay)) this.drop = false;

      // horizontal decision
      const dx = tx - c.x;
      let move = 0;
      if (flee) move = -Math.sign(dx) || 1;
      else if (keep > 0 && Math.abs(goal.y - c.y) < 120 && tx === goal.x) {
        const d = Math.abs(dx);
        if (d > keep) move = Math.sign(dx);
        else if (d < keep * 0.5) move = -Math.sign(dx);
        else move = Math.random() < 0.3 ? (Math.random() < 0.5 ? -1 : 1) : 0;
      } else move = Math.abs(dx) > 14 ? Math.sign(dx) : 0;
      if (danger) move = -danger;
      // edge safety: don't walk into a pit unless the route wants a jump
      if (move && r.grounded) {
        const ahead = c.x + move * 46;
        if (!this.groundBelow(world, ahead, c.y, 420)) {
          const tgtBelow = goal.y > c.y + 40 && this.groundBelow(world, ahead + move * 60, c.y, 700);
          // the route goes on across this gap: jump it rather than freeze at the edge
          const routeJump = this.routeNext && !flee && Math.sign(this.routeNx - c.x) === move && Math.abs(this.routeNx - c.x) < 300;
          if ((wantJump || tgtBelow || routeJump) && !hold) { if (wantJump || routeJump) this.jump(); }
          else move = flee ? 0 : 0;
        }
      }
      if (wantJump && r.grounded) this.jump();
      if (!r.grounded && r.sliding && !r.ledge && !(this.wallHop > 0) && goal.y < c.y - 50 && Math.random() < 0.6) this.jump();
      // double jump at apex while still below target
      if (!r.grounded && r.airJumps > 0 && P.vel(r.pts[2]).y > -80 && goal.y < c.y - 60 && Math.random() < 0.7) this.jump();
      // restless ones hop around in a fight (only where there is floor to land on)
      if (this.target && r.grounded && !danger && !this.escape && Math.random() < this.Pp.hop && this.groundBelow(world, c.x + move * 80, c.y, 420) && this.groundBelow(world, c.x - 70, c.y, 420) && this.groundBelow(world, c.x + 70, c.y, 420)) this.jump();
      this.move = move;

      // unarmed brawler: rush in and swing every time the shove is ready, hopping to stay unpredictable
      if (this.brawl && this.target && this.target.alive && !this.escape && !danger) {
        const tc = this.target.center(), dx2 = tc.x - c.x;
        if (Math.abs(dx2) > 30 && (!r.grounded || this.groundBelow(world, c.x + Math.sign(dx2) * 46, c.y, 420))) this.move = Math.sign(dx2);
        if (Math.abs(dx2) < 62 && Math.abs(tc.y - c.y) < 60 && (r.shoveReady || 0) <= world.time) { this.shoveWant = true; this.move = Math.sign(dx2) || 1; }
        else if (r.grounded && Math.abs(dx2) < 160 && Math.random() < 0.12) this.jump();
      }
      // shove: enemy close & near an edge, or no weapon
      for (const o of foes) {
        const oc = o.center();
        if (Math.abs(oc.x - c.x) < 55 && Math.abs(oc.y - c.y) < 50) {
          const dir = Math.sign(oc.x - c.x) || 1;
          const edge = !this.groundBelow(world, oc.x + dir * 90, oc.y, 300);
          if ((edge || !w || this.punish || custom && custom.shove) && Math.random() < D.shove * this.Pp.shove) { this.shoveWant = true; this.move = dir; }
          else if (Math.random() < D.shove * 0.25 * this.Pp.shove) this.shoveWant = true;
        }
      }
    }

    // BFS over rect tops
    route(world, from, to) {
      const nodes = world.rects.filter((R) => !R.off && !R.crusher && R.w >= 40 && !R.style?.startsWith?.('pipe') && R.style !== 'fan');
      const reach = (A, B) => {
        const gap = Math.max(0, Math.max(A.x, B.x) - Math.min(A.x + A.w, B.x + B.w));
        const rise = A.y - B.y;
        if (rise > 0) return rise <= 196 && gap <= BR.jumpReach(rise) * 0.62;
        if (rise < 0) return gap <= 380;
        return gap <= 300;
      };
      const prev = new Map([[from, null]]);
      const q = [from];
      while (q.length) {
        const n = q.shift();
        if (n === to) break;
        for (const m of nodes) if (!prev.has(m) && m !== n && reach(n, m)) { prev.set(m, n); q.push(m); }
      }
      if (!prev.has(to)) return null;
      let cur = to;
      while (prev.get(cur) && prev.get(cur) !== from) cur = prev.get(cur);
      return cur;
    }
  }
  BR.Bot = Bot;
})(globalThis.BR = globalThis.BR || {});


