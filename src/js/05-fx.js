// ---------- fx.js ----------
// ===== fx: particle pools, decals, shake, hitstop, slow-mo, screen effects =====
(function (BR) {
  const POOL = { high: 3000, med: 1500, low: 600 };
  const MUL = { high: 1, med: 0.6, low: 0.35 };
  const glowCache = new Map();
  let parts = [], free = [], decals = [], lights = [];
  let quality = 'high', mul = 1;
  let trauma = 0, shakeT = 0, flashA = 0, flashColor = '#fff', chroma = 0;
  let slowS = 1, slowT = 0, slowDur = 0;
  let vignette = null, bloomA = null, bloomB = null;
  const hasDoc = typeof document !== 'undefined';

  function mkCanvas(w, h) {
    if (!hasDoc) return null;
    const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
  }

  const Fx = (BR.Fx = {
    hitstopT: 0,
    world: null,
    init(q) {
      Fx.setQuality(q || 'high');
      if (hasDoc) {
        vignette = mkCanvas(640, 360);
        const v = vignette.getContext('2d');
        const g = v.createRadialGradient(320, 180, 120, 320, 180, 400);
        g.addColorStop(0, 'rgba(0,0,0,0)');
        g.addColorStop(1, 'rgba(0,0,0,0.6)');
        v.fillStyle = g; v.fillRect(0, 0, 640, 360);
      }
    },
    setQuality(q) {
      quality = POOL[q] ? q : 'high';
      mul = MUL[quality];
      const n = POOL[quality];
      parts = new Array(n);
      free = [];
      for (let i = 0; i < n; i++) { parts[i] = { on: false }; free.push(i); }
    },
    get quality() { return quality; },
    count() { return parts.length - free.length; },
    poolSize() { return parts.length; },
    clear() { for (let i = 0; i < parts.length; i++) if (parts[i].on) { parts[i].on = false; free.push(i); } decals = []; lights = []; trauma = 0; flashA = 0; slowT = 0; slowS = 1; Fx.hitstopT = 0; chroma = 0; },

    glowSprite(color, r) {
      const key = color + '|' + r;
      let c = glowCache.get(key);
      if (c || !hasDoc) return c || null;
      c = mkCanvas(r * 2, r * 2);
      const g = c.getContext('2d');
      const gr = g.createRadialGradient(r, r, 0, r, r, r);
      gr.addColorStop(0, color);
      gr.addColorStop(0.25, color);
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(0, 0, r * 2, r * 2);
      glowCache.set(key, c);
      return c;
    },

    shake(t) {
      const s = BR.save ? BR.save.settings.shake : 1;
      trauma = Math.min(1, trauma + t * s);
    },
    hitstop(ms) { Fx.hitstopT = Math.max(Fx.hitstopT, ms / 1000); },
    slowmo(scale, seconds) {
      if (BR.save && !BR.save.settings.slowmo) return;
      slowS = scale; slowT = seconds; slowDur = seconds;
    },
    flash(color, a) { flashColor = color || '#fff'; flashA = Math.max(flashA, a); },
    chroma(a) { if (quality !== 'low') chroma = Math.max(chroma, a); },
    tickReal(dt) {
      if (Fx.hitstopT > 0) Fx.hitstopT -= dt;
      if (slowT > 0) slowT -= dt;
      shakeT += dt;
      trauma = Math.max(0, trauma - dt * 1.5);
      flashA = Math.max(0, flashA - dt * 3);
      chroma = Math.max(0, chroma - dt * 4);
    },
    timeScale() {
      if (slowT <= 0) return 1;
      // ease back to normal over the last 35%
      const k = slowT / slowDur;
      return k > 0.35 ? slowS : BR.lerp(1, slowS, k / 0.35);
    },
    shakeOffset() {
      const t2 = trauma * trauma;
      if (t2 < 0.0005) return { x: 0, y: 0, rot: 0 };
      const n = (o) => Math.sin(shakeT * 47 + o) * 0.6 + Math.sin(shakeT * 83 + o * 2.1) * 0.4;
      return { x: n(1) * 22 * t2, y: n(4) * 22 * t2, rot: n(7) * 0.035 * t2 };
    },

    spawn(o) {
      if (!free.length) return null;
      const i = free.pop();
      const p = parts[i];
      p.on = true; p.x = o.x; p.y = o.y; p.vx = o.vx || 0; p.vy = o.vy || 0; p.life = 0; p.max = o.life || 1;
      p.size = o.size || 3; p.color = o.color || '#fff'; p.rot = o.rot || 0; p.vr = o.vr || 0;
      p.g = o.g === undefined ? 0 : o.g; p.drag = o.drag === undefined ? 0 : o.drag; p.add = !!o.add; p.kind = o.kind;
      p.collide = !!o.collide; p.bounce = o.bounce || 0.3; p.grow = o.grow || 0; p.text = o.text; p.back = !!o.back; p.rest = false;
      return p;
    },

    emit(kind, x, y, o = {}) {
      const n = Math.max(1, Math.round((o.n || 1) * mul));
      const ang = o.angle, spread = o.spread === undefined ? Math.PI : o.spread;
      const sp = o.speed || 1;
      const dir = () => (ang === undefined ? Math.random() * Math.PI * 2 : ang + (Math.random() - 0.5) * spread * 2);
      switch (kind) {
        case 'spark':
          for (let i = 0; i < n; i++) { const a = dir(), v = BR.rand(200, 700) * sp; Fx.spawn({ kind, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: BR.rand(0.15, 0.45), size: BR.rand(1.2, 2.4), color: o.color || BR.pick(['#fff3b0', '#ffd25a', '#ff9a2e']), g: 900, drag: 2.5, add: true }); }
          break;
        case 'oil':
          for (let i = 0; i < n; i++) { const a = dir(), v = BR.rand(120, 520) * sp; Fx.spawn({ kind, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, life: 1.6, size: BR.rand(2, 4.5), color: BR.pick(['#16110a', '#241a0d', '#0f0c08']), g: 1500, drag: 0.6, collide: true }); }
          break;
        case 'bolt':
          for (let i = 0; i < n; i++) { const a = dir(), v = BR.rand(150, 600) * sp; Fx.spawn({ kind, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 150, life: BR.rand(3, 5), size: BR.rand(2.5, 4.2), color: BR.pick(['#b8c2d4', '#8b95a8', '#d9b45a']), g: 1700, drag: 0.3, rot: Math.random() * 6, vr: BR.rand(-18, 18), collide: true, bounce: 0.45 }); }
          break;
        case 'plate':
          for (let i = 0; i < n; i++) { const a = dir(), v = BR.rand(200, 650) * sp; Fx.spawn({ kind, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 250, life: BR.rand(4, 6), size: BR.rand(5, 9), color: o.color || '#8e99ad', g: 1700, drag: 0.3, rot: Math.random() * 6, vr: BR.rand(-12, 12), collide: true, bounce: 0.35 }); }
          break;
        case 'smoke':
          for (let i = 0; i < n; i++) { const a = dir(), v = BR.rand(20, 120) * sp; Fx.spawn({ kind, x: x + BR.rand(-6, 6), y: y + BR.rand(-6, 6), vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, life: BR.rand(0.7, 1.5), size: BR.rand(8, 16) * (o.scale || 1), color: o.color || '#5a5f6e', g: -60, drag: 1.4, grow: 18, rot: Math.random() * 6, back: true }); }
          break;
        case 'fire':
          for (let i = 0; i < n; i++) { const a = dir(), v = BR.rand(60, 380) * sp; Fx.spawn({ kind, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: BR.rand(0.25, 0.6), size: BR.rand(10, 22) * (o.scale || 1), color: BR.pick(['#ffb347', '#ff7a1f', '#ffd27a', '#ff4b2b']), g: -200, drag: 3, grow: 25, add: true }); }
          break;
        case 'flash':
          Fx.spawn({ kind, x, y, life: o.life || 0.12, size: o.size || 60, color: o.color || '#fff2c0', add: true });
          Fx.light(x, y, (o.size || 60) * 1.7, o.color || '#ffd27a', (o.life || 0.12) * 2.4, o.size > 50 ? 0.3 : 0.2);
          break;
        case 'ring':
          Fx.spawn({ kind, x, y, life: o.life || 0.35, size: o.size || 80, color: o.color || '#ffffff', add: true });
          break;
        case 'shell':
          Fx.spawn({ kind, x, y, vx: (o.vx || 0) + BR.rand(-60, 60), vy: -BR.rand(200, 380), life: 2.5, size: 2.5, color: o.color || '#e8b84a', g: 1600, rot: Math.random() * 6, vr: BR.rand(-25, 25), collide: true, bounce: 0.4, drag: 0.4 });
          break;
        case 'ice':
          for (let i = 0; i < n; i++) { const a = dir(), v = BR.rand(150, 500) * sp; Fx.spawn({ kind, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 100, life: BR.rand(0.6, 1.2), size: BR.rand(2, 5), color: BR.pick(['#bff4ff', '#ffffff', '#7fdcff']), g: 1400, rot: Math.random() * 6, vr: BR.rand(-15, 15), collide: true, bounce: 0.2 }); }
          break;
        case 'confetti':
          for (let i = 0; i < n; i++) { const a = dir(), v = BR.rand(200, 700) * sp; Fx.spawn({ kind, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: BR.rand(1.5, 3), size: BR.rand(3, 6), color: BR.pick(['#22e5ff', '#ff8a1f', '#f5c542', '#ff4fd8', '#7dff5a']), g: 500, drag: 2.2, rot: Math.random() * 6, vr: BR.rand(-10, 10) }); }
          break;
        case 'dust':
          for (let i = 0; i < n; i++) { const a = Math.PI + (Math.random() - 0.5) * 0.3 + (Math.random() < 0.5 ? 0 : Math.PI); const v = BR.rand(40, 160); Fx.spawn({ kind: 'smoke', x, y, vx: Math.cos(a) * v, vy: -BR.rand(10, 50), life: BR.rand(0.3, 0.6), size: BR.rand(3, 6), color: '#6d7488', g: -20, drag: 3, grow: 14 }); }
          break;
        case 'text':
          Fx.spawn({ kind, x, y, vx: 0, vy: -90, life: o.life || 0.9, size: o.size || 26, color: o.color || '#fff', text: o.text, drag: 2 });
          break;
        case 'energy':
          for (let i = 0; i < n; i++) { const a = dir(), v = BR.rand(80, 380) * sp; Fx.spawn({ kind: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: BR.rand(0.2, 0.5), size: BR.rand(1.5, 3), color: o.color || '#22e5ff', g: 0, drag: 3, add: true }); }
          break;
      }
    },

    explosion(x, y, r, o = {}) {
      Fx.emit('flash', x, y, { size: r * 2.4, life: 0.14 });
      Fx.emit('ring', x, y, { size: r * 1.6, life: 0.35, color: o.ring || '#ffd27a' });
      Fx.emit('fire', x, y, { n: 14 + r / 6, scale: r / 70 });
      Fx.emit('smoke', x, y, { n: 10 + r / 8, scale: r / 60 });
      Fx.emit('spark', x, y, { n: 18 + r / 4, speed: 1.4 });
      Fx.emit('bolt', x, y, { n: 3 });
      Fx.shake(Math.min(0.75, 0.25 + r / 260));
      if (r > 70) { Fx.chroma(0.8); Fx.hitstop(45); }
      if (BR.Camera) BR.Camera.punch = Math.min(0.08, BR.Camera.punch + r / 2500);
    },

    decal(x, y, rect, size) {
      if (decals.length > 160) decals.shift();
      decals.push({ rect, ox: x - (rect ? rect.x : 0), y: rect ? rect.y : y, r: size || BR.rand(4, 9), sx: BR.rand(1.4, 2.4), a: BR.rand(0.55, 0.85) });
    },

    update(dt) {
      Fx.tickLights(dt);
      const world = Fx.world || (BR.Game && BR.Game.world);
      const rects = world ? world.rects : [];
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        if (!p.on) continue;
        p.life += dt;
        if (p.life >= p.max) { p.on = false; free.push(i); continue; }
        if (p.rest) continue;
        p.vy += p.g * dt;
        if (p.drag) { const d = Math.exp(-p.drag * dt); p.vx *= d; p.vy *= d; }
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.rot += p.vr * dt;
        if (p.grow) p.size += p.grow * dt;
        if (p.collide) {
          for (let k = 0; k < rects.length; k++) {
            const R = rects[k];
            if (R.off) continue;
            if (p.x > R.x && p.x < R.x + R.w && p.y > R.y && p.y < R.y + R.h) {
              if (p.kind === 'oil') {
                Fx.decal(p.x, p.y, R, p.size * 1.5);
                p.on = false; free.push(i); break;
              }
              if (p.vy > 0 && p.y - p.vy * dt <= R.y + 2) {
                p.y = R.y - 0.5; p.vy = -p.vy * p.bounce; p.vx *= 0.7; p.vr *= 0.6;
                if (Math.abs(p.vy) < 40) { p.vy = 0; p.vx *= 0.8; if (Math.abs(p.vx) < 10) { p.rest = true; p.restRect = R; p.rox = p.x - R.x; } }
              } else { p.vx = -p.vx * p.bounce; p.x += p.vx * dt * 2; }
            }
          }
        }
      }
      // carry resting debris on moving rects
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        if (p.on && p.rest && p.restRect) { p.x = p.restRect.x + p.rox; p.y = p.restRect.y - 0.5; if (p.restRect.off) p.rest = false; }
      }
    },

    drawDecals(ctx) {
      for (const d of decals) {
        const x = d.rect ? d.rect.x + d.ox : d.ox;
        const y = d.rect ? d.rect.y : d.y;
        if (d.rect && d.rect.off) continue;
        ctx.globalAlpha = d.a;
        ctx.fillStyle = '#0d0a06';
        ctx.beginPath(); ctx.ellipse(x, y + 0.5, d.r * d.sx, d.r * 0.42, 0, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = d.a * 0.35;
        ctx.fillStyle = '#6b5a8a';
        ctx.beginPath(); ctx.ellipse(x - d.r * 0.4, y - 0.3, d.r * 0.6, d.r * 0.14, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    },

    // dynamic light: shots and blasts briefly light up the robots and platforms around them
    light(x, y, r, color, life, a) {
      if (quality === 'low') return;
      if (lights.length >= 40) lights.shift();
      lights.push({ x, y, r: Math.min(260, r), color, life: Math.max(0.05, life), t: 0, a: a || 0.25 });
    },
    // a light pool: smooth falloff with no bright core (the flash particle already draws the core)
    lightSprite(color) {
      const key = 'L|' + color;
      let c = glowCache.get(key);
      if (c || !hasDoc) return c || null;
      c = mkCanvas(128, 128);
      const g = c.getContext('2d');
      g.fillStyle = color; g.fillRect(0, 0, 128, 128);
      // fade it with a quadratic radial mask so the edge never shows
      g.globalCompositeOperation = 'destination-in';
      const m = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      for (let i = 0; i <= 8; i++) { const k = i / 8; m.addColorStop(k, 'rgba(0,0,0,' + ((1 - k) * (1 - k)).toFixed(3) + ')'); }
      g.fillStyle = m; g.fillRect(0, 0, 128, 128);
      glowCache.set(key, c);
      return c;
    },
    lightCount() { return lights.length; },
    tickLights(dt) {
      for (let i = lights.length - 1; i >= 0; i--) { const L = lights[i]; L.t += dt; if (L.t >= L.life) lights.splice(i, 1); }
    },
    drawLights(ctx) {
      if (!lights.length) return;
      ctx.globalCompositeOperation = 'lighter';
      for (const L of lights) {
        const k = 1 - L.t / L.life, g = Fx.lightSprite(L.color);
        if (!g) continue;
        ctx.globalAlpha = L.a * k * k;
        ctx.drawImage(g, L.x - L.r, L.y - L.r, L.r * 2, L.r * 2);
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    },
    // soft contact shadows under robots: they read as standing on the floor, not floating
    // soft back-light in the arena's key colour behind every living robot, so it reads against dark scenery
    drawBacklight(ctx, world) {
      if (quality === 'low' || !world) return;
      const col = BR.Arena && BR.Arena.lightOf ? BR.Arena.lightOf(world) : '#22e5ff';
      const g = this.glowSprite(col, 40);
      if (!g) return;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (const r of world.robots) {
        if (!r.alive) continue;
        const c = r.center(), s = (r.scale || 1) * 62;
        ctx.globalAlpha = 0.16; ctx.drawImage(g, c.x - s, c.y - s * 1.15, s * 2, s * 2.3);
      }
      ctx.restore();
    },
    drawShadows(ctx, world) {
      if (quality === 'low' || !world) return;
      ctx.fillStyle = '#000';
      for (const r of world.robots) {
        const pel = r.pts[3], s = r.scale || 1;
        const feet = Math.max(r.pts[9].y, r.pts[11].y);
        let best = null;
        for (const R of world.rects) {
          if (R.off || pel.x < R.x - 6 || pel.x > R.x + R.w + 6 || R.y < pel.y - 4) continue;
          if (!best || R.y < best.y) best = R;
        }
        if (!best) continue;
        const d = Math.max(0, best.y - feet);
        if (d > 180) continue;
        const k = 1 - d / 180, w = 20 * s * (1 + d / 150);
        const x0 = Math.max(best.x, pel.x - w), x1 = Math.min(best.x + best.w, pel.x + w);
        if (x1 <= x0) continue;
        ctx.save(); ctx.beginPath(); ctx.rect(x0, best.y - 6, x1 - x0, 12); ctx.clip();
        ctx.globalAlpha = (r.alive ? 0.42 : 0.3) * k;
        ctx.beginPath(); ctx.ellipse(pel.x, best.y + 0.5, w, 4.5 * s * (0.6 + k * 0.4), 0, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 0.25 * k;
        ctx.beginPath(); ctx.ellipse(pel.x, best.y + 0.5, w * 0.55, 2.6 * s, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    },
    // bloom: keep only the bright parts of a small copy of the frame (multiply by itself = x^4),
    // blur it by scaling down twice, and add it back on top
    bloom(ctx, canvas) {
      if (!bloomA) { bloomA = mkCanvas(320, 180); bloomB = mkCanvas(80, 45); if (!bloomA) return; }
      const a = bloomA.getContext('2d'), b = bloomB.getContext('2d');
      a.globalCompositeOperation = 'copy'; a.imageSmoothingEnabled = true;
      a.drawImage(canvas, 0, 0, 320, 180);
      a.globalCompositeOperation = 'multiply'; a.drawImage(bloomA, 0, 0); a.drawImage(bloomA, 0, 0);
      b.globalCompositeOperation = 'copy'; b.drawImage(bloomA, 0, 0, 80, 45);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter'; ctx.imageSmoothingEnabled = true;
      ctx.globalAlpha = 0.35; ctx.drawImage(bloomA, 0, 0, 1280, 720);
      ctx.globalAlpha = 0.55; ctx.drawImage(bloomB, 0, 0, 1280, 720);
      ctx.restore();
    },
    drawBack(ctx) { drawParts(ctx, true); },
    draw(ctx) { drawParts(ctx, false); },

    drawScreen(ctx, world) {
      const canvas = ctx.canvas;
      if (chroma > 0.02 && canvas) {
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = chroma * 0.18;
        const o = chroma * 6 * (BR.Game ? BR.Game.dpr : 1);
        ctx.drawImage(canvas, o, 0);
        ctx.drawImage(canvas, -o, 0);
        ctx.restore();
      }
      if (quality === 'high' && canvas) Fx.bloom(ctx, canvas);
      if (vignette) ctx.drawImage(vignette, 0, 0, 1280, 720);
      if (flashA > 0.01) {
        ctx.globalAlpha = flashA;
        ctx.fillStyle = flashColor;
        ctx.fillRect(0, 0, 1280, 720);
        ctx.globalAlpha = 1;
      }
      if (slowT > 0) {
        // letterbox bars during slow-mo
        const k = Math.min(1, (slowDur - slowT) * 6) * Math.min(1, slowT * 4);
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, 1280, 46 * k);
        ctx.fillRect(0, 720 - 46 * k, 1280, 46 * k);
      }
    },
  });

  function drawParts(ctx, back) {
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      if (!p.on || p.back !== back) continue;
      const t = p.life / p.max;
      const a = 1 - t;
      switch (p.kind) {
        case 'spark': {
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = p.color; ctx.globalAlpha = a; ctx.lineWidth = p.size; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.025, p.y - p.vy * 0.025); ctx.stroke();
          break;
        }
        case 'fire': {
          const g = BR.Fx.glowSprite(p.color, 32);
          ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a * 0.9;
          if (g) ctx.drawImage(g, p.x - p.size, p.y - p.size, p.size * 2, p.size * 2);
          break;
        }
        case 'flash': {
          const g = BR.Fx.glowSprite(p.color, 64);
          ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a;
          if (g) ctx.drawImage(g, p.x - p.size, p.y - p.size, p.size * 2, p.size * 2);
          break;
        }
        case 'ring': {
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = p.color; ctx.globalAlpha = a * 0.8; ctx.lineWidth = 6 * a + 1;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.size * BR.easeOutCubic(t), 0, Math.PI * 2); ctx.stroke();
          break;
        }
        case 'smoke': {
          ctx.globalCompositeOperation = 'source-over';
          ctx.globalAlpha = a * 0.45; ctx.fillStyle = p.color;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
          break;
        }
        case 'oil': {
          ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.fillStyle = p.color;
          ctx.beginPath(); ctx.ellipse(p.x, p.y, p.size, p.size * 1.3, Math.atan2(p.vy, p.vx), 0, Math.PI * 2); ctx.fill();
          break;
        }
        case 'bolt': case 'ice': case 'shell': case 'confetti': case 'plate': {
          ctx.globalCompositeOperation = 'source-over';
          ctx.globalAlpha = t > 0.8 ? (1 - t) * 5 : 1;
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
          ctx.fillStyle = p.color;
          if (p.kind === 'bolt') {
            ctx.fillStyle = '#0a0d14'; ctx.fillRect(-p.size - 0.8, -p.size * 0.6 - 0.8, p.size * 2 + 1.6, p.size * 1.2 + 1.6);
            ctx.fillStyle = p.color; ctx.fillRect(-p.size, -p.size * 0.6, p.size * 2, p.size * 1.2);
            ctx.fillStyle = '#0a0d14'; ctx.fillRect(-p.size * 0.3, -p.size * 0.6, p.size * 0.6, p.size * 1.2);
          } else if (p.kind === 'plate') {
            ctx.fillStyle = '#0a0d14'; ctx.fillRect(-p.size - 1, -p.size * 0.5 - 1, p.size * 2 + 2, p.size + 2);
            ctx.fillStyle = p.color; ctx.fillRect(-p.size, -p.size * 0.5, p.size * 2, p.size);
            ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(-p.size, -p.size * 0.5, p.size * 2, p.size * 0.25);
          } else if (p.kind === 'shell') ctx.fillRect(-p.size, -p.size * 0.45, p.size * 2, p.size * 0.9);
          else if (p.kind === 'confetti') ctx.fillRect(-p.size, -p.size * 0.35 * Math.abs(Math.cos(p.rot * 2)), p.size * 2, p.size * 0.7 * Math.abs(Math.cos(p.rot * 2)) + 0.5);
          else { ctx.beginPath(); ctx.moveTo(0, -p.size); ctx.lineTo(p.size * 0.6, 0); ctx.lineTo(0, p.size); ctx.lineTo(-p.size * 0.6, 0); ctx.fill(); }
          ctx.restore();
          break;
        }
        case 'text': {
          ctx.globalCompositeOperation = 'source-over';
          const pop = t < 0.15 ? BR.easeOutBack(t / 0.15) : 1;
          ctx.globalAlpha = t > 0.7 ? (1 - t) / 0.3 : 1;
          ctx.font = `${Math.round(p.size * pop * 0.85)}px 'Russo One', 'Lalezar', Tahoma`;
          ctx.textAlign = 'center';
          ctx.lineWidth = 5; ctx.strokeStyle = '#05070c'; ctx.strokeText(BR.t ? BR.t(p.text) : p.text, p.x, p.y);
          ctx.fillStyle = p.color; ctx.fillText(BR.t ? BR.t(p.text) : p.text, p.x, p.y);
          break;
        }
      }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
})(globalThis.BR = globalThis.BR || {});


