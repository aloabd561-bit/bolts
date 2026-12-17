// ---------- arenas.js ----------
// ===== arenas: 21 maps, hazards, parallax backgrounds, platform drawing =====
(function (BR) {
  const P = BR.P;
  const R = (x, y, w, h, o) => Object.assign({ x, y, w, h }, o || {});
  const D = (t, x, y, o) => Object.assign({ t, x, y }, o || {});
  const hasDoc = typeof document !== 'undefined';

  function hazardKill(world, r, kind) {
    if (!r.alive) return;
    const src = r.lastHitBy && world.time - r.lastHitT < 6 ? r.lastHitBy : null;
    const c = r.center();
    if (BR.Fx) {
      if (kind === 'lava') { BR.Fx.emit('fire', c.x, c.y + 20, { n: 20, scale: 1.2 }); BR.Fx.emit('smoke', c.x, c.y, { n: 10 }); }
      if (kind === 'laser') { BR.Fx.emit('spark', c.x, c.y, { n: 30, color: '#ff3b5c' }); BR.Fx.flash('#ff3b5c', 0.15); }
      if (kind === 'crush') { BR.Fx.emit('oil', c.x, c.y, { n: 40, speed: 1.5 }); BR.Fx.emit('bolt', c.x, c.y, { n: 14, speed: 1.4 }); BR.Fx.shake(0.6); }
    }
    r.hp = 0;
    r.kill(0, -300, src, BR.PART.CHEST);
    if (kind === 'lava') { for (const p of r.pts) P.impulse(p, BR.rand(-200, 200), -700); r.burnt = true; }
    if (kind === 'crush') { r.squashed = 1; }
  }
  BR.hazardKill = hazardKill;

  // move a rect and record per-step delta so riders are carried
  function moveRect(rect, nx, ny) { rect.dx = nx - rect.x; rect.dy = ny - rect.y; rect.x = nx; rect.y = ny; }

  const HAZARD_GRACE = 5; // seconds after the fight starts (after the countdown) before lasers/crushers may fire
  const hazardClock = (world) => (world.match ? world.fightT || 0 : world.arenaT);
  const ARENAS = [
    {
      id: 'roof', name: 'Factory Roof', bg: 'factory',
      build: () => ({
        rects: [
          R(60, 560, 490, 200, { style: 'roof' }), R(730, 560, 490, 200, { style: 'roof' }),
          R(500, 440, 280, 18, { conveyor: -140, style: 'conveyor' }),
          R(220, 400, 170, 14, { oneWay: true }), R(890, 400, 170, 14, { oneWay: true }),
          R(560, 260, 160, 14, { oneWay: true }),
          R(60, 470, 28, 90, { style: 'pipe' }), R(1192, 470, 28, 90, { style: 'pipe' }),
          R(400, 430, 46, 130, { style: 'brick' }), R(834, 430, 46, 130, { style: 'brick' }),
        ],
        props: [
          D('watertower', 640, 760, { layer: 'bg' }), D('pipeH', -40, 150, { len: 1360, layer: 'bg' }),
          D('antenna', 130, 560), D('ac', 220, 560), D('vent', 350, 560), D('lamp', 520, 560, { flip: true }),
          D('ac', 1000, 560), D('crates', 1110, 560), D('vent', 930, 560), D('sign', 640, 250, { layer: 'bg', w: 130, h: 44 }),
          D('cone', 760, 560),
        ],
        spawns: [{ x: 250, y: 520 }, { x: 1030, y: 520 }, { x: 300, y: 360 }, { x: 975, y: 360 }],
      }),
      update(dt, world, t) {
        const c = world.rects.find((r) => r.conveyor !== undefined);
        if (c) c.conveyor = Math.sin(t * 0.25) > 0 ? -140 : 140;
      },
    },
    {
      id: 'chains', name: 'Hanging Chains', bg: 'night',
      build: () => ({
        rects: [
          R(40, 500, 330, 26, { style: 'steel' }), R(910, 500, 330, 26, { style: 'steel' }),
          R(80, 526, 70, 194, { style: 'concrete' }), R(1130, 526, 70, 194, { style: 'concrete' }),
          R(540, 360, 200, 16, { swing: { cx: 540, amp: 140, w: 0.7, ph: 0, ay: 60 }, chain: true, hp: 160 }),
          R(440, 560, 130, 16, { swing: { cx: 440, amp: 70, w: 1.1, ph: 1.5, ay: 30 }, chain: true, hp: 120 }),
          R(710, 560, 130, 16, { swing: { cx: 710, amp: 70, w: 1.1, ph: 3.6, ay: 30 }, chain: true, hp: 120 }),
          R(170, 330, 140, 14, { oneWay: true }), R(970, 330, 140, 14, { oneWay: true }),
        ],
        props: [
          D('chain', 60, 0, { len: 150, layer: 'fg' }), D('chain', 1220, 0, { len: 190, layer: 'fg' }),
          D('hanglamp', 240, 0, { len: 200 }), D('hanglamp', 1040, 0, { len: 200 }),
          D('crates', 320, 500), D('barrel', 60, 500), D('tires', 1210, 500), D('cone', 960, 500),
          D('sign', 640, 110, { layer: 'bg', w: 150, h: 50 }), D('fence', 640, 720, { layer: 'bg', w: 300 }),
        ],
        spawns: [{ x: 200, y: 460 }, { x: 1080, y: 460 }, { x: 600, y: 320 }, { x: 690, y: 320 }],
      }),
      update(dt, world, t) {
        for (const r of world.rects) {
          if (r.swing && !r.falling) {
            const s = r.swing;
            r.ang = Math.sin(t * s.w + s.ph) * 0.35;
            moveRect(r, s.cx + Math.sin(t * s.w + s.ph) * s.amp, r.baseY + (1 - Math.cos(t * s.w + s.ph)) * s.ay * 0.3);
            if (r.hp <= 0) { r.falling = true; r.vy = 0; if (BR.Fx) BR.Fx.emit('spark', r.x + r.w / 2, r.y - 200, { n: 20 }); if (BR.Audio) BR.Audio.sfx('clank', { x: r.x }); }
          } else if (r.falling) {
            r.vy += 1600 * dt;
            moveRect(r, r.x, r.y + r.vy * dt);
            if (r.y > 1300) r.off = true;
          }
        }
      },
      onExplode(world, x, y, rad) {
        for (const r of world.rects) if (r.swing && !r.falling) { const d = Math.hypot(r.x + r.w / 2 - x, r.y - y); if (d < rad + 80) { r.hp -= 70; r.shakeT = 0.3; } }
      },
    },
    {
      id: 'lab', name: 'Laser Lab', bg: 'lab',
      build: () => ({
        rects: [
          R(70, 600, 1140, 140, { style: 'lab' }), R(40, 120, 40, 520, { style: 'lab' }), R(1200, 120, 40, 520, { style: 'lab' }),
          R(170, 460, 220, 14, { oneWay: true }), R(890, 460, 220, 14, { oneWay: true }),
          R(480, 330, 320, 14, { oneWay: true }),
          R(150, 270, 160, 14, { oneWay: true }), R(970, 270, 160, 14, { oneWay: true }),
        ],
        props: [
          D('tank', 200, 600), D('tank', 1080, 600), D('screen', 520, 600), D('console', 760, 600), D('rack', 110, 600), D('rack', 1170, 600),
          D('hanglamp', 400, 120, { len: 60 }), D('hanglamp', 880, 120, { len: 60 }), D('pipe', 300, 600, { len: 480, layer: 'bg' }), D('pipe', 980, 600, { len: 480, layer: 'bg', valve: true }),
        ],
        hazards: [
          { type: 'laser', x0: 640, y0: 110, x1: 640, y1: 600, period: 4.2, on: 1.6, phase: 0 },
          { type: 'laser', x0: 80, y0: 562, x1: 1200, y1: 562, period: 5.5, on: 0.9, phase: 2.2 },
        ],
        spawns: [{ x: 230, y: 560 }, { x: 1050, y: 560 }, { x: 260, y: 420 }, { x: 1000, y: 420 }],
      }),
    },
    {
      id: 'press', name: 'The Press', bg: 'factory2',
      build: () => ({
        rects: [
          R(90, 600, 1100, 140, { style: 'steel' }),
          R(250, 60, 150, 60, { crusher: { top: 60, bottom: 535, period: 4.5, phase: 0 }, style: 'crusher' }),
          R(565, 60, 150, 60, { crusher: { top: 60, bottom: 535, period: 4.5, phase: 1.5 }, style: 'crusher' }),
          R(880, 60, 150, 60, { crusher: { top: 60, bottom: 535, period: 4.5, phase: 3 }, style: 'crusher' }),
          R(100, 390, 120, 14, { oneWay: true }), R(1060, 390, 120, 14, { oneWay: true }),
          R(430, 420, 110, 14, { oneWay: true }), R(740, 420, 110, 14, { oneWay: true }),
        ],
        props: [
          D('gear', 200, 200, { layer: 'bg', r: 60 }), D('gear', 1080, 180, { layer: 'bg', r: 44, spin: -0.8 }), D('pipe', 110, 600, { len: 300, layer: 'bg' }), D('pipe', 1170, 600, { len: 300, layer: 'bg', valve: true }),
          D('barrel', 160, 600), D('crates', 1120, 600), D('vent', 480, 600), D('vent', 800, 600), D('cone', 1040, 600),
        ],
        spawns: [{ x: 160, y: 560 }, { x: 1120, y: 560 }, { x: 485, y: 380 }, { x: 795, y: 380 }],
      }),
      update(dt, world, t) {
        for (const r of world.rects) {
          if (!r.crusher) continue;
          const c = r.crusher;
          const ht = hazardClock(world);
          if (ht < HAZARD_GRACE) { moveRect(r, r.x, c.top); continue; }
          const ph = ((ht - HAZARD_GRACE + c.phase) % c.period) / c.period;
          // rest, warn, slam, hold, rise
          let k;
          if (ph < 0.45) k = 0; else if (ph < 0.55) k = 0.04 * Math.sin((ph - 0.45) * 200); else if (ph < 0.62) k = BR.easeOutCubic((ph - 0.55) / 0.07); else if (ph < 0.72) k = 1; else k = 1 - (ph - 0.72) / 0.28;
          const ny = BR.lerp(c.top, c.bottom, Math.max(0, k));
          const goingDown = ny > r.y + 0.5;
          r.warn = ph > 0.42 && ph < 0.56;
          moveRect(r, r.x, ny);
          if (k >= 0.99 && !r.slammed) { r.slammed = true; if (BR.Fx) { BR.Fx.shake(0.35); BR.Fx.emit('dust', r.x + 10, r.y + r.h, { n: 8 }); BR.Fx.emit('dust', r.x + r.w - 10, r.y + r.h, { n: 8 }); } if (BR.Audio) BR.Audio.sfx('slam', { x: r.x + r.w / 2 }); }
          if (k < 0.9) r.slammed = false;
          // anyone who slips under it while it is pressed down gets squashed (never left inside the steel)
          if (k >= 0.9) for (const rb of world.robots) { if (!rb.alive) continue; const c2 = rb.center(); if (P.pointInRect(c2.x, c2.y, r, -6)) hazardKill(world, rb, 'crush'); }
          if (goingDown) {
            for (const rb of world.robots) {
              if (!rb.alive) continue;
              const h = rb.pts[0], c2 = rb.center();
              if (c2.x > r.x - 6 && c2.x < r.x + r.w + 6 && h.y < r.y + r.h + 4 && c2.y > r.y && r.y + r.h > c.bottom - 50) hazardKill(world, rb, 'crush');
            }
          }
          r.noCrate = true;
        }
      },
    },
    {
      id: 'lava', name: 'Lava Crater', bg: 'lava',
      build: () => ({
        rects: [
          R(40, 300, 70, 420, { style: 'rock' }), R(1170, 300, 70, 420, { style: 'rock' }),
          R(150, 520, 180, 22, { sink: true, style: 'rock' }), R(550, 560, 180, 22, { sink: true, style: 'rock' }), R(950, 520, 180, 22, { sink: true, style: 'rock' }),
          R(350, 400, 150, 18, { sink: true, style: 'rock' }), R(780, 400, 150, 18, { sink: true, style: 'rock' }),
          R(560, 250, 160, 14, { oneWay: true }),
        ],
        props: [
          D('stalactite', 200, 0, { len: 80, layer: 'fg' }), D('stalactite', 760, 0, { len: 60, layer: 'fg' }), D('stalactite', 1000, 0, { len: 100, layer: 'fg' }),
          D('torch', 55, 300), D('torch', 1225, 300), D('crystal', 92, 300, { s: 0.7, c: '#ff5a1f' }), D('crystal', 1188, 300, { s: 0.7, c: '#ff5a1f' }),
          D('column', 640, 700, { h: 220, layer: 'bg', broken: true }), D('skeleton', 640, 250),
        ],
        lavaY: 650,
        spawns: [{ x: 240, y: 480 }, { x: 1040, y: 480 }, { x: 425, y: 360 }, { x: 855, y: 360 }],
      }),
      update(dt, world, t) {
        for (const r of world.rects) {
          if (!r.sink) continue;
          let load = 0;
          // no sinking during the countdown (nobody can move yet) and a short grace after FIGHT
          const live = !world.match || (world.fightT || 0) > 0.8;
          if (live) for (const rb of world.robots) if (rb.alive && rb.groundRect === r) load++;
          const target = r.baseY + (load ? 110 : 0);
          const ny = r.y + BR.clamp(target - r.y, -45 * dt, (load ? 26 : 0) * dt);
          moveRect(r, r.x, ny);
        }
      },
    },
    {
      id: 'wind', name: 'Wind Tower', bg: 'storm',
      build: () => ({
        rects: [
          R(120, 580, 400, 160, { style: 'steel' }), R(760, 580, 400, 160, { style: 'steel' }),
          R(560, 470, 160, 16, { oneWay: true }),
          R(260, 420, 160, 14, { oneWay: true }), R(860, 420, 160, 14, { oneWay: true }),
          R(540, 290, 200, 14, { oneWay: true }),
          R(40, 330, 60, 120, { style: 'fan', fan: 1 }), R(1180, 330, 60, 120, { style: 'fan', fan: -1 }),
        ],
        props: [
          D('antenna', 150, 580), D('antenna', 1130, 580, { flip: true }), D('sandbags', 460, 580), D('sandbags', 820, 580),
          D('banner', 640, 120, { layer: 'bg', w: 50, h: 120 }), D('tires', 1060, 580), D('crates', 210, 580), D('barrel', 990, 580),
        ],
        hazards: [{ type: 'wind', period: 9 }],
        spawns: [{ x: 290, y: 540 }, { x: 990, y: 540 }, { x: 340, y: 380 }, { x: 940, y: 380 }],
      }),
    },
    {
      id: 'crane', name: 'The Crane', bg: 'night2',
      build: () => ({
        rects: [
          R(400, 470, 360, 24, { crane: { x0: 160, x1: 760, period: 9 }, style: 'crane' }),
          R(60, 360, 200, 20, { style: 'steel' }), R(1020, 360, 200, 20, { style: 'steel' }),
          R(80, 620, 160, 20, { style: 'steel' }), R(1040, 620, 160, 20, { style: 'steel' }),
          R(60, 380, 40, 240, { style: 'concrete' }), R(1180, 380, 40, 240, { style: 'concrete' }),
          R(560, 260, 160, 14, { oneWay: true }),
        ],
        props: [
          D('container', 520, 760, { layer: 'bg', c: '#2a5a7a' }), D('container', 780, 760, { layer: 'bg' }),
          D('lamp', 240, 360, { flip: true }), D('lamp', 1040, 360), D('crates', 190, 620), D('barrel', 1100, 620),
          D('cone', 1160, 360), D('sign', 640, 210, { layer: 'bg', w: 160, h: 50 }),
        ],
        spawns: [{ x: 160, y: 320 }, { x: 1120, y: 320 }, { rect: 0, ox: 110, oy: -40 }, { rect: 0, ox: 250, oy: -40 }],
      }),
      update(dt, world, t) {
        const r = world.rects.find((q) => q.crane);
        if (!r) return;
        const c = r.crane;
        const k = (Math.sin((t / c.period) * Math.PI * 2) + 1) / 2;
        moveRect(r, BR.lerp(c.x0, c.x1, BR.easeOutCubic(k) * 0.5 + k * 0.5), r.y);
      },
    },
    {
      id: 'classic', name: 'Classic Arena', bg: 'stadium',
      build: () => ({
        rects: [
          R(160, 560, 960, 180, { style: 'arena' }),
          R(620, 440, 40, 120, { style: 'arena' }),
          R(250, 420, 200, 14, { oneWay: true }), R(830, 420, 200, 14, { oneWay: true }),
          R(540, 300, 200, 14, { oneWay: true }),
        ],
        props: [
          D('banner', 300, 40, { layer: 'bg' }), D('banner', 980, 40, { layer: 'bg' }), D('screen', 640, 150, { layer: 'bg', s: 2 }),
          D('hanglamp', 440, 0, { len: 120 }), D('hanglamp', 840, 0, { len: 120 }), D('vent', 400, 560), D('vent', 880, 560),
          D('sign', 160, 300, { layer: 'bg', w: 110 }), D('sign', 1120, 300, { layer: 'bg', w: 110 }),
        ],
        spawns: [{ x: 300, y: 520 }, { x: 980, y: 520 }, { x: 350, y: 380 }, { x: 930, y: 380 }],
      }),
    },
    {
      id: 'station', name: 'Space Station', bg: 'space', gravScale: 0.55,
      build: () => ({
        rects: [
          R(140, 560, 300, 22, { style: 'steel' }), R(840, 560, 300, 22, { style: 'steel' }),
          R(500, 460, 280, 18, { style: 'steel' }),
          R(220, 330, 170, 14, { oneWay: true }), R(890, 330, 170, 14, { oneWay: true }),
          R(560, 210, 160, 14, { oneWay: true }),
        ],
        props: [
          D('porthole', 300, 220, { layer: 'bg' }), D('porthole', 980, 220, { layer: 'bg' }), D('porthole', 640, 130, { layer: 'bg' }),
          D('console', 380, 560), D('console', 900, 560), D('tank', 1080, 560), D('screen', 640, 460), D('vent', 230, 560),
        ],
        spawns: [{ x: 250, y: 520 }, { x: 1030, y: 520 }, { x: 300, y: 290 }, { x: 975, y: 290 }],
      }),
    },
    {
      id: 'train', name: 'Train Roof', bg: 'desert', wind: -170,
      build: () => ({
        rects: [
          R(40, 560, 360, 160, { style: 'train' }), R(460, 560, 360, 160, { style: 'train' }), R(880, 560, 360, 160, { style: 'train' }),
          R(150, 430, 140, 14, { oneWay: true }), R(990, 430, 140, 14, { oneWay: true }), R(570, 410, 140, 14, { oneWay: true }),
          R(1500, 452, 46, 40, { style: 'sign', sign: { period: 7, phase: 2 }, noCrate: true }),
        ],
        props: [
          D('vent', 120, 560), D('ac', 330, 560), D('crates', 520, 560), D('vent', 660, 560), D('sandbags', 760, 560), D('pallet', 940, 560), D('tires', 1180, 560),
          D('cable', 400, 574, { x2: 460, y2: 574, sag: 10 }), D('cable', 820, 574, { x2: 880, y2: 574, sag: 10 }),
        ],
        spawns: [{ x: 220, y: 520 }, { x: 1060, y: 520 }, { x: 640, y: 520 }, { x: 330, y: 520 }],
      }),
      update(dt, world, t) {
        for (const r of world.rects) {
          if (!r.sign) continue;
          const ht = hazardClock(world);
          if (ht < HAZARD_GRACE) { moveRect(r, 1500, r.y); continue; }
          const ph = ((ht - HAZARD_GRACE + r.sign.phase) % r.sign.period) / r.sign.period;
          r.warn = ph < 0.2;
          moveRect(r, 1500 - ph * 2400, r.y);
        }
      },
    },
    {
      id: 'pistons', name: 'Piston Pit', bg: 'pit',
      build: () => ({
        rects: [
          R(40, 470, 140, 250, { style: 'steel' }), R(1100, 470, 140, 250, { style: 'steel' }),
          R(250, 520, 150, 20, { piston: { amp: 90, w: 1.1, ph: 0 }, style: 'piston' }),
          R(565, 470, 150, 20, { piston: { amp: 110, w: 0.9, ph: 2.1 }, style: 'piston' }),
          R(880, 520, 150, 20, { piston: { amp: 90, w: 1.1, ph: 4.2 }, style: 'piston' }),
          R(560, 250, 160, 14, { oneWay: true }),
        ],
        props: [
          D('pipe', 220, 760, { len: 420, layer: 'bg' }), D('pipe', 1060, 760, { len: 420, layer: 'bg', valve: true }), D('gear', 640, 360, { layer: 'bg', r: 70 }),
          D('console', 100, 470), D('barrel', 155, 470), D('tank', 1135, 470), D('vent', 1205, 470),
          D('hanglamp', 400, 0, { len: 160 }), D('hanglamp', 880, 0, { len: 160 }),
        ],
        lavaY: 670, pit: true,
        spawns: [{ x: 110, y: 430 }, { x: 1165, y: 430 }, { rect: 2, ox: 75, oy: -40 }, { rect: 4, ox: 75, oy: -40 }],
      }),
      update(dt, world, t) {
        for (const r of world.rects) if (r.piston) moveRect(r, r.x, r.baseY - Math.sin(t * r.piston.w + r.piston.ph) * r.piston.amp);
      },
    },
    {
      id: 'ice', name: 'Frozen Peak', bg: 'snow',
      build: () => ({
        rects: [
          R(140, 560, 1000, 180, { style: 'ice', friction: 0.004 }),
          R(240, 420, 180, 14, { oneWay: true }), R(860, 420, 180, 14, { oneWay: true }),
          R(520, 300, 240, 20, { style: 'ice', friction: 0.004 }),
          R(20, 470, 90, 250, { style: 'snowrock' }), R(1170, 470, 90, 250, { style: 'snowrock' }),
        ],
        props: [
          D('tree', 65, 470, { snow: true, s: 0.8 }), D('tree', 1215, 470, { snow: true, s: 0.8 }), D('snowman', 900, 560),
          D('tree', 400, 560, { snow: true, layer: 'bg' }), D('tree', 760, 560, { snow: true, layer: 'bg', s: 1.2 }),
          D('stalactite', 560, 320, { ice: true, len: 30 }), D('stalactite', 720, 320, { ice: true, len: 24 }), D('crystal', 640, 560, { c: '#bfe9ff' }),
        ],
        spawns: [{ x: 300, y: 520 }, { x: 980, y: 520 }, { x: 330, y: 380 }, { x: 950, y: 380 }],
      }),
    },
    {
      id: 'bounce', name: 'Bounce Park', bg: 'neon',
      build: () => ({
        rects: [
          R(40, 450, 140, 270, { style: 'steel' }), R(1100, 450, 140, 270, { style: 'steel' }),
          R(300, 560, 140, 18, { tramp: true, style: 'tramp' }), R(570, 600, 140, 18, { tramp: true, style: 'tramp' }), R(840, 560, 140, 18, { tramp: true, style: 'tramp' }),
          R(250, 300, 160, 14, { oneWay: true }), R(870, 300, 160, 14, { oneWay: true }),
          R(540, 200, 200, 18, { style: 'steel' }),
        ],
        props: [
          D('sign', 300, 160, { layer: 'bg', w: 120, c: '#ff4fd8' }), D('sign', 980, 160, { layer: 'bg', w: 120, c: '#22e5ff' }),
          D('banner', 200, 30, { layer: 'bg', c: '#22e5ff' }), D('banner', 1080, 30, { layer: 'bg' }),
          D('plant', 60, 450), D('plant', 1220, 450), D('lamp', 165, 450, { flip: true, c: '#ff4fd8' }), D('lamp', 1115, 450, { c: '#ff4fd8' }),
        ],
        lavaY: 680, pit: true,
        spawns: [{ x: 120, y: 410 }, { x: 1150, y: 410 }, { x: 330, y: 260 }, { x: 950, y: 260 }],
      }),
      update(dt, world) {
        // trampolines: land on one and it throws you high
        for (const r of world.robots) {
          if (r.trampT > 0) r.trampT -= dt;
          const R = r.groundRect;
          if (!r.alive || !R || !R.tramp || r.trampT > 0) continue;
          r.trampT = 0.35; r.launchT = 0.55; R.squish = 1;
          for (const p of r.pts) P.setVel(p, P.vel(p).x, -1250);
          if (BR.Fx) BR.Fx.emit('spark', r.center().x, R.y, { n: 8, color: '#ff4fd8' });
          if (BR.Audio) BR.Audio.sfx('jump', { x: R.x + R.w / 2, vol: 0.7 });
        }
        for (const R of world.rects) if (R.squish > 0) R.squish = Math.max(0, R.squish - dt * 4);
        for (const c of world.crates) if (c.landed && c.ground && c.ground.tramp) { c.landed = false; c.ground = null; c.vy = -900; }
      },
    },
    {
      id: 'ruins', name: 'Crumbling Ruins', bg: 'ruins',
      build: () => ({
        rects: [
          R(60, 520, 220, 200, { style: 'stone' }), R(1000, 520, 220, 200, { style: 'stone' }),
          R(60, 400, 40, 120, { style: 'stone' }), R(1180, 400, 40, 120, { style: 'stone' }),
          R(340, 560, 150, 22, { crumble: true, style: 'crumble' }), R(565, 500, 150, 22, { crumble: true, style: 'crumble' }), R(790, 560, 150, 22, { crumble: true, style: 'crumble' }),
          R(400, 380, 140, 20, { crumble: true, style: 'crumble' }), R(740, 380, 140, 20, { crumble: true, style: 'crumble' }),
          R(560, 250, 160, 14, { oneWay: true }),
        ],
        props: [
          D('column', 640, 760, { h: 300, layer: 'bg' }), D('column', 200, 520, { h: 80, broken: true }), D('column', 1090, 520, { h: 60, broken: true }),
          D('torch', 255, 520), D('torch', 1025, 520), D('rubble', 140, 520), D('rubble', 1150, 520),
          D('vine', 80, 400, { len: 90 }), D('vine', 1200, 400, { len: 70 }), D('grass', 160, 520, { w: 60 }),
        ],
        spawns: [{ x: 150, y: 480 }, { x: 1130, y: 480 }, { x: 640, y: 210 }, { x: 1060, y: 480 }],
      }),
      update(dt, world) {
        // stone slabs crack under weight, fall away, and grow back a few seconds later
        for (const R of world.rects) {
          if (!R.crumble) continue;
          if (R.off) {
            R.back -= dt;
            const blocked = world.robots.some((rb) => rb.alive && P.pointInRect(rb.center().x, rb.center().y, R, 50));
            if (R.back <= 0 && !blocked) { R.off = false; R.cT = 0; R.warn = false; if (BR.Fx) BR.Fx.emit('dust', R.x + R.w / 2, R.y, { n: 10 }); }
            continue;
          }
          const load = world.robots.some((rb) => rb.alive && rb.groundRect === R);
          if (load || R.cT > 0) R.cT = (R.cT || 0) + dt;
          R.warn = R.cT > 0;
          if (R.warn) R.shakeT = 0.03 + R.cT * 0.02;
          if (R.cT >= 1.0) {
            R.off = true; R.back = 4.5; R.warn = false;
            if (BR.Fx) { BR.Fx.emit('dust', R.x + R.w / 2, R.y + R.h / 2, { n: 18 }); BR.Fx.emit('bolt', R.x + R.w / 2, R.y, { n: 6, color: '#8a7a64' }); }
            if (BR.Audio) BR.Audio.sfx('slam', { x: R.x + R.w / 2, vol: 0.5 });
          }
        }
      },
    },
    {
      id: 'shaft', name: 'Elevator Shaft', bg: 'shaft',
      build: () => ({
        rects: [
          R(60, 600, 236, 24, { style: 'steel' }), R(984, 600, 236, 24, { style: 'steel' }),
          R(330, 460, 180, 20, { lift: { amp: 180, period: 7, ph: 0 }, style: 'lift' }),
          R(770, 460, 180, 20, { lift: { amp: 180, period: 7, ph: Math.PI }, style: 'lift' }),
          R(60, 330, 150, 14, { oneWay: true }), R(1070, 330, 150, 14, { oneWay: true }),
          R(560, 180, 160, 14, { oneWay: true }),
          R(20, 120, 40, 600, { style: 'lab' }), R(1220, 120, 40, 600, { style: 'lab' }),
        ],
        props: [
          D('console', 200, 600), D('crates', 105, 600), D('vent', 1080, 600), D('barrel', 1180, 600), D('cone', 245, 600),
          D('sign', 640, 320, { layer: 'bg', w: 120 }), D('pipe', 300, 760, { len: 640, layer: 'bg' }), D('pipe', 980, 760, { len: 640, layer: 'bg', valve: true }),
        ],
        spawns: [{ x: 150, y: 560 }, { x: 1120, y: 560 }, { rect: 2, ox: 90, oy: -40 }, { rect: 3, ox: 90, oy: -40 }],
      }),
      update(dt, world, t) {
        // the car dwells a moment at each end of its run so robots can board
        for (const r of world.rects) if (r.lift) moveRect(r, r.x, r.baseY - BR.clamp(Math.sin(t * Math.PI * 2 / r.lift.period + r.lift.ph) * 1.25, -1, 1) * r.lift.amp);
      },
    },
    {
      id: 'loop', name: 'Void Loop', bg: 'void',
      build: () => ({
        rects: [
          R(160, 520, 260, 22, { style: 'steel' }), R(860, 520, 260, 22, { style: 'steel' }),
          R(510, 400, 260, 22, { style: 'steel' }),
          R(200, 280, 160, 14, { oneWay: true }), R(920, 280, 160, 14, { oneWay: true }),
          R(560, 160, 160, 14, { oneWay: true }),
        ],
        props: [
          D('crystal', 220, 520), D('crystal', 1060, 520), D('crystal', 560, 400, { s: 0.7 }), D('crystal', 720, 400, { s: 0.7 }),
          D('rubble', 380, 520), D('rubble', 900, 520), D('gear', 200, 150, { layer: 'bg', r: 50, spin: 0.2 }), D('gear', 1080, 150, { layer: 'bg', r: 40, spin: -0.25 }),
        ],
        spawns: [{ x: 290, y: 480 }, { x: 990, y: 480 }, { x: 640, y: 360 }, { x: 280, y: 240 }],
      }),
      update(dt, world) {
        // fall off the bottom and you drop back in from the top (capped speed so nothing tunnels)
        const lava = world.mods.lavaY;
        if (lava !== undefined && lava !== null && lava < 800) return;
        for (const r of world.robots) {
          if (!r.alive || r.center().y < 790) continue;
          for (const p of r.pts) { p.y -= 920; p.py -= 920; const v = P.vel(p); if (v.y > 850) P.setVel(p, v.x, 850); }
          if (BR.Fx) BR.Fx.emit('flash', r.center().x, 0, { size: 60, color: '#b98aff' });
        }
        for (const c of world.crates) if (c.y > 790) { c.y -= 920; c.vy = Math.min(c.vy || 0, 400); }
      },
    },
    {
      id: 'warehouse', name: 'Warehouse', bg: 'warehouse',
      build: () => ({
        rects: [
          R(40, 600, 520, 140, { style: 'concrete' }), R(720, 600, 520, 140, { style: 'concrete' }),
          R(40, 380, 40, 220, { style: 'brick' }), R(1200, 380, 40, 220, { style: 'brick' }),
          R(260, 520, 160, 80, { style: 'container' }), R(860, 520, 160, 80, { style: 'container' }),
          R(110, 420, 180, 14, { oneWay: true }), R(990, 420, 180, 14, { oneWay: true }),
          R(500, 440, 280, 14, { oneWay: true }), R(560, 280, 160, 14, { oneWay: true }),
        ],
        props: [
          D('crates', 160, 600), D('pallet', 470, 600), D('barrel', 520, 600), D('tires', 790, 600), D('cone', 1150, 600), D('crates', 1110, 600),
          D('hanglamp', 300, 0, { len: 140 }), D('hanglamp', 980, 0, { len: 140 }), D('hanglamp', 640, 0, { len: 90 }),
          D('fence', 640, 760, { w: 180, layer: 'bg' }), D('sign', 640, 210, { layer: 'bg', w: 140 }), D('window', 340, 260, { layer: 'bg' }), D('window', 940, 260, { layer: 'bg' }),
        ],
        spawns: [{ x: 180, y: 560 }, { x: 1100, y: 560 }, { x: 340, y: 480 }, { x: 940, y: 480 }],
      }),
    },
    {
      id: 'sewer', name: 'Sewer Works', bg: 'sewer',
      build: () => ({
        rects: [
          R(40, 560, 320, 160, { style: 'brick' }), R(920, 560, 320, 160, { style: 'brick' }),
          R(470, 480, 340, 22, { style: 'steel' }),
          R(40, 300, 60, 260, { style: 'pipe' }), R(1180, 300, 60, 260, { style: 'pipe' }),
          R(200, 400, 160, 14, { oneWay: true }), R(920, 400, 160, 14, { oneWay: true }), R(560, 320, 160, 14, { oneWay: true }),
        ],
        lavaY: 650, lavaStyle: 'acid',
        props: [
          D('pipeH', -40, 200, { len: 1360, layer: 'bg', drip: '#7dff5a' }), D('pipe', 420, 760, { len: 420, layer: 'bg' }), D('pipe', 860, 760, { len: 420, layer: 'bg', valve: true }),
          D('barrel', 150, 560, { toxic: true }), D('barrel', 182, 560, { toxic: true }), D('barrel', 1110, 560, { toxic: true }),
          D('vent', 300, 560), D('skeleton', 1000, 560), D('hanglamp', 640, 0, { len: 180, c: '#7dff5a' }), D('sign', 640, 120, { layer: 'bg', w: 120, c: '#7dff5a' }),
        ],
        spawns: [{ x: 220, y: 520 }, { x: 1060, y: 520 }, { x: 640, y: 440 }, { x: 300, y: 360 }],
      }),
    },
    {
      id: 'temple', name: 'Jungle Temple', bg: 'temple',
      build: () => ({
        rects: [
          R(80, 600, 1120, 120, { style: 'temple' }),
          R(320, 530, 640, 70, { style: 'temple' }),
          R(560, 460, 160, 70, { style: 'temple' }),
          R(80, 440, 40, 160, { style: 'temple' }), R(1160, 440, 40, 160, { style: 'temple' }),
          R(150, 330, 160, 14, { oneWay: true }), R(970, 330, 160, 14, { oneWay: true }), R(560, 250, 160, 14, { oneWay: true }),
        ],
        props: [
          D('torch', 340, 530), D('torch', 940, 530), D('torch', 580, 460), D('torch', 700, 460),
          D('fern', 230, 600), D('fern', 1050, 600), D('grass', 450, 530, { w: 120 }), D('grass', 830, 530, { w: 120 }),
          D('vine', 300, 0, { len: 150 }), D('vine', 1000, 0, { len: 120 }), D('vine', 880, 0, { len: 80 }),
          D('column', 200, 600, { h: 200, layer: 'bg', broken: true }), D('tree', 1100, 600, { layer: 'bg', s: 1.4 }),
        ],
        spawns: [{ x: 200, y: 560 }, { x: 1080, y: 560 }, { x: 420, y: 490 }, { x: 860, y: 490 }],
      }),
    },
    {
      id: 'rooftops', name: 'Neon Rooftops', bg: 'rooftops',
      build: () => ({
        rects: [
          R(30, 540, 360, 180, { style: 'roof' }), R(470, 600, 340, 120, { style: 'roof' }), R(890, 500, 360, 220, { style: 'roof' }),
          R(280, 420, 60, 120, { style: 'brick' }), R(900, 380, 50, 120, { style: 'brick' }),
          R(560, 430, 160, 14, { oneWay: true }), R(100, 380, 150, 14, { oneWay: true }), R(1060, 340, 150, 14, { oneWay: true }),
        ],
        props: [
          D('watertower', 170, 540, { s: 0.8 }), D('billboard', 640, 600, { c: '#ff4fd8' }), D('antenna', 1210, 500), D('ac', 1050, 500),
          D('vent', 500, 600), D('vent', 780, 600), D('sign', 1000, 250, { layer: 'bg', w: 120, c: '#22e5ff' }),
          D('cable', 340, 420, { x2: 900, y2: 380, sag: 60 }), D('lamp', 50, 540),
        ],
        spawns: [{ x: 130, y: 500 }, { x: 1150, y: 460 }, { x: 600, y: 560 }, { x: 700, y: 560 }],
      }),
    },
    {
      id: 'server', name: 'Server Room', bg: 'server',
      build: () => ({
        rects: [
          R(100, 600, 1080, 120, { style: 'tile' }),
          R(300, 470, 60, 130, { style: 'server' }), R(920, 470, 60, 130, { style: 'server' }),
          R(520, 520, 240, 80, { style: 'server' }),
          R(140, 400, 160, 14, { oneWay: true }), R(980, 400, 160, 14, { oneWay: true }), R(560, 300, 160, 14, { oneWay: true }),
        ],
        props: [
          D('rack', 140, 600), D('rack', 1140, 600), D('rack', 420, 600, { layer: 'bg' }), D('rack', 860, 600, { layer: 'bg' }),
          D('console', 640, 520), D('cable', 330, 470, { x2: 520, y2: 520, sag: 30 }), D('cable', 760, 520, { x2: 950, y2: 470, sag: 30 }),
          D('hanglamp', 400, 0, { len: 100 }), D('hanglamp', 880, 0, { len: 100 }), D('screen', 640, 240, { layer: 'bg', s: 1.6 }),
        ],
        spawns: [{ x: 180, y: 560 }, { x: 1100, y: 560 }, { x: 640, y: 480 }, { x: 450, y: 560 }],
      }),
    },
  ];
  BR.ARENAS = ARENAS;
  BR.ARENA_BY_ID = {};
  for (const a of ARENAS) BR.ARENA_BY_ID[a.id] = a;

  // ---------- backgrounds ----------
  const THEMES = {
    factory: { sky: ['#140c26', '#3a1a34', '#6a2c2a'], far: '#1c1230', mid: '#24162e', light: '#ff8a1f', haze: 'rgba(255,120,60,0.10)' },
    factory2: { sky: ['#0e0f1e', '#2a1c2e', '#4a2620'], far: '#1a1424', mid: '#221a2a', light: '#f5c542', haze: 'rgba(255,170,60,0.08)' },
    night: { sky: ['#050816', '#0d1636', '#1a2a5a'], far: '#0b1230', mid: '#101a3c', light: '#22e5ff', haze: 'rgba(80,140,255,0.08)', stars: true },
    night2: { sky: ['#060a14', '#121a32', '#283050'], far: '#0e1428', mid: '#141c36', light: '#f5c542', haze: 'rgba(120,140,255,0.06)', stars: true },
    lab: { sky: ['#06141a', '#0b2228', '#0f2d33'], far: '#0a1c22', mid: '#0e252c', light: '#22e5ff', haze: 'rgba(34,229,255,0.06)', interior: true },
    lava: { sky: ['#0c0406', '#2a0a08', '#5a160a'], far: '#1a0806', mid: '#240c08', light: '#ff5a1f', haze: 'rgba(255,80,30,0.14)', cave: true },
    storm: { sky: ['#0a0e16', '#1a2230', '#2c3646'], far: '#141a26', mid: '#1a2230', light: '#9fe8ff', haze: 'rgba(160,200,255,0.06)', rain: true },
    space: { sky: ['#02030a', '#070a1e', '#120c2a'], far: '#0a0c1c', mid: '#10142a', light: '#7dff5a', haze: 'rgba(120,140,255,0.05)', stars: true, planet: true },
    desert: { sky: ['#1a0f22', '#5a2a2a', '#d0703a'], far: '#2a1620', mid: '#3a1c1c', light: '#f5c542', haze: 'rgba(255,150,80,0.08)', scroll: 260 },
    pit: { sky: ['#06080c', '#0e1218', '#1a1e26'], far: '#0c1016', mid: '#12161e', light: '#ff3b5c', haze: 'rgba(255,59,92,0.05)', interior: true },
    stadium: { sky: ['#07060f', '#120f26', '#1d1838'], far: '#100d22', mid: '#16122c', light: '#ff4fd8', haze: 'rgba(255,79,216,0.06)', spots: true },
    warehouse: { sky: ['#0c0a10', '#1c1820', '#2a2228'], far: '#16121a', mid: '#1c171f', light: '#f5c542', haze: 'rgba(245,197,66,0.05)', interior: true, ow: 'wood' },
    sewer: { sky: ['#040806', '#0a140e', '#122016'], far: '#0a120c', mid: '#0e1a12', light: '#7dff5a', haze: 'rgba(125,255,90,0.06)', cave: true },
    temple: { sky: ['#06100c', '#143022', '#4a6a3a'], far: '#0e2218', mid: '#14301e', light: '#ffd27a', haze: 'rgba(255,210,122,0.07)', peaks: true, columns: true, top: 'grass', ow: 'wood' },
    rooftops: { sky: ['#06041a', '#1c0c3a', '#4a1a5a'], far: '#120a28', mid: '#180e30', light: '#ff4fd8', haze: 'rgba(255,79,216,0.07)', stars: true },
    server: { sky: ['#03060a', '#081018', '#0e1a26'], far: '#08121a', mid: '#0c1822', light: '#22e5ff', haze: 'rgba(34,229,255,0.05)', interior: true, ow: 'neon' },
    snow: { sky: ['#0b1426', '#22385a', '#5a7aa0'], far: '#2c4266', mid: '#24365a', light: '#bfe9ff', haze: 'rgba(200,230,255,0.08)', peaks: true, snow: true, top: 'snow', ow: 'ice' },
    neon: { sky: ['#08041a', '#1a0a36', '#3a0f4a'], far: '#140a2c', mid: '#1c0e38', light: '#ff4fd8', haze: 'rgba(255,79,216,0.07)', ow: 'neon' },
    ruins: { sky: ['#120a1c', '#4a2440', '#c0603a'], far: '#2a1424', mid: '#341a26', light: '#ffb36a', haze: 'rgba(255,150,90,0.08)', peaks: true, columns: true, top: 'moss', ow: 'stone' },
    shaft: { sky: ['#05070a', '#0c1016', '#151a22'], far: '#0b0f15', mid: '#10151d', light: '#f5c542', haze: 'rgba(245,197,66,0.04)', interior: true },
    void: { sky: ['#020108', '#0a0620', '#1a0c38'], far: '#0c0820', mid: '#120c2a', light: '#b98aff', haze: 'rgba(185,138,255,0.06)', stars: true, cave: false, voidring: true },
  };
  // the darkest skies get lifted a little so robots and platforms read better
  const hx = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const mixHex = (a, b, k) => { const A = hx(a), B = hx(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
  for (const th of Object.values(THEMES)) {
    const lum = hx(th.sky[1]).reduce((s, v) => s + v, 0) / 765;
    if (lum < 0.09) { const k = lum < 0.05 ? 0.16 : 0.1; th.sky = th.sky.map((c) => mixHex(c, '#46507a', k)); th.far = mixHex(th.far, '#46507a', k * 0.8); th.mid = mixHex(th.mid, '#46507a', k * 0.7); }
  }
  BR.ARENA_THEMES = THEMES;
  // small picture of an arena for the lobby: its sky and platforms
  BR.arenaThumb = (id, w, h) => {
    const def = BR.ARENA_BY_ID[id]; if (!def || !hasDoc) return null;
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
    const th = THEMES[def.bg] || THEMES.factory, gr = g.createLinearGradient(0, 0, 0, h);
    th.sky.forEach((col, i) => gr.addColorStop(i / (th.sky.length - 1), col)); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    let lay = null; try { lay = def.build(); } catch (e) { lay = null; }
    const k = w / 1280; g.save(); g.scale(k, h / 720);
    for (const r of (lay && lay.rects) || []) { if (r.lava || r.kill) { g.fillStyle = '#ff5a1f'; } else g.fillStyle = r.oneWay ? th.light : '#c9d3e3'; g.globalAlpha = r.oneWay ? 0.8 : 0.9; g.fillRect(r.x, r.y, r.w, Math.max(r.h, 10)); }
    g.restore(); return c;
  };
  const bgCache = new Map();
  function seeded(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

  function buildBg(themeId) {
    if (bgCache.has(themeId) || !hasDoc) return bgCache.get(themeId);
    const th = THEMES[themeId];
    const W = 1800, H = 900;
    const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
    const sky = mk(), far = mk(), mid = mk();
    const rnd = seeded(themeId.length * 977 + 13);
    // sky
    let g = sky.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, th.sky[0]); gr.addColorStop(0.6, th.sky[1]); gr.addColorStop(1, th.sky[2]);
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    if (th.planet) { const pg = g.createRadialGradient(1300, 260, 20, 1300, 300, 240); pg.addColorStop(0, '#6a8cff'); pg.addColorStop(0.6, '#2a3a8a'); pg.addColorStop(1, 'rgba(10,12,40,0)'); g.fillStyle = pg; g.beginPath(); g.arc(1300, 300, 230, 0, 6.283); g.fill(); g.strokeStyle = 'rgba(180,200,255,0.35)'; g.lineWidth = 6; g.beginPath(); g.ellipse(1300, 300, 330, 60, -0.3, 0, 6.283); g.stroke(); }
    if (th.stars) for (let i = 0; i < 220; i++) { g.globalAlpha = rnd() * 0.8 + 0.2; g.fillStyle = '#cfe0ff'; const s = rnd() < 0.1 ? 2 : 1; g.fillRect(rnd() * W, rnd() * H * 0.7, s, s); }
    g.globalAlpha = 1;
    // glow on horizon
    const hg = g.createRadialGradient(W / 2, H * 0.95, 50, W / 2, H * 0.95, W * 0.6);
    hg.addColorStop(0, th.haze.replace(/[\d.]+\)$/, '0.35)')); hg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = hg; g.fillRect(0, 0, W, H);
    // far silhouettes
    g = far.getContext('2d');
    g.fillStyle = th.far;
    if (th.interior) {
      for (let x = 0; x < W; x += 120) { g.fillRect(x, 0, 6, H); }
      for (let y = 80; y < H; y += 140) g.fillRect(0, y, W, 4);
      for (let i = 0; i < 18; i++) { const x = rnd() * W, y = 80 + rnd() * 500; g.fillStyle = '#0c2a32'; g.fillRect(x, y, 90, 56); g.fillStyle = th.light; g.globalAlpha = 0.25; for (let k = 0; k < 4; k++) g.fillRect(x + 8, y + 8 + k * 11, 30 + rnd() * 44, 3); g.globalAlpha = 1; g.fillStyle = th.far; }
    } else if (th.peaks) {
      // distant mountain range, snow caps / sunlit ridges
      const ridge = [];
      for (let x = -100; x <= W + 100; x += 170 + rnd() * 120) ridge.push([x, H - 260 - rnd() * 340]);
      g.beginPath(); g.moveTo(0, H);
      for (const [x, y] of ridge) g.lineTo(x, y);
      g.lineTo(W, H); g.fill();
      g.fillStyle = th.light; g.globalAlpha = th.snow ? 0.55 : 0.18;
      for (const [x, y] of ridge) { g.beginPath(); g.moveTo(x, y); g.lineTo(x - 34, y + 46); g.lineTo(x - 10, y + 38); g.lineTo(x + 6, y + 52); g.lineTo(x + 30, y + 40); g.closePath(); g.fill(); }
      g.globalAlpha = 1;
    } else if (th.voidring) {
      // floating debris rings around a dark core
      g.strokeStyle = th.light; g.lineWidth = 3;
      for (let i = 0; i < 5; i++) { g.globalAlpha = 0.08 + i * 0.03; g.beginPath(); g.ellipse(W / 2, H * 0.55, 260 + i * 120, 60 + i * 26, -0.12, 0, 6.283); g.stroke(); }
      g.globalAlpha = 1; g.fillStyle = th.far;
      for (let i = 0; i < 40; i++) { const a = rnd() * 6.283, rr = 300 + rnd() * 500; g.fillRect(W / 2 + Math.cos(a) * rr, H * 0.55 + Math.sin(a) * rr * 0.25, 10 + rnd() * 30, 6 + rnd() * 14); }
    } else if (th.cave) {
      g.beginPath(); g.moveTo(0, 0);
      for (let x = 0; x <= W; x += 60) g.lineTo(x, 120 + Math.sin(x * 0.01) * 60 + rnd() * 70);
      g.lineTo(W, 0); g.fill();
      g.beginPath(); g.moveTo(0, H);
      for (let x = 0; x <= W; x += 60) g.lineTo(x, H - 160 - rnd() * 140);
      g.lineTo(W, H); g.fill();
    } else {
      let x = 0;
      while (x < W) {
        const w = 40 + rnd() * 110, h = 140 + rnd() * 330;
        g.fillStyle = th.far; g.fillRect(x, H - h, w, h);
        if (themeId.startsWith('factory') && rnd() < 0.3) { g.fillRect(x + w * 0.3, H - h - 140, 18, 140); }
        g.fillStyle = th.light; g.globalAlpha = 0.35;
        for (let wy = H - h + 14; wy < H - 20; wy += 18) for (let wx = x + 6; wx < x + w - 8; wx += 14) if (rnd() < 0.18) g.fillRect(wx, wy, 5, 7);
        g.globalAlpha = 1;
        x += w + rnd() * 20;
      }
    }
    // mid layer: structures
    g = mid.getContext('2d');
    g.fillStyle = th.mid;
    if (th.spots) {
      // stadium stands
      g.beginPath(); g.moveTo(0, H * 0.55); g.lineTo(W, H * 0.55); g.lineTo(W, H); g.lineTo(0, H); g.fill();
      for (let i = 0; i < 900; i++) { g.fillStyle = rnd() < 0.5 ? '#141028' : '#1a1430'; g.beginPath(); g.arc(rnd() * W, H * 0.58 + rnd() * H * 0.4, 5 + rnd() * 3, 0, 6.283); g.fill(); }
      g.fillStyle = '#2a2050'; for (let i = 0; i < 6; i++) { const x = 100 + i * 320; g.fillRect(x, 60, 12, H * 0.5); g.fillRect(x - 30, 50, 72, 22); }
    } else if (th.snow) {
      for (let i = 0; i < 46; i++) {
        const x = rnd() * W, h = 70 + rnd() * 160, y = H - 40 - rnd() * 60;
        g.fillStyle = th.mid; g.beginPath(); g.moveTo(x, y - h); g.lineTo(x - h * 0.32, y); g.lineTo(x + h * 0.32, y); g.fill();
        g.fillStyle = 'rgba(220,240,255,0.25)'; g.beginPath(); g.moveTo(x, y - h); g.lineTo(x - h * 0.1, y - h * 0.7); g.lineTo(x + h * 0.1, y - h * 0.7); g.fill();
      }
      g.fillStyle = th.mid; g.fillRect(0, H - 60, W, 60);
    } else if (th.columns) {
      for (let i = 0; i < 9; i++) {
        const x = 60 + i * 200 + rnd() * 60, h = 160 + rnd() * 360, w = 44 + rnd() * 20;
        g.fillStyle = th.mid; g.fillRect(x, H - h, w, h); g.fillRect(x - 10, H - h, w + 20, 16);
        g.fillStyle = 'rgba(0,0,0,0.25)'; for (let k = 0; k < 4; k++) g.fillRect(x + 6 + k * (w / 4), H - h + 20, 3, h - 20);
        g.fillStyle = th.mid; if (rnd() < 0.5) { g.beginPath(); g.moveTo(x - 10, H - h); g.lineTo(x + w * 0.6, H - h - 30); g.lineTo(x + w + 10, H - h); g.fill(); }
      }
      g.fillRect(0, H - 50, W, 50);
    } else if (th.voidring) {
      for (let i = 0; i < 14; i++) { const x = rnd() * W, y = 100 + rnd() * 600, w = 40 + rnd() * 120; g.fillStyle = th.mid; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y + 6); g.lineTo(x + w * 0.7, y + 26 + rnd() * 30); g.lineTo(x + w * 0.2, y + 22); g.fill(); }
    } else if (!th.interior && !th.cave) {
      for (let i = 0; i < 7; i++) {
        const x = rnd() * W, h = 220 + rnd() * 300;
        g.fillRect(x, H - h, 26, h);
        g.fillRect(x - 60 + rnd() * 30, H - h, 160, 14);
        g.strokeStyle = th.mid; g.lineWidth = 3;
        for (let y = H - h + 20; y < H; y += 34) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + 26, y + 30); g.moveTo(x + 26, y); g.lineTo(x, y + 30); g.stroke(); }
        g.fillStyle = th.light; g.globalAlpha = 0.8; g.fillRect(x + 10, H - h - 6, 6, 6); g.globalAlpha = 1; g.fillStyle = th.mid;
      }
      for (let i = 0; i < 5; i++) { const y = 300 + rnd() * 400; g.fillRect(0, y, W, 10 + rnd() * 10); }
    } else if (th.interior) {
      for (let i = 0; i < 6; i++) { const x = rnd() * W; g.fillRect(x, 0, 40, H); g.fillStyle = th.light; g.globalAlpha = 0.15; g.fillRect(x + 18, 0, 4, H); g.globalAlpha = 1; g.fillStyle = th.mid; }
    } else {
      for (let i = 0; i < 10; i++) { const x = rnd() * W; g.beginPath(); g.moveTo(x - 60, H); g.lineTo(x, H - 200 - rnd() * 260); g.lineTo(x + 60, H); g.fill(); }
    }
    const out = { sky, far, mid, th };
    bgCache.set(themeId, out);
    return out;
  }

  // ---- auto-dressing: sprinkle small themed clutter on every free static floor so no surface looks bare ----
  const DRESS = {
    factory: ['barrel', 'crate', 'pallet', 'cone', 'tires', 'vent'], factory2: ['barrel', 'pallet', 'crate', 'tires', 'cone'], warehouse: ['pallet', 'crate', 'barrel', 'cone', 'sandbags'],
    night: ['cone', 'barrel', 'tires', 'plant'], night2: ['cone', 'barrel', 'pallet', 'tires'], rooftops: ['ac', 'antenna', 'plant', 'cone', 'vent'],
    lab: ['console', 'plant', 'crate', 'cable'], server: ['console', 'cable', 'crate', 'plant'], space: ['console', 'crate', 'cable', 'barrel'],
    lava: ['rubble', 'crystal', 'skeleton', 'torch'], storm: ['rubble', 'grass', 'sandbags', 'barrel'], stadium: ['cone', 'tires', 'sandbags', 'barrel'],
    desert: ['rubble', 'tires', 'skeleton', 'sandbags', 'grass'], pit: ['rubble', 'barrel', 'cone', 'crate'], shaft: ['rubble', 'barrel', 'cone', 'pallet'],
    snow: ['snowman', 'rubble', 'crystal', 'barrel'], neon: ['crystal', 'plant', 'cone'], void: ['crystal', 'rubble'],
    ruins: ['rubble', 'fern', 'grass', 'torch', 'vine'], temple: ['fern', 'grass', 'rubble', 'torch'], sewer: ['barrel', 'rubble', 'grass', 'crate'],
  };
  const MOVING = ['swing', 'crusher', 'sink', 'fan', 'crane', 'piston', 'tramp', 'crumble', 'lift', 'conveyor', 'hp', 'oneWay'];
  function autoDress(def, b) {
    const kinds = DRESS[def.bg]; if (!kinds) return;
    let seed = 0; for (const ch of def.id) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
    const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    const props = (b.props = b.props || []);
    const taken = props.filter((p) => (p.layer || 'mid') !== 'bg').map((p) => p.x).concat((b.spawns || []).map((sp) => sp.x || 0));
    for (const R of b.rects) {
      if (R.w < 120 || R.h < 14 || MOVING.some((k) => R[k] !== undefined && R[k] !== false)) continue;
      const max = Math.floor(R.w / 150) + 1; let placed = 0;
      for (let x0 = R.x + 34; x0 < R.x + R.w - 34 && placed < max; x0 += 90) {
        const x = Math.round(x0 + rnd() * 40);
        if (x > R.x + R.w - 30 || rnd() < 0.3) continue;
        if (taken.some((tx) => Math.abs(tx - x) < 44)) continue;
        // a wall or block sitting on this spot? then it's not free floor
        if (b.rects.some((o) => o !== R && o.y < R.y && o.y + o.h > R.y - 50 && o.x < x + 24 && o.x + o.w > x - 24)) continue;
        taken.push(x); placed++;
        props.push(D(kinds[Math.floor(rnd() * kinds.length)], x, R.y, { flip: rnd() < 0.5, auto: true }));
      }
    }
  }

  const Arena = (BR.Arena = {
    current: null,
    lightOf(world) { const th = world && world.arena ? THEMES[world.arena.bg] : null; return th ? th.light : '#22e5ff'; },
    load(def, world) {
      const b = def.build();
      autoDress(def, b);
      for (const r of b.rects) { r.baseY = r.y; r.baseX = r.x; }
      world.rects = b.rects;
      world.props = (b.props || []).map((p) => Object.assign({}, p));
      world.hazards = (b.hazards || []).map((h) => Object.assign({}, h));
      world.spawns = b.spawns;
      world.arenaT = 0;
      // put moving platforms where they really are at t=0, then resolve spawns that ride on them
      if (def.update) def.update(0, world, 0);
      for (const r of world.rects) { r.dx = 0; r.dy = 0; }
      world.spawns = b.spawns.map((sp) => (sp.rect !== undefined ? { x: world.rects[sp.rect].x + sp.ox, y: world.rects[sp.rect].y + sp.oy } : sp));
      world.lavaY = b.lavaY || null;
      world.pitStyle = !!b.pit;
      world.lavaStyle = b.lavaStyle || null;
      if (def.gravScale) world.mods.gravScale = def.gravScale;
      if (def.wind) world.mods.wind = def.wind;
      world.arena = def;
      world.view = { x: 0, y: 0, w: 1280, h: 720 };
      world.bounds = BR.KILL_BOUNDS;
      world.arenaT = 0;
      world.weather = [];
      world.windX = 0;
      Arena.current = def;
      buildBg(def.bg);
      const prevExplode = world.onExplodeBase;
      world.onExplode = (x, y, rad, src) => { if (def.onExplode) def.onExplode(world, x, y, rad); if (world.onExplodeMode) world.onExplodeMode(x, y, rad, src); };
    },
    update(dt, world) {
      const def = world.arena;
      if (!def) return;
      world.arenaT += dt;
      const t = world.arenaT;
      for (const r of world.rects) { r.dx = 0; r.dy = 0; }
      if (def.update) def.update(dt, world, t);
      if (world.modUpdateRects) world.modUpdateRects(dt, world);
      // platform velocity (px/s) so bots can predict where a moving platform will be
      if (dt > 0) for (const r of world.rects) { r.vx = r.dx / dt; r.vy = r.dy / dt; }
      // hazards
      world.windX = 0;
      for (const h of world.hazards) {
        if (h.type === 'laser') {
          const ph = (t + h.phase) % h.period;
          const ready = hazardClock(world) > HAZARD_GRACE;
          h.warn = ready && ph > h.period - h.on - 0.7 && ph < h.period - h.on;
          h.active = ready && ph >= h.period - h.on;
          h.untilOn = h.warn ? h.period - h.on - ph : 99;
          if (h.active) {
            for (const r of world.robots) {
              if (!r.alive) continue;
              if (r.hitTest(h.x0, h.y0, h.x1, h.y1, 2)) hazardKill(world, r, 'laser');
            }
          }
        }
        if (h.type === 'wind') {
          const ph = t % h.period;
          const dir = Math.floor(t / h.period) % 2 ? -1 : 1;
          const strength = ph < 1 ? ph : ph > h.period - 1 ? h.period - ph : 1;
          h.dir = dir; h.strength = strength;
          world.windX = dir * strength * 650;
        }
      }
      if (world.mods.wind) world.windX += world.mods.wind;
      if (world.windX) {
        for (const r of world.robots) for (const p of r.pts) p.ax += world.windX * (r.alive ? 0.9 : 1.1);
        for (const p of world.projectiles) if (p.g) p.vx += world.windX * 0.5 * dt;
      }
      // lava
      const lavaY = Math.min(world.lavaY || Infinity, world.mods.lavaY || Infinity);
      if (lavaY !== Infinity) {
        for (const r of world.robots) { if (r.alive && (r.pts[9].y > lavaY || r.pts[11].y > lavaY || r.center().y > lavaY)) hazardKill(world, r, world.pitStyle && lavaY === world.lavaY ? 'crush' : 'lava'); }
        for (const p of world.projectiles) if (p.y > lavaY + 10 && !p.dead) { p.dead = true; if (BR.Fx) BR.Fx.emit('smoke', p.x, lavaY, { n: 3 }); }
        for (const c of world.crates) if (c.y > lavaY) c.dead = true;
        if (BR.Fx && Math.random() < 0.3 && !(world.pitStyle && lavaY === world.lavaY)) BR.Fx.emit('fire', BR.rand(0, 1280), lavaY + 6, { n: 1, scale: 0.6, speed: 0.2 });
      }
    },

    drawBg(ctx, cam, world) {
      const def = world.arena;
      if (def && hasDoc && BR.lastSideBg !== def.bg && THEMES[def.bg]) { BR.lastSideBg = def.bg; const s = THEMES[def.bg].sky; document.body.style.setProperty('background', 'linear-gradient(180deg,' + s[0] + ',' + s[1] + ' 60%,' + s[2] + ')', 'important'); }
      const bg = def ? buildBg(def.bg) : null;
      if (!bg) { ctx.fillStyle = '#0b0f1a'; ctx.fillRect(0, 0, 1280, 720); return; }
      ctx.drawImage(bg.sky, (cam.x - 640) * 0.02 - 260, (cam.y - 360) * 0.02 - 90);
      const lay = (img, d) => {
        const z = 1 + (cam.zoom - 1) * d;
        const w = 1800 * z, h = 900 * z;
        ctx.drawImage(img, 640 - w / 2 - (cam.x - 640) * d, 360 - h / 2 - (cam.y - 360) * d + 40, w, h);
      };
      if (bg.th.scroll) {
        // scrolling scenery (moving train): draw each layer twice and wrap
        for (const [img, d, sp] of [[bg.far, 0.15, 0.3], [bg.mid, 0.35, 1]]) { const off = (world.time * bg.th.scroll * sp) % 1800; ctx.drawImage(img, -off, 40); ctx.drawImage(img, 1800 - off, 40); }
      } else {
        lay(bg.far, 0.15);
        lay(bg.mid, 0.35);
      }
      const th = bg.th;
      const t = world.time;
      // drifting motes: the air of an arena is never completely still
      if (!BR.Fx || BR.Fx.quality !== 'low') {
        ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = '#dfe8ff';
        const md = (v, m) => ((v % m) + m) % m;
        for (let i = 0; i < 26; i++) {
          const sp = 6 + (i % 5) * 4, sz = 1.5 + (i % 3);
          const x = md(i * 151.7 + t * sp + Math.sin(t * 0.4 + i) * 30 - (cam.x - 640) * 0.1, 1320) - 20, y = md(i * 97.3 - t * sp * 0.4 - (cam.y - 360) * 0.1, 760) - 20;
          ctx.globalAlpha = 0.12 + 0.1 * Math.sin(t * 1.3 + i * 2.1); ctx.fillRect(x, y, sz, sz);
        }
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      }
      if (th.spots) {
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 4; i++) {
          const a = Math.sin(t * 0.5 + i * 1.7) * 0.4;
          const x = 160 + i * 320;
          const gr = ctx.createLinearGradient(x, 0, x + Math.sin(a) * 600, 720);
          gr.addColorStop(0, i % 2 ? 'rgba(255,79,216,0.09)' : 'rgba(34,229,255,0.09)'); gr.addColorStop(0.8, 'rgba(0,0,0,0)');
          ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(x - 8, 0); ctx.lineTo(x + 8, 0); ctx.lineTo(x + Math.sin(a) * 600 + 90, 720); ctx.lineTo(x + Math.sin(a) * 600 - 90, 720); ctx.fill();
        }
        ctx.globalCompositeOperation = 'source-over';
      }
      if (th.rain) {
        ctx.strokeStyle = 'rgba(170,200,255,0.22)'; ctx.lineWidth = 1;
        ctx.beginPath();
        const wind = (world.windX || 0) / 900;
        for (let i = 0; i < 90; i++) { const x = (i * 137 + t * (300 + wind * 400)) % 1400 - 60, y = (i * 263 + t * 900) % 760 - 20; ctx.moveTo(x, y); ctx.lineTo(x - 6 - wind * 18, y + 18); }
        ctx.stroke();
        if ((t % 7) < 0.12) { ctx.fillStyle = 'rgba(200,220,255,0.12)'; ctx.fillRect(0, 0, 1280, 720); }
      }
      if (th.snow) {
        ctx.fillStyle = 'rgba(235,245,255,0.75)';
        for (let i = 0; i < 110; i++) {
          const s = 1 + (i % 3), sp = 30 + (i % 5) * 14;
          const x = ((i * 151 + Math.sin(t * 0.8 + i) * 30 + t * 18) % 1360 + 1360) % 1360 - 40, y = (i * 233 + t * sp) % 760 - 20;
          ctx.fillRect(x, y, s, s);
        }
      }
      const hiQ = !BR.Fx || BR.Fx.quality !== 'low';
      if (hiQ) {
        ctx.globalCompositeOperation = 'lighter';
        // slow light shafts from above, tinted by the arena's key light
        if (!th.spots && !th.rain) {
          for (let i = 0; i < 3; i++) {
            const x = 220 + i * 420 + Math.sin(t * 0.13 + i * 2.1) * 60, sk = 260 + i * 40;
            const pulse = 0.55 + Math.sin(t * 0.4 + i * 1.3) * 0.2;
            const gr = ctx.createLinearGradient(0, 0, 0, 720);
            gr.addColorStop(0, th.light); gr.addColorStop(0.75, 'rgba(0,0,0,0)');
            ctx.globalAlpha = 0.07 * pulse; ctx.fillStyle = gr;
            ctx.beginPath(); ctx.moveTo(x - 30, -10); ctx.lineTo(x + 40, -10); ctx.lineTo(x + sk + 130, 720); ctx.lineTo(x + sk - 70, 720); ctx.fill();
          }
        }
        // floating dust / embers drifting through the light
        const g = BR.Fx && BR.Fx.glowSprite(th.light, 8);
        if (g) for (let i = 0; i < 36; i++) {
          const sp = 8 + (i % 5) * 5, x = ((i * 353 + t * sp * (i % 2 ? 1 : -0.6)) % 1400 + 1400) % 1400 - 60;
          const y = ((i * 197 - t * (6 + (i % 3) * 4)) % 760 + 760) % 760 - 20 + Math.sin(t * 0.7 + i) * 8;
          const s = 2 + (i % 4) * 1.5;
          ctx.globalAlpha = 0.25 + 0.2 * Math.sin(t * 1.3 + i * 0.9);
          ctx.drawImage(g, x - s, y - s, s * 2, s * 2);
        }
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      }
      // haze
      ctx.fillStyle = th.haze; ctx.fillRect(0, 0, 1280, 720);
    },

    drawWorldBack(ctx, world) {
      if (BR.Decor) BR.Decor.drawProps(ctx, world, 'bg');
      // chains for swinging platforms, crane cables
      for (const r of world.rects) {
        if (r.off) continue;
        if (r.chain && !r.falling) {
          ctx.strokeStyle = '#3a4560'; ctx.lineWidth = 3; ctx.setLineDash([5, 3]);
          ctx.beginPath(); ctx.moveTo(r.swing.cx + r.w * 0.2, r.baseY - 400); ctx.lineTo(r.x + r.w * 0.2, r.y);
          ctx.moveTo(r.swing.cx + r.w * 0.8, r.baseY - 400); ctx.lineTo(r.x + r.w * 0.8, r.y); ctx.stroke(); ctx.setLineDash([]);
        }
        if (r.crane) {
          ctx.fillStyle = '#1c2438'; ctx.fillRect(0, 70, 1280, 18);
          ctx.fillStyle = '#f5c542'; for (let x = 0; x < 1280; x += 40) ctx.fillRect(x, 70, 20, 4);
          ctx.strokeStyle = '#4a5470'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(r.x + 40, 88); ctx.lineTo(r.x + 30, r.y); ctx.moveTo(r.x + r.w - 40, 88); ctx.lineTo(r.x + r.w - 30, r.y); ctx.stroke();
          ctx.fillStyle = '#2a3350'; ctx.fillRect(r.x + 20, 82, r.w - 40, 16);
        }
        if (r.lift) {
          // guide rails the whole height of the shaft
          const L = r.lift, top = r.baseY - L.amp - 120, bot = r.baseY + L.amp + 60;
          for (const gx of [r.x - 6, r.x + r.w + 2]) {
            ctx.fillStyle = '#141925'; ctx.fillRect(gx, top, 4, bot - top);
            ctx.fillStyle = '#3a4460'; ctx.fillRect(gx + 1, top, 1, bot - top);
            ctx.fillStyle = '#262e44'; for (let y = top + 20; y < bot; y += 60) ctx.fillRect(gx - 3, y, 10, 5);
          }
          // pulley at the top, turning as the car moves
          const px = r.x + r.w / 2, py = Math.max(40, top - 10), ang = (r.y - r.baseY) / 22;
          ctx.strokeStyle = '#3a4258'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(px - 16, py); ctx.lineTo(px - 16, r.y - 78); ctx.moveTo(px + 16, py); ctx.lineTo(px + 16, r.y - 78); ctx.stroke();
          ctx.fillStyle = '#1c2232'; ctx.fillRect(px - 40, py - 30, 80, 10);
          ctx.fillStyle = '#2a3248'; ctx.beginPath(); ctx.arc(px, py, 20, 0, 6.283); ctx.fill();
          ctx.strokeStyle = '#5a6684'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(px, py, 20, 0, 6.283); ctx.stroke();
          ctx.beginPath(); for (let k = 0; k < 4; k++) { const a = ang + k * Math.PI / 2; ctx.moveTo(px, py); ctx.lineTo(px + Math.cos(a) * 18, py + Math.sin(a) * 18); } ctx.stroke();
          ctx.fillStyle = '#9aa6c4'; ctx.beginPath(); ctx.arc(px, py, 4, 0, 6.283); ctx.fill();
          // counterweight riding the other way on its own cable
          const cwY = r.baseY - 60 - (r.y - r.baseY), cwx = r.x + r.w + 14;
          ctx.strokeStyle = '#2e3548'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cwx + 8, py); ctx.lineTo(cwx + 8, cwY); ctx.stroke();
          ctx.fillStyle = '#20263a'; ctx.fillRect(cwx, cwY, 16, 46);
          ctx.fillStyle = '#f5c542'; for (let y = cwY + 6; y < cwY + 44; y += 10) ctx.fillRect(cwx + 2, y, 12, 3);
          // the car: hanger beam, side posts, back mesh, warning lamp
          const cy = r.y - 78;
          ctx.fillStyle = 'rgba(20,24,36,0.55)'; ctx.fillRect(r.x + 6, cy + 8, r.w - 12, 70);
          ctx.strokeStyle = 'rgba(90,102,132,0.35)'; ctx.lineWidth = 1; ctx.beginPath();
          for (let x = r.x + 18; x < r.x + r.w - 8; x += 14) { ctx.moveTo(x, cy + 8); ctx.lineTo(x, r.y); }
          ctx.stroke();
          ctx.fillStyle = '#2a3046'; ctx.fillRect(r.x + 2, cy, r.w - 4, 9); ctx.fillRect(r.x + 2, cy, 6, 78); ctx.fillRect(r.x + r.w - 8, cy, 6, 78);
          ctx.fillStyle = '#f5c542'; for (let x = r.x + 6; x < r.x + r.w - 10; x += 22) ctx.fillRect(x, cy + 3, 11, 3);
          const moving = Math.abs(r.vy || 0) > 15, blink = moving && Math.sin(world.time * 14) > 0;
          ctx.fillStyle = blink ? '#ffb020' : '#4a3a10'; ctx.beginPath(); ctx.arc(px, cy - 3, 5, Math.PI, 0); ctx.fill();
          if (blink) { const gl = BR.Fx && BR.Fx.glowSprite ? BR.Fx.glowSprite('#ffb020', 24) : null; if (gl) { ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(gl, px - 24, cy - 27, 48, 48); ctx.globalCompositeOperation = 'source-over'; } }
          // floor indicators at the top and bottom of the run: green when the car is there
          for (const [ly, lab] of [[r.baseY - L.amp, '▲'], [r.baseY + L.amp, '▼']]) {
            const here = Math.abs(r.y - ly) < 8;
            ctx.fillStyle = '#10141e'; ctx.fillRect(r.x + r.w + 26, ly - 46, 20, 20);
            ctx.fillStyle = here ? '#7dff5a' : '#3a2020'; ctx.font = '12px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(lab, r.x + r.w + 36, ly - 31);
          }
          ctx.textAlign = 'left';
        }
        if (r.crusher) {
          ctx.fillStyle = '#1c2236'; ctx.fillRect(r.x + r.w / 2 - 14, 0, 28, r.y);
          ctx.fillStyle = 'rgba(245,197,66,0.4)'; for (let y = 0; y < r.y; y += 26) ctx.fillRect(r.x + r.w / 2 - 14, y, 28, 3);
        }
      }
      // lasers (emitters + beams)
      for (const h of world.hazards) {
        if (h.type !== 'laser') continue;
        ctx.fillStyle = '#2a3046';
        ctx.fillRect(h.x0 - 9, h.y0 - 9, 18, 18); ctx.fillRect(h.x1 - 9, h.y1 - 9, 18, 18);
        if (h.warn) {
          ctx.strokeStyle = 'rgba(255,59,92,' + (0.25 + Math.sin(world.time * 40) * 0.2) + ')'; ctx.lineWidth = 1; ctx.setLineDash([4, 6]);
          ctx.beginPath(); ctx.moveTo(h.x0, h.y0); ctx.lineTo(h.x1, h.y1); ctx.stroke(); ctx.setLineDash([]);
        }
        if (h.active) {
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = 'rgba(255,59,92,0.35)'; ctx.lineWidth = 16 + Math.random() * 3;
          ctx.beginPath(); ctx.moveTo(h.x0, h.y0); ctx.lineTo(h.x1, h.y1); ctx.stroke();
          ctx.strokeStyle = '#ff3b5c'; ctx.lineWidth = 5; ctx.stroke();
          ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6; ctx.stroke();
          ctx.globalCompositeOperation = 'source-over';
        }
      }
    },

    drawRects(ctx, world) {
      const th = world.arena ? (THEMES[world.arena.bg] || THEMES.night) : THEMES.night;
      const t = world.time;
      const hiQ = !BR.Fx || BR.Fx.quality !== 'low';
      // soft drop shadows cast on the backdrop (drawn first so they only darken what is behind)
      if (hiQ) {
        ctx.fillStyle = '#000';
        for (const [ox, oy, a] of [[5, 7, 0.2], [11, 15, 0.12], [18, 24, 0.06]]) {
          ctx.globalAlpha = a;
          for (const r of world.rects) if (!r.off && r.w > 20) ctx.fillRect(r.x + ox, r.y + oy, r.w, r.h);
        }
        ctx.globalAlpha = 1;
      }
      for (const r of world.rects) {
        if (r.off) continue;
        const st = r.style || (r.oneWay ? 'thin' : 'steel');
        ctx.save();
        if (r.shakeT > 0) { r.shakeT -= 1 / 60; ctx.translate(BR.rand(-2, 2), BR.rand(-2, 2)); }
        if (r.oneWay && BR.Decor && BR.Decor.drawRect(ctx, r, 'plank', th.light, null, th.ow || 'grate')) {
          glowEdge(ctx, r, th.light, 0.8);
        } else if (r.oneWay) {
          ctx.fillStyle = '#05070c'; ctx.fillRect(r.x - 1, r.y - 1, r.w + 2, r.h + 2);
          ctx.fillStyle = '#2a3350'; ctx.fillRect(r.x, r.y, r.w, r.h);
          ctx.fillStyle = '#39456a'; ctx.fillRect(r.x, r.y, r.w, 3);
          ctx.fillStyle = '#05070c'; for (let x = r.x + 8; x < r.x + r.w - 6; x += 16) ctx.fillRect(x, r.y + 5, 6, r.h - 7);
          glowEdge(ctx, r, th.light, 0.8);
        } else if (st === 'conveyor') {
          ctx.fillStyle = '#05070c'; ctx.fillRect(r.x - 2, r.y - 2, r.w + 4, r.h + 4);
          ctx.fillStyle = '#20263a'; ctx.fillRect(r.x, r.y, r.w, r.h);
          const off = (t * r.conveyor) % 20;
          ctx.save(); ctx.beginPath(); ctx.rect(r.x, r.y, r.w, 6); ctx.clip();
          ctx.fillStyle = '#f5c542';
          for (let x = r.x - 20 + ((off % 20) + 20) % 20; x < r.x + r.w; x += 20) { ctx.beginPath(); ctx.moveTo(x, r.y); ctx.lineTo(x + 8, r.y); ctx.lineTo(x + (r.conveyor > 0 ? 14 : 2), r.y + 6); ctx.lineTo(x + (r.conveyor > 0 ? 6 : -6), r.y + 6); ctx.fill(); }
          ctx.restore();
          ctx.fillStyle = '#39456a'; for (let i = 0; i < 2; i++) { ctx.beginPath(); ctx.arc(i ? r.x + r.w - 9 : r.x + 9, r.y + r.h / 2 + 2, 7, 0, 6.283); ctx.fill(); }
        } else if (st === 'crusher') {
          ctx.fillStyle = '#05070c'; ctx.fillRect(r.x - 2, r.y - 2, r.w + 4, r.h + 4);
          const g = ctx.createLinearGradient(0, r.y, 0, r.y + r.h); g.addColorStop(0, '#4a5268'); g.addColorStop(1, '#262c3c');
          ctx.fillStyle = g; ctx.fillRect(r.x, r.y, r.w, r.h);
          ctx.save(); ctx.beginPath(); ctx.rect(r.x, r.y + r.h - 12, r.w, 12); ctx.clip();
          for (let x = r.x - 12; x < r.x + r.w; x += 16) { ctx.fillStyle = '#f5c542'; ctx.beginPath(); ctx.moveTo(x, r.y + r.h); ctx.lineTo(x + 8, r.y + r.h); ctx.lineTo(x + 20, r.y + r.h - 12); ctx.lineTo(x + 12, r.y + r.h - 12); ctx.fill(); }
          ctx.restore();
          if (r.warn) { ctx.fillStyle = 'rgba(255,59,92,' + (0.4 + Math.sin(t * 40) * 0.3) + ')'; ctx.fillRect(r.x, r.y + r.h - 3, r.w, 3); }
        } else {
          const colors = {
            roof: ['#1c2133', '#2a3148', '#3c4664'], steel: ['#1a1f30', '#283049', '#3b4767'], lab: ['#0f2028', '#16303a', '#215060'],
            rock: ['#1a0e0c', '#2c1712', '#4a2418'], pipe: ['#22293e', '#323c5a', '#4c5a80'], crane: ['#2a2a1c', '#4a4626', '#7a6c2a'],
            arena: ['#151226', '#211c3c', '#332b5c'], fan: ['#1a2030', '#283049', '#3b4767'],
            train: ['#2a1c18', '#4a2e22', '#7a4a2e'], sign: ['#2a2a10', '#6a6020', '#f5c542'], piston: ['#1a1e2a', '#3a4258', '#ff3b5c'],
            ice: ['#3a6a8c', '#7ab8dc', '#e8f8ff'], snowrock: ['#1c2232', '#3a4458', '#eef6ff'], tramp: ['#1a1030', '#3a1a5a', '#ff4fd8'],
            stone: ['#2a1c1c', '#4a3430', '#8a6a58'], crumble: ['#2a201c', '#5a4636', '#a88a6a'], lift: ['#22201a', '#4a4430', '#f5c542'],
          }[st] || ['#1a1f30', '#283049', '#3b4767'];
          const tex = st !== 'tramp' && st !== 'fan' && BR.Decor && BR.Decor.drawRect(ctx, r, st, th.light, { topper: th.top });
          if (!tex) {
          ctx.fillStyle = '#05070c'; ctx.fillRect(r.x - 2, r.y - 2, r.w + 4, r.h + 4);
          const g = ctx.createLinearGradient(0, r.y, 0, r.y + Math.min(r.h, 120));
          g.addColorStop(0, colors[2]); g.addColorStop(0.15, colors[1]); g.addColorStop(1, colors[0]);
          ctx.fillStyle = g; ctx.fillRect(r.x, r.y, r.w, r.h);
          }
          if (!tex && r.h > 30) {
            ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2;
            for (let x = r.x + 60; x < r.x + r.w - 10; x += 80) { ctx.beginPath(); ctx.moveTo(x, r.y + 6); ctx.lineTo(x, r.y + r.h); ctx.stroke(); }
            ctx.fillStyle = colors[2];
            for (let x = r.x + 10; x < r.x + r.w - 5; x += 40) { ctx.beginPath(); ctx.arc(x, r.y + 12, 1.8, 0, 6.283); ctx.fill(); }
          }
          if (!tex && st === 'rock') { ctx.fillStyle = 'rgba(255,90,31,0.25)'; ctx.fillRect(r.x, r.y + r.h - 4, r.w, 4); }
          if (st === 'ice') {
            // glossy streaks + icicles hanging off the edge
            ctx.fillStyle = tex ? 'rgba(0,0,0,0)' : 'rgba(255,255,255,0.35)';
            for (let x = r.x + 30; x < r.x + r.w - 40; x += 110) { ctx.beginPath(); ctx.moveTo(x, r.y + 5); ctx.lineTo(x + 40, r.y + 5); ctx.lineTo(x + 30, r.y + 9); ctx.lineTo(x - 10, r.y + 9); ctx.fill(); }
            ctx.fillStyle = 'rgba(200,235,255,0.8)';
            for (let x = r.x + 12; x < r.x + r.w - 8; x += 26) { const l = 6 + ((x * 7) % 13); ctx.beginPath(); ctx.moveTo(x, r.y + r.h); ctx.lineTo(x + 7, r.y + r.h); ctx.lineTo(x + 3.5, r.y + r.h + l); ctx.fill(); }
          }
          if (st === 'snowrock' && !tex) { ctx.fillStyle = '#eef6ff'; ctx.beginPath(); ctx.moveTo(r.x - 2, r.y + 8); ctx.quadraticCurveTo(r.x + r.w / 2, r.y - 8, r.x + r.w + 2, r.y + 8); ctx.lineTo(r.x + r.w + 2, r.y); ctx.lineTo(r.x - 2, r.y); ctx.fill(); }
          if (st === 'tramp') {
            // springy fabric that dips when someone bounces, on a sturdy frame with legs
            const d = (r.squish || 0) * 8;
            ctx.fillStyle = '#2a2f44'; ctx.fillRect(r.x + 8, r.y + r.h, 8, 46); ctx.fillRect(r.x + r.w - 16, r.y + r.h, 8, 46);
            ctx.fillStyle = '#ff4fd8'; ctx.globalAlpha = 0.25 + (r.squish || 0) * 0.5; ctx.fillRect(r.x - 6, r.y - 2, r.w + 12, 3); ctx.globalAlpha = 1;
            ctx.fillStyle = '#05070c'; ctx.fillRect(r.x, r.y, r.w, r.h);
            ctx.fillStyle = '#ff4fd8'; ctx.beginPath(); ctx.moveTo(r.x, r.y); ctx.quadraticCurveTo(r.x + r.w / 2, r.y + d * 2, r.x + r.w, r.y); ctx.lineTo(r.x + r.w, r.y + 5); ctx.quadraticCurveTo(r.x + r.w / 2, r.y + 5 + d * 2, r.x, r.y + 5); ctx.fill();
            ctx.strokeStyle = '#8a8fb0'; ctx.lineWidth = 2;
            for (let x = r.x + 10; x < r.x + r.w; x += 20) { ctx.beginPath(); for (let k = 0; k <= 6; k++) ctx.lineTo(x + (k % 2 ? 4 : -4), r.y + 6 + k * (r.h - 6) / 6); ctx.stroke(); }
          }
          if (st === 'crumble' || st === 'stone') {
            ctx.strokeStyle = tex ? 'rgba(0,0,0,0)' : 'rgba(0,0,0,0.45)'; ctx.lineWidth = 1.5;
            ctx.beginPath();
            for (let x = r.x + 24; x < r.x + r.w - 10; x += 46) { ctx.moveTo(x, r.y + 3); ctx.lineTo(x - 6, r.y + Math.min(r.h, 40) * 0.5); ctx.lineTo(x + 4, r.y + Math.min(r.h, 40)); }
            ctx.stroke();
            if (r.warn) { const k = Math.min(1, r.cT || 0); ctx.strokeStyle = 'rgba(255,180,90,' + (0.4 + k * 0.6) + ')'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(r.x + r.w * 0.2, r.y); ctx.lineTo(r.x + r.w * 0.35, r.y + r.h * 0.6); ctx.lineTo(r.x + r.w * 0.55, r.y + r.h * 0.3); ctx.lineTo(r.x + r.w * 0.8, r.y + r.h); ctx.stroke(); }
          }
          if (st === 'lift' && !tex) { ctx.fillStyle = '#0a0a06'; for (let x = r.x; x < r.x + r.w; x += 24) { ctx.beginPath(); ctx.moveTo(x, r.y + r.h); ctx.lineTo(x + 12, r.y + r.h); ctx.lineTo(x + 24, r.y + 8); ctx.lineTo(x + 12, r.y + 8); ctx.fill(); } }
          if (st === 'crane' && !tex) { ctx.fillStyle = '#0a0a06'; for (let x = r.x; x < r.x + r.w; x += 24) { ctx.beginPath(); ctx.moveTo(x, r.y + r.h); ctx.lineTo(x + 12, r.y + r.h); ctx.lineTo(x + 24, r.y + 6); ctx.lineTo(x + 12, r.y + 6); ctx.fill(); } }
          if (st === 'fan') {
            const h = world.hazards.find((z) => z.type === 'wind');
            const spin = h ? world.arenaT * 20 * (h.dir === r.fan ? h.strength : 0.1) : 0;
            ctx.save(); ctx.translate(r.x + r.w / 2, r.y + r.h / 2);
            ctx.fillStyle = '#05070c'; ctx.beginPath(); ctx.arc(0, 0, 26, 0, 6.283); ctx.fill();
            ctx.rotate(spin); ctx.fillStyle = '#9fe8ff';
            for (let i = 0; i < 4; i++) { ctx.rotate(Math.PI / 2); ctx.beginPath(); ctx.ellipse(12, 0, 12, 4, 0.3, 0, 6.283); ctx.fill(); }
            ctx.restore();
          }
          // bevel: lit top-left, shaded bottom, faint light spill from the theme's key light
          if (hiQ && !tex && r.h >= 14) {
            ctx.fillStyle = 'rgba(255,255,255,0.07)'; ctx.fillRect(r.x, r.y + 2, 2, r.h - 2);
            ctx.fillStyle = 'rgba(0,0,0,0.32)'; ctx.fillRect(r.x + r.w - 2, r.y + 2, 2, r.h - 2); ctx.fillRect(r.x, r.y + r.h - 4, r.w, 4);
            const sp = ctx.createLinearGradient(0, r.y, 0, r.y + Math.min(26, r.h));
            sp.addColorStop(0, th.light); sp.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.globalAlpha = 0.13; ctx.fillStyle = sp; ctx.fillRect(r.x, r.y, r.w, Math.min(26, r.h)); ctx.globalAlpha = 1;
          }
          glowEdge(ctx, r, st === 'rock' ? '#ff5a1f' : st === 'tramp' ? '#ff4fd8' : th.light, 1);
          if (r.chain) { ctx.fillStyle = '#05070c'; ctx.fillRect(r.x + r.w * 0.2 - 4, r.y - 4, 8, 6); ctx.fillRect(r.x + r.w * 0.8 - 4, r.y - 4, 8, 6); if (r.hp < 80) { ctx.fillStyle = '#ff3b5c'; ctx.fillRect(r.x, r.y + r.h - 3, r.w * Math.max(0, r.hp / 160), 3); } }
        }
        ctx.restore();
      }
      if (BR.Decor) BR.Decor.drawProps(ctx, world, 'mid');
      // wind streaks
      if (world.windX && BR.Fx) {
        ctx.strokeStyle = 'rgba(200,235,255,0.35)'; ctx.lineWidth = 1.5;
        ctx.beginPath();
        const dir = Math.sign(world.windX);
        for (let i = 0; i < 26; i++) { const y = (i * 53) % 700 + 10; const x = ((i * 211 + world.time * 900 * dir) % 1500 + 1500) % 1500 - 100; ctx.moveTo(x, y); ctx.lineTo(x - dir * (30 + Math.abs(world.windX) / 30), y); }
        ctx.stroke();
      }
    },

    drawWorldFront(ctx, world) {
      if (BR.Decor) BR.Decor.drawProps(ctx, world, 'fg');
      if (world.arena && world.arena.id === 'loop' && !(world.mods.lavaY < 800)) {
        // shimmering gates: fall through the bottom one, come out of the top one
        const t = world.time;
        ctx.globalCompositeOperation = 'lighter';
        for (const [y, dir] of [[792, -1], [-130, 1]]) {
          const g = ctx.createLinearGradient(0, y - 60 * -dir, 0, y);
          g.addColorStop(0, 'rgba(185,138,255,0)'); g.addColorStop(1, 'rgba(185,138,255,0.35)');
          ctx.fillStyle = g; ctx.fillRect(-600, Math.min(y, y - 60 * -dir), 2500, 60);
          ctx.strokeStyle = 'rgba(220,200,255,0.55)'; ctx.lineWidth = 2; ctx.beginPath();
          for (let x = -600; x <= 1900; x += 24) ctx.lineTo(x, y + Math.sin(x * 0.02 + t * 3) * 3);
          ctx.stroke();
        }
        ctx.globalCompositeOperation = 'source-over';
      }
      const lavaY = Math.min(world.lavaY || Infinity, world.mods.lavaY || Infinity);
      if (lavaY !== Infinity && world.pitStyle && lavaY === world.lavaY) {
        // spike pit
        ctx.fillStyle = '#0a0c12'; ctx.fillRect(-600, lavaY + 10, 2500, 900);
        for (let x = -600; x < 1900; x += 22) { ctx.fillStyle = '#3a4150'; ctx.beginPath(); ctx.moveTo(x, lavaY + 12); ctx.lineTo(x + 11, lavaY - 16); ctx.lineTo(x + 22, lavaY + 12); ctx.fill(); ctx.fillStyle = '#c9d3e3'; ctx.beginPath(); ctx.moveTo(x + 9, lavaY - 8); ctx.lineTo(x + 11, lavaY - 16); ctx.lineTo(x + 13, lavaY - 8); ctx.fill(); }
        ctx.fillStyle = 'rgba(255,59,92,0.12)'; ctx.fillRect(-600, lavaY - 30, 2500, 40);
      } else if (lavaY !== Infinity) {
        const t = world.time;
        ctx.fillStyle = '#ff5a1f';
        ctx.beginPath(); ctx.moveTo(-600, 1400);
        for (let x = -600; x <= 1900; x += 20) ctx.lineTo(x, lavaY + Math.sin(x * 0.03 + t * 2) * 5 + Math.sin(x * 0.011 - t) * 4);
        ctx.lineTo(1900, 1400); ctx.closePath();
        const g = ctx.createLinearGradient(0, lavaY - 10, 0, lavaY + 120);
        const acid = world.lavaStyle === 'acid' && lavaY === world.lavaY;
        if (acid) { g.addColorStop(0, '#eaffb0'); g.addColorStop(0.1, '#7dff5a'); g.addColorStop(0.5, '#2a8a1a'); g.addColorStop(1, '#06200a'); } else { g.addColorStop(0, '#ffd27a'); g.addColorStop(0.1, '#ff7a1f'); g.addColorStop(0.5, '#b8220c'); g.addColorStop(1, '#3a0804'); }
        ctx.fillStyle = g; ctx.fill();
        const gl = BR.Fx && BR.Fx.glowSprite(acid ? '#7dff5a' : '#ff5a1f', 64);
        if (gl) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.35; for (let x = -200; x < 1500; x += 160) ctx.drawImage(gl, x, lavaY - 70, 200, 140); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
      }
    },
  });

  function glowEdge(ctx, r, color, a) {
    ctx.fillStyle = color; ctx.globalAlpha = a;
    ctx.fillRect(r.x, r.y, r.w, 2);
    ctx.globalAlpha = a * 0.18;
    ctx.fillRect(r.x, r.y - 3, r.w, 3);
    ctx.globalAlpha = 1;
  }
})(globalThis.BR = globalThis.BR || {});


