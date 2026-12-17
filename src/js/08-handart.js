// ---------- handart.js ----------
// ===== hand-drawn art style for robots and guns (preview only: open the game with ?art=hand) =====
// Thick wobbly ink, flat cel colour with a hard shadow, hatching and paper-white highlights.
// The lines "boil" a few times a second like a hand-animated cartoon. Drawing only: nothing here
// touches the simulation, so online lockstep stays identical whichever look is on.
(function (BR) {
  const on = typeof location !== 'undefined' && /[?&]art=hand\b/.test(location.search || '');
  BR.ART = on ? 'hand' : 'std';
  const INK = '#1a1320', PAPER = '#fff4dc';

  // ---- stable jitter: same strokes within one "drawing", a new drawing ~7 times a second ----
  let seed = 1, ctr = 0;
  function hash(n) { n |= 0; n = (n ^ 61) ^ (n >>> 16); n = n + (n << 3); n ^= n >>> 4; n = Math.imul(n, 0x27d4eb2d); n ^= n >>> 15; return (n >>> 0) / 4294967296; }
  const J = (a) => (hash(seed * 7919 + (ctr++) * 104729) - 0.5) * 2 * a;
  let lastT = 0;
  function begin(key) { let t = typeof performance !== 'undefined' ? performance.now() / 1000 : 0; if (BR.Game && BR.Game.paused) t = lastT; else lastT = t; /* lines hold still while paused */ seed = Math.floor(t * 7) * 31 + ((key | 0) + 3) * 977; ctr = 0; }

  const jit = (pts, a) => pts.map((p) => ({ x: p.x + J(a), y: p.y + J(a) }));
  const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  // closed soft path through the midpoints: corners come out round like a brush stroke
  function trace(ctx, q) {
    const n = q.length, m0 = mid(q[n - 1], q[0]);
    ctx.beginPath(); ctx.moveTo(m0.x, m0.y);
    for (let i = 0; i < n; i++) { const m = mid(q[i], q[(i + 1) % n]); ctx.quadraticCurveTo(q[i].x, q[i].y, m.x, m.y); }
    ctx.closePath();
  }
  // chamfered box as 8 points (the smoothing turns the chamfers into chunky rounded corners)
  function box(x, y, w, h, c) {
    c = Math.min(c, w / 2, h / 2);
    return [{ x: x + c, y }, { x: x + w - c, y }, { x: x + w, y: y + c }, { x: x + w, y: y + h - c }, { x: x + w - c, y: y + h }, { x: x + c, y: y + h }, { x, y: y + h - c }, { x, y: y + c }];
  }
  function circ(x, y, r, n) { const o = []; n = n || 9; for (let i = 0; i < n; i++) { const a = (i / n) * 6.283; o.push({ x: x + Math.cos(a) * r, y: y + Math.sin(a) * r }); } return o; }
  // fill + inner art (clipped) + ink outline + a faint second sketch line
  function shape(ctx, pts, fill, iw, a, inner) {
    const q = jit(pts, a);
    trace(ctx, q); ctx.fillStyle = fill; ctx.fill();
    if (inner) { ctx.save(); trace(ctx, q); ctx.clip(); inner(ctx); ctx.restore(); }
    trace(ctx, q); ctx.strokeStyle = INK; ctx.lineWidth = iw; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.save(); ctx.globalAlpha *= 0.4; trace(ctx, jit(pts, a * 2.4)); ctx.lineWidth = iw * 0.35; ctx.stroke(); ctx.restore();
  }
  function line(ctx, pts, w, col, a) {
    const q = jit(pts, a || 0);
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(q[0].x, q[0].y); for (let i = 1; i < q.length; i++) ctx.lineTo(q[i].x, q[i].y); ctx.stroke();
  }
  // diagonal pen hatching over a box (callers clip to the shape)
  function hatch(ctx, x0, y0, x1, y1, gap, w, alpha) {
    ctx.save(); ctx.globalAlpha *= alpha || 0.4; ctx.strokeStyle = INK; ctx.lineWidth = w; ctx.lineCap = 'round';
    ctx.beginPath();
    for (let x = x0 - (y1 - y0); x < x1; x += gap) { ctx.moveTo(x + J(gap * 0.15), y1); ctx.lineTo(x + (y1 - y0) + J(gap * 0.15), y0); }
    ctx.stroke(); ctx.restore();
  }

  // ---------------- robot parts (same signatures as the standard ones in robot.js) ----------------
  function limb(ctx, a, b, c, w, m, flash, depth) {
    const base = flash ? '#ffffff' : depth < 1 ? m.dark : m.base;
    const A = { x: a.x + J(0.4), y: a.y + J(0.4) }, B = { x: b.x + J(0.5), y: b.y + J(0.5) }, C = { x: c.x + J(0.4), y: c.y + J(0.4) };
    line(ctx, [A, B, C], w + 6, INK);
    line(ctx, [A, B], w, base); line(ctx, [B, C], w * 0.9, base);
    // cel shadow on the lower side of each bone, paper highlight on the upper side
    const segs = [[A, B, w], [B, C, w * 0.9]];
    for (const [p, q, ww] of segs) {
      const dx = q.x - p.x, dy = q.y - p.y, L = Math.hypot(dx, dy) || 1;
      let nx = -dy / L, ny = dx / L; if (ny < 0) { nx = -nx; ny = -ny; }
      const o = ww * 0.24;
      if (!flash) {
        ctx.save(); if (depth < 1) ctx.globalAlpha *= 0.45;
        line(ctx, [{ x: p.x + nx * o, y: p.y + ny * o }, { x: q.x + nx * o, y: q.y + ny * o }], ww * 0.42, depth < 1 ? INK : m.dark);
        ctx.restore();
        ctx.save(); ctx.globalAlpha *= depth < 1 ? 0.25 : 0.75;
        line(ctx, [{ x: p.x + dx * 0.18 - nx * o, y: p.y + dy * 0.18 - ny * o }, { x: p.x + dx * 0.62 - nx * o, y: p.y + dy * 0.62 - ny * o }], Math.max(1, ww * 0.18), PAPER);
        ctx.restore();
      }
    }
    // knee/elbow: an inked bolt
    shape(ctx, circ(B.x, B.y, w * 0.58, 7), flash ? '#fff' : m.dark, Math.max(1.6, w * 0.24), 0.35);
    ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(B.x, B.y, w * 0.13, 0, 6.283); ctx.fill();
  }
  function foot(ctx, knee, ft, w, m, depth, f) {
    const ang = Math.atan2(ft.y - knee.y, ft.x - knee.x) - Math.PI / 2;
    ctx.save(); ctx.translate(ft.x, ft.y); ctx.rotate(ang * 0.3);
    const pts = [{ x: -0.8 * w * f, y: -0.42 * w }, { x: 0.45 * w * f, y: -0.45 * w }, { x: 1.05 * w * f, y: -0.02 * w }, { x: 1.08 * w * f, y: 0.5 * w }, { x: -0.92 * w * f, y: 0.5 * w }, { x: -0.95 * w * f, y: 0 }];
    shape(ctx, pts, depth < 1 ? m.dark : m.base, Math.max(1.8, w * 0.3), 0.4, (c) => {
      c.fillStyle = depth < 1 ? 'rgba(26,19,32,.45)' : m.dark; c.fillRect(-1.2 * w, 0.18 * w, 2.4 * w, w);
      if (depth >= 1) { c.globalAlpha *= 0.8; line(c, [{ x: -0.4 * w * f, y: -0.22 * w }, { x: 0.35 * w * f, y: -0.25 * w }], Math.max(1, w * 0.14), PAPER); }
    });
    ctx.restore();
  }
  function hand(ctx, h, r, m) {
    shape(ctx, circ(h.x, h.y, r + 0.3, 7), m.base, Math.max(1.6, r * 0.5), 0.35, (c) => { c.fillStyle = m.dark; c.fillRect(h.x - r * 2, h.y + r * 0.15, r * 4, r * 2); });
  }
  function torso(ctx, neck, chest, pel, s, m, flash, teamColor, dead, robot) {
    begin(robot && robot.id);
    const ang = Math.atan2(pel.y - chest.y, pel.x - chest.x) - Math.PI / 2;
    const len = Math.hypot(pel.x - neck.x, pel.y - neck.y);
    ctx.save(); ctx.translate(neck.x, neck.y); ctx.rotate(ang);
    const w = 25 * s, iw = 3.6 * s, a = 0.7 * s;
    const base = flash ? '#fff' : m.base, dk = flash ? '#e8e8e8' : m.dark;
    // hips
    shape(ctx, [{ x: -w * 0.34, y: len * 0.62 }, { x: w * 0.34, y: len * 0.62 }, { x: w * 0.4, y: len * 0.9 }, { x: w * 0.3, y: len * 1.04 }, { x: -w * 0.3, y: len * 1.04 }, { x: -w * 0.4, y: len * 0.9 }], dk, iw, a, (c) => {
      hatch(c, -w * 0.5, len * 0.6, w * 0.5, len * 1.1, 3 * s, 0.9 * s, 0.35);
    });
    // barrel chest: broad shoulders, tucked waist
    const chestPts = [{ x: -w * 0.4, y: -1 * s }, { x: w * 0.4, y: -1 * s }, { x: w * 0.56, y: len * 0.14 }, { x: w * 0.5, y: len * 0.55 }, { x: w * 0.34, y: len * 0.74 }, { x: -w * 0.34, y: len * 0.74 }, { x: -w * 0.5, y: len * 0.55 }, { x: -w * 0.56, y: len * 0.14 }];
    shape(ctx, chestPts, base, iw, a, (c) => {
      if (flash) return;
      // hard cel shadow down the right side and under the ribs
      c.fillStyle = dk;
      c.beginPath(); c.moveTo(w * 0.2, -5 * s); c.quadraticCurveTo(w * 0.3, len * 0.35, w * 0.08, len * 0.56); c.lineTo(-w * 0.6, len * 0.58); c.lineTo(-w * 0.6, len); c.lineTo(w, len); c.lineTo(w, -5 * s); c.closePath(); c.fill();
      hatch(c, w * 0.18, -2, w * 0.7, len * 0.8, 3.2 * s, 0.9 * s, 0.32);
      // paper highlight swoosh on the lit shoulder
      c.globalAlpha *= 0.85;
      c.fillStyle = PAPER; c.beginPath(); c.moveTo(-w * 0.42, len * 0.44); c.quadraticCurveTo(-w * 0.46, len * 0.1, -w * 0.18, len * 0.04); c.quadraticCurveTo(-w * 0.36, len * 0.16, -w * 0.32, len * 0.44); c.closePath(); c.fill();
      c.fillStyle = 'rgba(70,30,110,.22)'; c.fillRect(-w, len * 0.56, w * 2, len);
      c.globalAlpha /= 0.85;
    });
    // chest plate seam + rivets
    ctx.strokeStyle = INK; ctx.lineWidth = 1.2 * s; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-w * 0.3 + J(0.5), len * 0.5 + J(0.5)); ctx.quadraticCurveTo(0, len * 0.6 + J(0.8), w * 0.3 + J(0.5), len * 0.5 + J(0.5)); ctx.stroke();
    ctx.fillStyle = INK;
    for (const x of [-w * 0.36, w * 0.36]) { ctx.beginPath(); ctx.arc(x + J(0.3), 4 * s + J(0.3), 1.2 * s, 0, 6.283); ctx.fill(); }
    // team-colour core with an inked ring and a glint
    const core = dead ? '#444' : teamColor;
    const pulse = dead ? 0 : 0.5 + Math.sin((robot.idleT || 0) * 5) * 0.5;
    if (!dead) { const gl = BR.Fx && BR.Fx.glowSprite ? BR.Fx.glowSprite(core, 14) : null; if (gl) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha *= 0.35 + pulse * 0.3; ctx.drawImage(gl, -14, len * 0.29 - 14); ctx.restore(); } }
    shape(ctx, circ(0, len * 0.29, 5.4 * s, 8), core, 1.9 * s, 0.35 * s);
    ctx.fillStyle = PAPER; ctx.beginPath(); ctx.arc(-1.7 * s, len * 0.29 - 1.8 * s, 1.3 * s, 0, 6.283); ctx.fill();
    ctx.restore();
  }
  function head(ctx, neck, h, s, m, flash, eye, dead, robot) {
    const ang = Math.atan2(h.y - neck.y, h.x - neck.x) + Math.PI / 2;
    ctx.save(); ctx.translate(h.x, h.y); ctx.rotate(ang);
    const f = robot.facing, w = 24 * s, hh = 20 * s, iw = 3.4 * s, a = 0.6 * s;
    const base = flash ? '#fff' : m.base, dk = flash ? '#e8e8e8' : m.dark;
    // antenna behind the head
    if (!(robot.loadout && robot.loadout.head)) {
      const sw = Math.sin((robot.idleT || 0) * 6) * 2 * s;
      const tip = { x: -f * 8 * s + sw, y: -hh / 2 - 10 * s };
      line(ctx, [{ x: -f * 5 * s, y: -hh / 2 + 2 * s }, { x: -f * 6.5 * s + sw * 0.4, y: -hh / 2 - 4 * s }, tip], 2.6 * s, INK, 0.4 * s);
      shape(ctx, circ(tip.x, tip.y, 2.8 * s, 6), dead ? '#555' : robot.color, 1.6 * s, 0.3 * s);
    }
    // ear bolts
    for (const sx of [-1, 1]) shape(ctx, box(sx > 0 ? w / 2 - 1 * s : -w / 2 - 3 * s, -3 * s, 4 * s, 7 * s, 1.5 * s), dk, 1.6 * s, 0.3 * s);
    // the head itself: a chunky box with a wider jaw
    const hp = [{ x: -w * 0.42, y: -hh / 2 }, { x: w * 0.42, y: -hh / 2 }, { x: w / 2, y: -hh * 0.3 }, { x: w * 0.52, y: hh * 0.32 }, { x: w * 0.4, y: hh / 2 }, { x: -w * 0.4, y: hh / 2 }, { x: -w * 0.52, y: hh * 0.32 }, { x: -w / 2, y: -hh * 0.3 }];
    shape(ctx, hp, base, iw, a, (c) => {
      if (flash) return;
      c.fillStyle = dk;
      c.beginPath(); c.moveTo(-w, hh * 0.18); c.quadraticCurveTo(0, hh * 0.3, w * 0.25, hh * 0.05); c.quadraticCurveTo(w * 0.36, -hh * 0.2, w * 0.3, -hh); c.lineTo(w, -hh); c.lineTo(w, hh); c.lineTo(-w, hh); c.closePath(); c.fill();
      hatch(c, -w / 2, hh * 0.2, w / 2, hh / 2, 2.8 * s, 0.85 * s, 0.35);
      c.globalAlpha *= 0.9;
      c.fillStyle = PAPER; c.beginPath(); c.moveTo(-w * 0.4, hh * 0.05); c.quadraticCurveTo(-w * 0.42, -hh * 0.4, -w * 0.12, -hh * 0.44); c.quadraticCurveTo(-w * 0.3, -hh * 0.3, -w * 0.32, hh * 0.05); c.closePath(); c.fill();
      c.globalAlpha /= 0.9;
    });
    // visor
    const vx = f * 2.5 * s, ly = BR.clamp(robot.look || 0, -1, 1) * 2 * s, vy = -hh / 2 + 5.5 * s;
    shape(ctx, box(-w / 2 + 3.5 * s + vx, vy, w - 7 * s, 7.5 * s, 3 * s), '#15101d', 1.4 * s, 0.35 * s);
    const ex = vx + f * 3 * s, ey = vy + 3.7 * s + ly;
    if (!dead) {
      const glow = BR.Fx && BR.Fx.glowSprite ? BR.Fx.glowSprite(eye, 14) : null;
      if (glow) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha *= 0.5; ctx.drawImage(glow, ex - 14, ey - 14); ctx.globalAlpha /= 0.5; ctx.globalCompositeOperation = 'source-over'; }
      const blink = (robot.idleT % 4.2) < 0.12 ? 0.25 : 1;
      ctx.fillStyle = eye;
      if (robot.status && robot.status.dance > 0) {
        ctx.fillRect(-w / 2 + 6 * s + vx, vy + 2 * s, 4 * s, 3 * s); ctx.fillRect(w / 2 - 10 * s + vx, vy + 2 * s, 4 * s, 3 * s);
      } else {
        ctx.beginPath(); ctx.ellipse(ex, ey, 4.6 * s, 2.4 * s * blink, 0, 0, 6.283); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex - f * 1.6 * s, ey - 0.8 * s * blink, 0.9 * s, 0, 6.283); ctx.fill();
      }
      // a brow that gives each robot an attitude: angry slant, raised when hurt
      const hurt = robot.flash > 0 || robot.stagger > 0.2;
      const by = vy - 1.2 * s;
      line(ctx, hurt ? [{ x: ex - 5 * s, y: by - 1.5 * s }, { x: ex, y: by - 3 * s }, { x: ex + 5 * s, y: by - 1.5 * s }] : [{ x: ex - f * 6 * s, y: by - 2.2 * s }, { x: ex + f * 5 * s, y: by + 0.8 * s }], 2.2 * s, INK, 0.3 * s);
    } else {
      line(ctx, [{ x: ex - 3.5 * s, y: ey - 2.5 * s }, { x: ex + 3.5 * s, y: ey + 2.5 * s }], 1.8 * s, '#ff3b5c', 0.3 * s);
      line(ctx, [{ x: ex + 3.5 * s, y: ey - 2.5 * s }, { x: ex - 3.5 * s, y: ey + 2.5 * s }], 1.8 * s, '#ff3b5c', 0.3 * s);
    }
    // mouth grille: three pen ticks
    for (let i = 0; i < 3; i++) { const x = -3.5 * s + i * 3.2 * s + vx * 0.5; line(ctx, [{ x, y: hh / 2 - 5.5 * s }, { x, y: hh / 2 - 2.8 * s }], 1.3 * s, INK, 0.25 * s); }
    ctx.restore();
  }

  // ---------------- guns: same recipe params as weapons.js gun() ----------------
  function gun(ctx, w, s) {
    begin(w && w.owner ? w.owner.id : 0);
    const main = s.c || '#3a4357', acc = s.a || '#22e5ff', iw = 1.9, a = 0.28;
    const L = s.L || 16, H = s.H || 6, bl = s.bl || 8, bw = s.bw || 2.6;
    const shadowBand = (c, y0) => { c.fillStyle = 'rgba(26,19,32,.42)'; c.fillRect(-60, y0, 120, 40); };
    if (s.stock) shape(ctx, box(-s.stock, -H / 2 + 0.5, s.stock + 1, H - 1, 1.2), main, iw, a, (c) => { shadowBand(c, 0.6); hatch(c, -s.stock, -H / 2, 0, H / 2, 1.8, 0.5, 0.35); });
    shape(ctx, box(-1.4, -0.5, 3.8, H / 2 + 4.5, 1), main, iw, a, (c) => shadowBand(c, H / 2 + 1.5));
    if (s.mag) shape(ctx, box(L * 0.45 - 0.2, H / 2 - 1, 3.4, s.mag + 1, 0.8), s.magC || '#262c3a', iw, a);
    if (s.drum) shape(ctx, circ(L * 0.45, H / 2 + 2, s.drum, 8), s.magC || '#262c3a', iw, a, (c) => { c.fillStyle = PAPER; c.globalAlpha *= 0.6; c.beginPath(); c.arc(L * 0.45 - s.drum * 0.35, H / 2 + 2 - s.drum * 0.35, s.drum * 0.25, 0, 6.283); c.fill(); });
    if (s.tube) shape(ctx, box(-1.5, -H / 2 - s.tube, L + bl * 0.6 - 1, s.tube + 0.8, 1), s.tubeC || '#4b5a3a', iw, a, (c) => shadowBand(c, -H / 2 - s.tube * 0.4));
    // barrels under the body's ink so they tuck in
    const n = s.barrels || 1;
    for (let i = 0; i < n; i++) {
      const oy = n === 1 ? -H * 0.15 : (i - (n - 1) / 2) * (bw + 0.6);
      const spin = s.spin && w ? Math.sin((w.spinA || 0) + i * 2) * 0.8 : 0;
      shape(ctx, box(L - 1, oy - bw / 2 + spin, bl + 1, bw, Math.min(0.8, bw / 3)), s.bc || '#8d98ad', iw * 0.85, a * 0.6, (c) => shadowBand(c, oy + spin + bw * 0.1));
    }
    if (s.muzzle) shape(ctx, box(L + bl - 2.5, -H * 0.15 - s.muzzle / 2, 4, s.muzzle, 0.8), '#2a2f3c', iw, a);
    // body
    shape(ctx, box(-2.5, -H / 2, L + 3, H, Math.min(2, H / 3)), main, iw * 1.1, a, (c) => {
      shadowBand(c, H * 0.08);
      hatch(c, L * 0.55, 0, L + 2, H / 2, 1.6, 0.45, 0.35);
      c.globalAlpha *= 0.85; line(c, [{ x: 0, y: -H / 2 + 1.1 }, { x: L * 0.75, y: -H / 2 + 1.1 }], 0.9, PAPER, 0.15); c.globalAlpha /= 0.85;
    });
    // accent stripe, drawn like a marker stroke
    line(ctx, [{ x: 1.5, y: -H * 0.05 }, { x: L * 0.55, y: -H * 0.05 }], 1.5, acc, 0.2);
    if (s.scope) {
      shape(ctx, box(L * 0.25, -H / 2 - 4.2, s.scope + 1.5, 3.4, 1), '#1c2230', iw * 0.9, a);
      ctx.fillStyle = '#ff3b5c'; ctx.beginPath(); ctx.arc(L * 0.25 + s.scope + 0.6, -H / 2 - 2.5, 0.9, 0, 6.283); ctx.fill();
    }
    if (s.orb) {
      const t = (BR.Game && BR.Game.world ? BR.Game.world.time : 0);
      const glow = BR.Fx && BR.Fx.glowSprite(acc, 16);
      if (glow) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.6 + Math.sin(t * 8) * 0.2; ctx.drawImage(glow, L * 0.5 - 10, -10, 20, 20); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
      shape(ctx, circ(L * 0.5, 0, s.orb, 8), acc, iw, a);
      ctx.fillStyle = PAPER; ctx.beginPath(); ctx.arc(L * 0.5 - s.orb * 0.35, -s.orb * 0.35, s.orb * 0.28, 0, 6.283); ctx.fill();
    }
    if (w && w.heat > 0.05) { ctx.globalAlpha = w.heat; ctx.fillStyle = '#ff5a2b'; ctx.fillRect(L, -bw / 2 - H * 0.15, bl, bw); ctx.globalAlpha = 1; }
    if (w && w.charge > 0) { const gl = BR.Fx && BR.Fx.glowSprite(acc, 20); if (gl) { ctx.globalCompositeOperation = 'lighter'; const r = 6 + w.charge * 22; ctx.drawImage(gl, L + bl - r, -r - H * 0.15, r * 2, r * 2); ctx.globalCompositeOperation = 'source-over'; } }
  }

  // close-up gallery: the current look and the hand-drawn look side by side, big enough to judge
  function gallery() {
    if (typeof document === 'undefined' || document.querySelector('.art-gallery')) return;
    const ov = document.createElement('div'); ov.className = 'art-gallery';
    const cv = document.createElement('canvas'); cv.width = 1600; cv.height = 900; ov.appendChild(cv);
    let live = true; ov.addEventListener('click', () => { live = false; ov.remove(); });
    document.body.appendChild(ov);
    const g = cv.getContext('2d');
    const specs = [
      { paint: 'paint_steel', eye: 'eye_cyan', w: 'fang', aim: -0.15 },
      { paint: 'paint_gold', eye: 'eye_amber', w: 'hammer', aim: 0.1 },
      { paint: 'paint_navy', eye: 'eye_green', w: 'triple', aim: -0.35 },
      { paint: 'paint_rust', eye: 'eye_red', w: 'spark', aim: 0.25 },
    ];
    const robots = specs.map((sp, i) => {
      const lo = Object.assign({}, BR.defaultLoadout ? BR.defaultLoadout(i) : {}, { paint: sp.paint, eye: sp.eye, head: null });
      const r = new BR.Robot({ id: 90 + i, slot: i, x: 0, y: 0, loadout: lo, color: (BR.TEAM_COLORS || ['#22e5ff', '#ff8a1f', '#7dff5a', '#ff4fd8'])[i % 4] });
      if (BR.giveWeapon) BR.giveWeapon(r, sp.w);
      r.aim = r.aimVis = sp.aim; r.facing = 1; r.idleT = i;
      return r;
    });
    const guns = ['scar', 'ak', 'awm', 'deagle', 'mp5', 'spas', 'fang', 'volcano'].map((id) => BR.WEAPON_BY_ID && BR.WEAPON_BY_ID[id]).filter(Boolean);
    let last = performance.now();
    const frame = () => {
      if (!live) return;
      const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;
      const bg = g.createLinearGradient(0, 0, 0, 900); bg.addColorStop(0, '#2a1b3d'); bg.addColorStop(1, '#120c1c');
      g.fillStyle = bg; g.fillRect(0, 0, 1600, 900);
      g.fillStyle = 'rgba(255,255,255,.04)'; g.fillRect(800, 0, 800, 900);
      const prev = BR.ART;
      ['std', 'hand'].forEach((style, col) => {
        BR.ART = style;
        const x0 = col * 800;
        g.fillStyle = style === 'hand' ? PAPER : '#c9d3e3'; g.font = "700 34px 'Cairo', 'Chakra Petch', sans-serif"; g.textAlign = 'center';
        g.fillText(BR.t ? BR.t(style === 'hand' ? 'Hand-drawn (trial)' : 'Current look') : style, x0 + 400, 58);
        robots.forEach((r, i) => {
          r.idleT += dt / 2;
          const c = r.center(), k = 2.5;
          g.save(); g.translate(x0 + 105 + i * 190, 330); g.scale(k, k); g.translate(-c.x, -c.y);
          r.draw(g, 1);
          g.restore();
        });
        guns.forEach((d, i) => {
          g.save(); g.translate(x0 + 70 + (i % 4) * 180, 610 + Math.floor(i / 4) * 140); g.scale(4.2, 4.2);
          d.draw(g, { spinA: now / 300, heat: 0, charge: 0 }, null);
          g.restore();
        });
      });
      BR.ART = prev;
      g.fillStyle = 'rgba(255,255,255,.45)'; g.font = "600 20px 'Cairo', sans-serif"; g.textAlign = 'center';
      g.fillText(BR.t ? BR.t('Click anywhere to close') : '', 800, 880);
      g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 2; g.beginPath(); g.moveTo(800, 20); g.lineTo(800, 860); g.stroke();
      requestAnimationFrame(frame);
    };
    frame();
  }

  function rim(ctx, q, robot, s) {
    const P = BR.PART, col = robot.alive ? robot.color : '#666';
    begin(robot.id);
    ctx.save(); ctx.globalAlpha *= 0.9; ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const pl = (ids, w) => { ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(q[ids[0]].x + J(0.6), q[ids[0]].y + J(0.6)); for (let i = 1; i < ids.length; i++) ctx.lineTo(q[ids[i]].x + J(0.6), q[ids[i]].y + J(0.6)); ctx.stroke(); };
    pl([P.CHEST, P.ELB_B, P.HAND_B], 6.5 * s + 13); pl([P.PELVIS, P.KNEE_B, P.FOOT_B], 7.5 * s + 13);
    pl([P.PELVIS, P.KNEE_F, P.FOOT_F], 7.5 * s + 13); pl([P.CHEST, P.ELB_F, P.HAND_F], 6.5 * s + 13);
    pl([P.NECK, P.PELVIS], 25 * s + 12);
    const hs = s * (robot.headScale || 1);
    ctx.beginPath(); ctx.arc(q[P.HEAD].x, q[P.HEAD].y, 13.5 * hs + 6, 0, 6.283); ctx.fill();
    ctx.restore();
  }
  // any polygon in the hand-drawn style: flat fill, cel shadow on the lower part, paper glint on top, wobbly ink
  function inkShape(ctx, pts, fill, lw) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const p of pts) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
    const h = y1 - y0, w = x1 - x0;
    shape(ctx, pts, fill, Math.max(1.5, (lw || 1.1) * 1.65), 0.22, (c) => {
      c.fillStyle = 'rgba(26,19,32,.38)'; c.fillRect(x0 - 1, y0 + h * 0.58, w + 2, h);
      if (w > 4 && h > 2.4) { c.globalAlpha *= 0.75; line(c, [{ x: x0 + w * 0.12, y: y0 + Math.min(1, h * 0.22) }, { x: x0 + w * 0.6, y: y0 + Math.min(1, h * 0.22) }], Math.min(0.9, h * 0.2), PAPER, 0.1); c.globalAlpha /= 0.75; }
      if (w > 9 && h > 3) hatch(c, x0 + w * 0.7, y0 + h * 0.5, x1, y1, 1.5, 0.4, 0.3);
    });
  }
  const inkBox = (ctx, x, y, w, h, fill, r, lw) => inkShape(ctx, box(x, y, w, h, Math.max(0.5, r === undefined ? 0.6 : r)), fill, lw);
  function wrench(ctx, s) {
    inkBox(ctx, -2, -2.6, 29, 5.2, '#9aa3b5', 2.4, 1.3);
    inkBox(ctx, -2, -3, 11, 6, '#f5c542', 2.5, 1.3);
    for (let x = 0; x < 8; x += 2) line(ctx, [{ x, y: -2.4 }, { x: x + 0.8, y: 2.4 }], 0.6, INK, 0.1);
    inkShape(ctx, circ(31, 0, 8.2, 12), '#b8c0cf', 1.3);
    ctx.fillStyle = INK; ctx.fillRect(32.5 + J(0.2), -3.3, 9, 6.6);
    if (s < 0.6) { ctx.save(); ctx.globalAlpha = 0.6 * (1 - s / 0.6); for (let i = 0; i < 3; i++) { ctx.strokeStyle = i ? INK : PAPER; ctx.lineWidth = i ? 0.8 : 3; ctx.beginPath(); ctx.arc(0, 0, 33 + i * 3, -0.9 + i * 0.1, 0.1); ctx.stroke(); } ctx.restore(); }
  }
  BR.HandArt = { INK_FILTER: 'drop-shadow(1.6px 0 0 #1a1320) drop-shadow(-1.6px 0 0 #1a1320) drop-shadow(0 1.6px 0 #1a1320) drop-shadow(0 -1.6px 0 #1a1320)', inkShape, inkBox, wrench, begin, rim, limb, foot, hand, torso, head, gun, gallery, INK, PAPER };

  // preview badge: says this is a trial look and lets you flip back to compare
  if (on && typeof document !== 'undefined') {
    const mk = () => {
      if (!document.body || document.querySelector('.art-preview')) return;
      const b = document.createElement('button'); b.className = 'art-preview';
      const label = () => { document.body.classList.toggle('hand-art', BR.ART === 'hand'); b.textContent = '✏️ ' + (BR.t ? BR.t(BR.ART === 'hand' ? 'Trial look: hand-drawn (click to compare)' : 'Standard look (click for hand-drawn)') : ''); };
      b.addEventListener('click', (e) => { e.stopPropagation(); BR.ART = BR.ART === 'hand' ? 'std' : 'hand'; label(); b.blur(); });
      label(); document.body.appendChild(b);
      const gb = document.createElement('button'); gb.className = 'art-preview art-gal-btn'; gb.textContent = '🔍';
      gb.title = 'Close-up'; gb.addEventListener('click', (e) => { e.stopPropagation(); gallery(); gb.blur(); }); document.body.appendChild(gb);
      setInterval(label, 2000);
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(mk, 300)); else setTimeout(mk, 300);
  }
})(globalThis.BR = globalThis.BR || {});


