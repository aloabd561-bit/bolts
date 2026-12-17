// ---------- game.js ----------
// ===== game: loop, camera, rendering, scene control =====
(function (BR) {
  const STEP = (BR.P && BR.P.STEP) || 1 / 120;

  // ---------- auto quality ----------
  BR.workFps = (ms) => Math.min(1000, Math.round(1000 / Math.max(ms, 1)));
  const LEVELS = ['low', 'med', 'high'];
  BR.QualityGovernor = class {
    constructor(level) { this.level = level; this.bad = 0; }
    // feed an fps estimate every dt seconds; returns a new (lower) level or null
    sample(fps, dt) {
      if (fps >= 50) { this.bad = 0; return null; }
      this.bad += dt;
      const i = LEVELS.indexOf(this.level);
      if (this.bad >= 3 && i > 0) { this.bad = 0; this.level = LEVELS[i - 1]; return this.level; }
      return null;
    }
  };

  // ---------- camera ----------
  const Camera = (BR.Camera = {
    x: 640, y: 360, zoom: 1, tx: 640, ty: 360, tz: 1, punch: 0,
    reset(x = 640, y = 360, z = 1) { this.x = this.tx = x; this.y = this.ty = y; this.zoom = this.tz = z; },
    update(dt, world) {
      const VA = world.view || { x: 0, y: 0, w: 1280, h: 720 };
      const live = world.robots.filter((r) => { if (r.alive) return true; if (r.deathT >= 1.2) return false; const c = r.center(); return c.x > VA.x - 80 && c.x < VA.x + VA.w + 80 && c.y > VA.y - 120 && c.y < VA.y + VA.h + 60; });
      if (live.length && !this.locked) {
        let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
        for (const r of live) { const c = r.center(); x0 = Math.min(x0, c.x); y0 = Math.min(y0, c.y); x1 = Math.max(x1, c.x); y1 = Math.max(y1, c.y); }
        const A = world.view || { x: 0, y: 0, w: 1280, h: 720 };
        x0 = Math.max(x0, A.x - 150); x1 = Math.min(x1, A.x + A.w + 150); y0 = Math.max(y0, A.y - 200); y1 = Math.min(y1, A.y + A.h + 120);
        const w = x1 - x0 + 440, h = y1 - y0 + 320;
        this.tz = BR.clamp(Math.min(1280 / w, 720 / h), 0.8, 1.4);
        this.tx = (x0 + x1) / 2; this.ty = (y0 + y1) / 2 - 20;
        // keep inside arena view
        const hw = 640 / this.tz, hh = 360 / this.tz;
        this.tx = BR.clamp(this.tx, A.x + hw - 160, A.x + A.w - hw + 160);
        this.ty = BR.clamp(this.ty, A.y + hh - 160, A.y + A.h - hh + 100);
      }
      if (this.focus) { this.tx = this.focus.x; this.ty = this.focus.y; this.tz = this.focus.z; }
      const k = 1 - Math.pow(0.0015, dt);
      this.x += (this.tx - this.x) * k; this.y += (this.ty - this.y) * k;
      this.zoom += (this.tz - this.zoom) * (1 - Math.pow(0.004, dt));
      this.punch *= Math.pow(0.002, dt);
    },
    apply(ctx) {
      const sh = BR.Fx ? BR.Fx.shakeOffset() : { x: 0, y: 0, rot: 0 };
      const z = this.zoom * (1 + this.punch);
      ctx.translate(640, 360);
      ctx.rotate(sh.rot);
      ctx.scale(z, z);
      ctx.translate(-this.x + sh.x, -this.y + sh.y);
    },
    toWorld(sx, sy) { return { x: (sx - 640) / this.zoom + this.x, y: (sy - 360) / this.zoom + this.y }; },
    toScreen(wx, wy) { return { x: (wx - this.x) * this.zoom + 640, y: (wy - this.y) * this.zoom + 360 }; },
  });

  const Game = (BR.Game = {
    canvas: null, ctx: null, scale: 1, dpr: 1, world: null, players: [], scene: null,
    acc: 0, last: 0, fps: 60, fpsAcc: 0, fpsN: 0, paused: false, debug: false, frame: 0,

    boot() {
      this.canvas = document.getElementById('game');
      this.ctx = this.canvas.getContext('2d', { alpha: false });
      this.stage = document.getElementById('stage');
      this.debug = /debug/.test(location.search);
      this.save = BR.loadSave();
      BR.save = this.save;
      const toLogical = (cx, cy) => ({ x: (cx - this.offX) / this.scale, y: (cy - this.offY) / this.scale });
      BR.Input.attach(window, toLogical);
      BR.Input.onBlur = () => { if (this.scene && this.scene.onBlur) this.scene.onBlur(); };
      window.addEventListener('resize', () => this.resize());
      this.resize();
      if (BR.Fx) BR.Fx.init(this.save.settings.quality);
      if (BR.UI && BR.UI.init) BR.UI.init(this);
      else this.startSandbox();
      requestAnimationFrame((t) => { this.last = t; this.loop(t); });
    },

    resize() {
      const w = window.innerWidth, h = window.innerHeight;
      const fit = BR.UI && BR.UI.fitViewport ? BR.UI.fitViewport(w, h) : (() => { const s = Math.min(w / 1280, h / 720); return { scale: s, offX: (w - 1280 * s) / 2, offY: (h - 720 * s) / 2 }; })();
      this.scale = fit.scale; this.offX = fit.offX; this.offY = fit.offY;
      this.stage.style.transform = `translate(${fit.offX}px, ${fit.offY}px) scale(${fit.scale})`;
      this.setResolution();
    },
    setResolution() {
      const q = this.save ? this.save.settings.quality : 'high';
      const dprCap = q === 'low' ? 1 : q === 'med' ? 1.5 : 2;
      this.dpr = Math.min(dprCap, (window.devicePixelRatio || 1) * this.scale);
      this.canvas.width = Math.round(1280 * this.dpr);
      this.canvas.height = Math.round(720 * this.dpr);
    },

    setScene(scene) {
      if (this.scene && this.scene.exit) this.scene.exit();
      this.scene = scene;
      this.acc = 0;
      if (scene.enter) scene.enter();
    },

    // simple sandbox used before menus exist and by ?debug
    startSandbox(arenaIdx) {
      this.arenaIdx = arenaIdx === undefined ? this.arenaIdx || 7 : arenaIdx;
      const world = BR.makeWorld([]);
      BR.Arena.load(BR.ARENAS[this.arenaIdx], world);
      BR.Fx.world = world; BR.Fx.clear();
      const sp = world.spawns;
      const r = new BR.Robot({ id: 1, slot: 0, x: sp[0].x, y: sp[0].y, loadout: this.save.equipped[0] });
      world.robots.push(r);
      const dummies = [new BR.Robot({ id: 2, slot: 1, x: sp[1].x, y: sp[1].y, isBot: true, loadout: BR.defaultLoadout(1) })];
      world.robots.push(...dummies);
      if (BR.Bot) for (const d of dummies) d.brain = new BR.Bot(d, 'med');
      this.world = world;
      this.players = [{ robot: r, scheme: 'solo' }];
      BR.Camera.reset(); BR.Camera.locked = false;
      BR.Crates.reset(world);
      this.setScene({
        live: true,
        update: (dt) => {
          BR.Arena.update(dt, world);
          const intent = this.playerIntent(this.players[0]);
          r.update(dt, intent, world);
          for (const d of dummies) d.update(dt, d.brain && this.debugBots ? d.brain.think(dt, world) : BR.emptyIntent(), world);
          if (BR.Combat) BR.Combat.step(dt, world);
          world.time += dt;
        },
        frame: () => {
          const I = BR.Input;
          if (I.pressed('KeyN')) this.startSandbox((this.arenaIdx + 1) % BR.ARENAS.length);
          if (I.pressed('KeyB')) this.debugBots = !this.debugBots;
          if (I.pressed('KeyK')) r.applyImpulse(BR.rand(-900, 900), BR.rand(-900, -300), BR.randi(0, 11));
          if (I.pressed('KeyE')) { const m = BR.Camera.toWorld(I.mouse.x, I.mouse.y); BR.Fx.explosion(m.x, m.y, 90); BR.Fx.emit('oil', m.x, m.y, { n: 20 }); }
          if (I.pressed('KeyR') && !r.alive) this.startSandbox();
          if (I.pressed('BracketRight') || I.pressed('BracketLeft')) {
            this.wIdx = ((this.wIdx || 0) + (I.pressed('BracketRight') ? 1 : -1) + BR.WEAPONS.length) % BR.WEAPONS.length;
            BR.giveWeapon(r, BR.WEAPONS[this.wIdx].id);
          }
        },
      });
    },

    playerIntent(pl) {
      const raw = BR.readRaw(pl.scheme, this.save.settings.binds);
      // a gamepad (pad 1 for player 1 / solo, pad 2 for player 2) adds to the keyboard
      const pad = BR.readPad ? BR.readPad(pl.scheme === 'p2' ? 1 : 0) : null;
      if (pad) for (const k of ['left', 'right', 'up', 'down', 'fire', 'block', 'shove', 'throw', 'emote']) raw[k] = raw[k] || pad[k];
      const intent = BR.mapIntent(raw, 'kb');
      if (pl.robot && pl.robot.alive && this.world) {
        // keyboard aim assist: snap toward nearest enemy within ±30° of the facing/tilt direction
        const r = pl.robot, world = this.world;
        const face = intent.move || r.facing;
        const base = (face > 0 ? 0 : Math.PI) + intent.aimTilt * (Math.PI / 4) * face;
        const c = r.center();
        let best = null, bd = 820;
        for (const o of world.robots) {
          if (o === r || !o.alive || (world.teams && o.team === r.team)) continue;
          const oc = o.center();
          const d = Math.hypot(oc.x - c.x, oc.y - c.y);
          const da = Math.abs(BR.angleLerp(0, Math.atan2(oc.y - c.y, oc.x - c.x) - base, 1));
          if (d < bd && da < Math.PI / 6 && !BR.P.raycast(c.x, c.y, oc.x, oc.y, world.rects)) { bd = d; best = oc; }
        }
        if (best) { intent.hasAim = true; intent.aimX = best.x; intent.aimY = best.y; }
      }
      // touch aim stick (offline only: online aim must come from the shared keys)
      if (BR.Touch && BR.Touch.aim && pl.robot && (pl.scheme === 'p1' || pl.scheme === 'solo') && !(BR.Net && BR.Net.lockActive && BR.Net.lockActive())) { const c = pl.robot.center(); intent.hasAim = true; intent.aimX = c.x + BR.Touch.aim.x * 300; intent.aimY = c.y + BR.Touch.aim.y * 300; }
      if ((pl.scheme === 'solo' || pad) && pl.robot && !(BR.Net && BR.Net.lockActive && BR.Net.lockActive())) {
        const W = this.emoteWheel || (this.emoteWheel = { held: false, t: 0, sel: -1 }), N = BR.EMOTES.length;
        if (intent.emote) {
          if (!W.held || W.robot !== pl.robot) { W.held = true; W.t = 0; W.ox = BR.Input.mouse.x; W.oy = BR.Input.mouse.y; W.sel = -1; }
          W.t += 1 / 60; W.robot = pl.robot; intent.emote = false;
          let dx = BR.Input.mouse.x - W.ox, dy = BR.Input.mouse.y - W.oy;
          // a gamepad stick or the touch aim stick picks the emote too
          const stk = pad && pad.aim && Math.hypot(pad.aim.x, pad.aim.y) > 0.4 ? pad.aim : BR.Touch && BR.Touch.aim && Math.hypot(BR.Touch.aim.x, BR.Touch.aim.y) > 0.3 ? BR.Touch.aim : null;
          if (stk) { dx = stk.x * 100; dy = stk.y * 100; }
          if (Math.hypot(dx, dy) > 26) W.sel = ((Math.round((Math.atan2(dy, dx) + Math.PI / 2) / (Math.PI * 2 / N)) % N) + N) % N;
        } else if (W.held && W.robot === pl.robot) { W.held = false; if (W.sel >= 0) pl.robot.emoteI = (W.sel - 1 + N) % N; intent.emote = true; }
      }
      if (pad && pad.aim && pl.robot) { const c = pl.robot.center(); intent.hasAim = true; intent.aimX = c.x + pad.aim.x * 300; intent.aimY = c.y + pad.aim.y * 300; if (pl.scheme !== 'solo' && pad.fire) { intent.jump = !!pad.up; intent.drop = !!pad.down; } }
      return intent;
    },

    loop(t) {
      requestAnimationFrame((tt) => this.loop(tt));
      let dt = BR.clampDt((t - this.last) / 1000);
      this.last = t;
      this.frame++;
      // fps meter
      const work0 = performance.now();
      this.fpsAcc += dt; this.fpsN++;
      if (this.fpsAcc >= 0.5) { this.fps = this.fpsN / this.fpsAcc; this.workFps = BR.workFps((this.workMs || 0) / this.fpsN); this.fpsAcc = 0; this.fpsN = 0; this.workMs = 0; if (BR.QualityGovernor && this.scene && this.scene.live && !document.hidden) this.qualityCheck(); }
      const sc = this.scene;
      try {
      if (sc && sc.frame) sc.frame(dt);
      if (BR.UI && BR.UI.frame) BR.UI.frame(dt);
      const world = this.world;
      const netLock = BR.Net && BR.Net.lockActive();
      if (sc && sc.update && (!this.paused || netLock)) {
        let ts = 1;
        if (BR.Fx) { BR.Fx.tickReal(dt); ts = BR.Fx.timeScale(); }
        if (world) ts *= world.timeScale;
        const hit = BR.Fx && BR.Fx.hitstopT > 0;
        if (!hit) {
          if (netLock) this.acc = BR.Net.pump(this.acc + dt * ts, STEP, (s) => sc.update(s));
          else {
          this.acc += dt * ts;
          let n = 0;
          while (this.acc >= STEP && n < 12) { sc.update(STEP); this.acc -= STEP; n++; }
          if (n >= 12) this.acc = 0;
          }
        }
        if (BR.Fx) BR.Fx.update(dt * ts);
        if (world) BR.Camera.update(dt, world);
      }
      this.render(this.acc / STEP, dt);
      this.workMs = (this.workMs || 0) + (performance.now() - work0);
      } catch (e) { if (typeof console !== 'undefined') console.error(e); }
      finally { BR.Input.endFrame(); }
    },

    qualityCheck() {
      const s = this.save.settings;
      if (!this.gov) this.gov = new BR.QualityGovernor(s.quality);
      // judge by real per-frame work time so a throttled/background tab never lowers quality
      const lvl = this.gov.sample(this.workFps, 0.5);
      if (lvl) { s.quality = lvl; BR.Fx.setQuality(lvl); this.setResolution(); BR.writeSave(this.save); }
    },

    render(alpha, dt) {
      const ctx = this.ctx, world = this.world;
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      if (this.scene && this.scene.render) { this.scene.render(ctx, alpha, dt); }
      else if (world) this.renderWorld(ctx, world, alpha);
      if (this.save.settings.showFps || this.debug) {
        ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(8, 8, 78, 22);
        ctx.fillStyle = this.fps >= 55 ? '#7dff5a' : this.fps >= 40 ? '#f5c542' : '#ff3b5c';
        ctx.font = "600 13px 'Chakra Petch', Tahoma"; ctx.textAlign = 'left';
        ctx.fillText(Math.round(this.fps) + ' FPS', 16, 24);
      }
    },

    renderWorld(ctx, world, alpha) {
      const A = BR.Arena;
      if (A && A.drawBg) A.drawBg(ctx, BR.Camera, world);
      else { ctx.fillStyle = '#0b0f1a'; ctx.fillRect(0, 0, 1280, 720); }
      ctx.save();
      BR.Camera.apply(ctx);
      if (A && A.drawWorldBack) A.drawWorldBack(ctx, world, alpha);
      if (BR.Fx) BR.Fx.drawDecals(ctx);
      const HA = BR.ART === 'hand' && BR.HandArt;
      if (HA) ctx.filter = HA.INK_FILTER;
      if (A && A.drawRects) A.drawRects(ctx, world); else this.drawRectsFallback(ctx, world);
      if (HA) ctx.filter = 'none';
      if (BR.Crates) BR.Crates.draw(ctx, world, alpha);
      if (BR.Fx) { BR.Fx.drawShadows(ctx, world); BR.Fx.drawBacklight(ctx, world); BR.Fx.drawBack(ctx); }
      for (const r of world.robots) if (!r.alive) r.draw(ctx, alpha);
      if (BR.drawTrail) for (const r of world.robots) if (r.alive) BR.drawTrail(ctx, r);
      if (BR.Fx && BR.Fx.glowSprite) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (const r of world.robots) {
          if (!r.alive || r.isEnemy) continue;
          const c = r.center(), s = (r.scale || 1) * (r.part && r.part.human ? 1.25 : 1);
          ctx.globalAlpha = r.part && r.part.human ? 0.55 : 0.38;
          ctx.drawImage(BR.Fx.glowSprite(r.color, 40), c.x - 70 * s, c.y - 80 * s, 140 * s, 160 * s);
        }
        ctx.restore();
      }
      // hand-drawn preview: every sticker rim goes down first so no rim paints over another robot
      BR._rimPre = !!(HA && HA.rim);
      if (BR._rimPre) for (const r of world.robots) if (r.alive && r.rq) HA.rim(ctx, r.rq, r, r.scale || 1);
      for (const r of world.robots) if (r.alive) r.draw(ctx, alpha);
      if (HA) ctx.filter = HA.INK_FILTER;
      if (BR.Proj) BR.Proj.draw(ctx, world, alpha);
      if (HA) ctx.filter = 'none';
      if (BR.Combat && BR.Combat.drawShields) BR.Combat.drawShields(ctx, world);
      if (BR.Fx) BR.Fx.drawLights(ctx);
      if (A && A.drawWorldFront) A.drawWorldFront(ctx, world, alpha);
      if (BR.Fx) BR.Fx.draw(ctx);
      if (BR.Modes && BR.Modes.drawWorld) BR.Modes.drawWorld(ctx, world, alpha);
      if (BR.HUD) BR.HUD.drawWorld(ctx, world, alpha);
      ctx.restore();
      if (BR.Modes && BR.Modes.drawScreen) BR.Modes.drawScreen(ctx, world);
      if (BR.Fx) BR.Fx.drawScreen(ctx, world);
      if (BR.HUD) BR.HUD.drawScreen(ctx, world);
    },

    drawRectsFallback(ctx, world) {
      for (const R of world.rects) {
        ctx.fillStyle = R.oneWay ? '#2a3550' : '#1b2236';
        ctx.fillRect(R.x, R.y, R.w, R.h);
        ctx.fillStyle = '#22e5ff';
        ctx.fillRect(R.x, R.y, R.w, 2);
      }
    },
  });

  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    window.addEventListener('load', () => Game.boot());
  }
})(globalThis.BR = globalThis.BR || {});

