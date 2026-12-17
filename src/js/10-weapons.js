// ---------- weapons.js ----------
// ===== weapons: 30 weapon defs, projectiles, explosions, crates, combat step =====
(function (BR) {
  const P = BR.P, PART = BR.PART;
  const fx = () => BR.Fx;
  const sfx = (n, o) => BR.Audio && BR.Audio.sfx(n, o);

  // ---------- procedural gun drawing ----------
  function gun(s) {
    return (ctx, w) => {
      if (BR.ART === 'hand' && BR.HandArt) return BR.HandArt.gun(ctx, w, s);
      const dark = '#0a0d14', main = s.c || '#3a4357', acc = s.a || '#22e5ff';
      ctx.lineJoin = 'round';
      const L = s.L || 16, H = s.H || 6, bl = s.bl || 8, bw = s.bw || 2.6;
      // stock
      if (s.stock) { ctx.fillStyle = dark; ctx.fillRect(-s.stock - 1, -H / 2 - 1, s.stock + 2, H + 2); ctx.fillStyle = main; ctx.fillRect(-s.stock, -H / 2 + 0.5, s.stock, H - 1); }
      // grip + mag
      ctx.fillStyle = dark; ctx.fillRect(-2, 0, 5, H / 2 + 5); ctx.fillStyle = main; ctx.fillRect(-1.2, 0, 3.4, H / 2 + 4);
      if (s.mag) { ctx.fillStyle = dark; ctx.fillRect(L * 0.45 - 1, H / 2 - 1, 5, s.mag + 2); ctx.fillStyle = s.magC || '#262c3a'; ctx.fillRect(L * 0.45, H / 2, 3, s.mag); }
      if (s.drum) { ctx.fillStyle = dark; ctx.beginPath(); ctx.arc(L * 0.45, H / 2 + 2, s.drum + 1, 0, 6.283); ctx.fill(); ctx.fillStyle = s.magC || '#262c3a'; ctx.beginPath(); ctx.arc(L * 0.45, H / 2 + 2, s.drum, 0, 6.283); ctx.fill(); }
      // body
      ctx.fillStyle = dark; BR.roundRect(ctx, -3, -H / 2 - 1, L + 4, H + 2, 2); ctx.fill();
      const g = ctx.createLinearGradient(0, -H / 2, 0, H / 2);
      g.addColorStop(0, s.hi || '#6c7891'); g.addColorStop(0.5, main); g.addColorStop(1, dark);
      ctx.fillStyle = g; BR.roundRect(ctx, -2, -H / 2, L + 2, H, 1.6); ctx.fill();
      // barrels
      const n = s.barrels || 1;
      for (let i = 0; i < n; i++) {
        const oy = n === 1 ? -H * 0.15 : (i - (n - 1) / 2) * (bw + 0.6);
        const spin = s.spin && w ? Math.sin((w.spinA || 0) + i * 2) * 0.8 : 0;
        ctx.fillStyle = dark; ctx.fillRect(L, oy - bw / 2 - 0.8 + spin, bl + 1, bw + 1.6);
        ctx.fillStyle = s.bc || '#8d98ad'; ctx.fillRect(L, oy - bw / 2 + spin, bl, bw);
      }
      if (s.muzzle) { ctx.fillStyle = dark; ctx.fillRect(L + bl - 2, -H * 0.15 - s.muzzle / 2, 4, s.muzzle); }
      // scope
      if (s.scope) { ctx.fillStyle = dark; ctx.fillRect(L * 0.25, -H / 2 - 4.5, s.scope + 2, 4); ctx.fillStyle = '#1c2230'; ctx.fillRect(L * 0.25 + 1, -H / 2 - 3.8, s.scope, 2.6); ctx.fillStyle = '#ff3b5c'; ctx.fillRect(L * 0.25 + s.scope, -H / 2 - 3.2, 1.4, 1.4); }
      // orb / tank (energy & weird)
      if (s.orb) {
        const t = (BR.Game && BR.Game.world ? BR.Game.world.time : 0);
        const glow = BR.Fx && BR.Fx.glowSprite(acc, 16);
        if (glow) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.6 + Math.sin(t * 8) * 0.2; ctx.drawImage(glow, L * 0.5 - 10, -10, 20, 20); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
        ctx.fillStyle = dark; ctx.beginPath(); ctx.arc(L * 0.5, 0, s.orb + 1, 0, 6.283); ctx.fill();
        ctx.fillStyle = acc; ctx.beginPath(); ctx.arc(L * 0.5, 0, s.orb, 0, 6.283); ctx.fill();
      }
      if (s.tube) { ctx.fillStyle = dark; ctx.fillRect(-2, -H / 2 - 1 - s.tube, L + bl * 0.6, s.tube + 1.5); ctx.fillStyle = s.tubeC || '#4b5a3a'; ctx.fillRect(-1, -H / 2 - s.tube, L + bl * 0.6 - 2, s.tube); }
      // detail pass: top rail, ejection port, screws, trigger guard, panel seam, grip texture, barrel vents, muzzle crown
      if (L >= 13 && !s.scope && !s.tube) { ctx.fillStyle = dark; ctx.fillRect(1, -H / 2 - 1.5, L * 0.6, 1.5); ctx.fillStyle = 'rgba(255,255,255,.16)'; for (let x = 1.5; x < 1 + L * 0.6; x += 1.5) ctx.fillRect(x, -H / 2 - 1.2, 0.6, 0.9); }
      ctx.fillStyle = dark; ctx.fillRect(L * 0.58, -H / 2 + 1.5, Math.min(4, L * 0.22), Math.max(1, H * 0.2));
      ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.beginPath(); ctx.arc(0.8, H / 2 - 1.3, 0.45, 0, 6.283); ctx.arc(L - 1.3, H / 2 - 1.3, 0.45, 0, 6.283); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(-1.5, 0.5, L + 1, 0.45);
      if (!s.mag || L * 0.45 > 7.5) { ctx.strokeStyle = dark; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(2.6, H / 2); ctx.lineTo(2.6, H / 2 + 2.2); ctx.quadraticCurveTo(2.8, H / 2 + 3.2, 4.2, H / 2 + 3.2); ctx.lineTo(6.6, H / 2 + 3.2); ctx.lineTo(7, H / 2); ctx.stroke(); }
      ctx.fillStyle = 'rgba(255,255,255,.12)'; for (let y = H / 2 + 1; y < H / 2 + 4; y += 1.1) ctx.fillRect(-0.9, y, 2.8, 0.35);
      if (n === 1 && bl >= 10) { ctx.fillStyle = dark; for (let x = L + 2; x < L + bl - 3; x += 2.3) ctx.fillRect(x, -H * 0.15 - bw * 0.22, 1, bw * 0.44); }
      if (n === 1) { ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.fillRect(L + bl - 0.7, -H * 0.15 - bw / 2, 0.6, bw); }
      // accent stripe
      ctx.fillStyle = acc; ctx.fillRect(2, -H / 2 + 1, L * 0.5, 1.2);
      // heat glow for beams
      if (w && w.heat > 0.05) { ctx.globalAlpha = w.heat; ctx.fillStyle = '#ff5a2b'; ctx.fillRect(L, -bw / 2 - H * 0.15, bl, bw); ctx.globalAlpha = 1; }
      if (w && w.charge > 0) { const gl = BR.Fx && BR.Fx.glowSprite(acc, 20); if (gl) { ctx.globalCompositeOperation = 'lighter'; const r = 6 + w.charge * 22; ctx.drawImage(gl, L + bl - r, -r - H * 0.15, r * 2, r * 2); ctx.globalCompositeOperation = 'source-over'; } }
    };
  }

  // ---------- detailed "real-world" guns (hand-placed shapes, drawn at the hand, barrel along +x) ----------
  const OUT = '#0a0d14';
  const HAND = () => BR.ART === 'hand' && BR.HandArt;
  function poly(ctx, pts, fill, lw) { const H = HAND(); if (H) { const P = []; for (let i = 0; i < pts.length; i += 2) P.push({ x: pts[i], y: pts[i + 1] }); H.inkShape(ctx, P, fill, lw); return; } ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = lw || 1.1; ctx.lineJoin = 'round'; ctx.stroke(); }
  function rr(ctx, x, y, w, h, fill, r, lw) { const H = HAND(); if (H) { H.inkBox(ctx, x, y, w, h, fill, r, lw); return; } BR.roundRect(ctx, x, y, w, h, r === undefined ? 0.6 : r); ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = lw || 1.1; ctx.stroke(); }
  function vgrad(ctx, y0, y1, a, b, c) { if (HAND()) return b; const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, a); g.addColorStop(0.5, b); g.addColorStop(1, c); return g; }
  function ticks(ctx, x0, x1, y, h, gap, col) { ctx.fillStyle = col || 'rgba(0,0,0,.55)'; for (let x = x0; x < x1; x += gap) ctx.fillRect(x, y, Math.max(0.5, gap * 0.4), h); }
  function dot(ctx, x, y, r, col) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill(); }
  function guard(ctx, x, y, w, h) { const H = HAND(); ctx.strokeStyle = H ? H.INK : OUT; ctx.lineWidth = H ? 1.7 : 1.1; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + h * 0.7); ctx.quadraticCurveTo(x, y + h, x + w * 0.4, y + h); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w, y); ctx.stroke(); ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(x + w * 0.55, y); ctx.quadraticCurveTo(x + w * 0.45, y + h * 0.6, x + w * 0.65, y + h * 0.75); ctx.stroke(); }
  function flash(ctx, w, x, y) { if (w && w.charge > 0) { const gl = BR.Fx && BR.Fx.glowSprite('#ffd27a', 20); if (gl) { ctx.globalCompositeOperation = 'lighter'; const r = 6 + w.charge * 22; ctx.drawImage(gl, x - r, y - r, r * 2, r * 2); ctx.globalCompositeOperation = 'source-over'; } } }
  const REAL = {
    scar(ctx, w) {
      const tan = '#b59b6a', tanD = '#7d6a44', tanL = '#d8c391', blk = '#22252c';
      poly(ctx, [-13, -3.4, -2, -3.4, -2, 2, -6, 2, -9.5, 4.6, -13, 4.6], vgrad(ctx, -3.4, 4.6, tanL, tan, tanD)); // folding stock
      ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(-12, -1.6, 7, 1.1); dot(ctx, -3.5, -1.6, 0.7, '#3a3a3a');
      poly(ctx, [-0.2, 1, 3.4, 1, 2.6, 7.4, -0.8, 7], blk); ticks(ctx, 0, 2.6, 3, 3.4, 0.9, 'rgba(255,255,255,.12)'); // grip
      poly(ctx, [9, 1, 13, 1, 13.8, 8.4, 9.8, 8.8], '#2e3138'); ticks(ctx, 9.6, 13, 3.4, 0.5, 1.2, 'rgba(255,255,255,.18)'); // mag
      guard(ctx, 3.4, 1, 5.2, 3.6);
      rr(ctx, -3, -4.4, 27, 5.4, vgrad(ctx, -4.4, 1, tanL, tan, tanD), 1); // upper receiver
      ctx.fillStyle = OUT; ctx.fillRect(4.6, -2.6, 4.4, 1.5); ctx.fillStyle = '#c9a13a'; ctx.fillRect(5.4, -2.3, 1.6, 0.9); // ejection port + brass
      rr(ctx, 6.5, -3.9, 2.2, 1, blk, 0.3); // charging handle
      rr(ctx, -1.2, -6, 24, 1.6, blk, 0.3); ticks(ctx, -0.6, 22.6, -6, 1.6, 1.4, 'rgba(255,255,255,.14)'); // top rail
      rr(ctx, 14, -4.2, 11, 5.6, vgrad(ctx, -4.2, 1.4, tanL, tan, tanD), 1); // handguard
      ctx.fillStyle = 'rgba(0,0,0,.4)'; for (let x = 15.5; x < 24; x += 2.2) ctx.fillRect(x, -2, 1.1, 2.4); // vents
      rr(ctx, 25, -2.8, 7, 1.9, '#4a4e57', 0.4); rr(ctx, 31.5, -3.4, 3.4, 3.1, '#2a2d33', 0.5); ctx.fillStyle = OUT; ctx.fillRect(32.4, -3.2, 0.6, 2.7); ctx.fillRect(33.6, -3.2, 0.6, 2.7); // barrel + flash hider
      rr(ctx, 4, -10, 6.4, 4, blk, 0.8); ctx.fillStyle = 'rgba(120,220,255,.35)'; ctx.fillRect(5, -9.2, 4.4, 2.4); dot(ctx, 7.2, -8, 0.55, '#ff3b5c'); // holo sight
      ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.fillRect(-2, -3.9, 24, 0.7); dot(ctx, 1.2, -1.4, 0.45, '#e8dcc0'); dot(ctx, 12, -1.4, 0.45, '#e8dcc0');
      flash(ctx, w, 35, -1.9);
    },
    ak(ctx, w) {
      const wood = '#8a4f24', woodD = '#5a2f12', woodL = '#b4703a', stl = '#3a3d44', stlL = '#6c717c';
      poly(ctx, [-15, -2.6, -2, -3.2, -2, 1.4, -6, 1.8, -15, 4.8], vgrad(ctx, -3.2, 4.8, woodL, wood, woodD)); // wood stock
      ctx.strokeStyle = 'rgba(40,15,0,.45)'; ctx.lineWidth = 0.5; ctx.beginPath(); ctx.moveTo(-14, -1); ctx.quadraticCurveTo(-8, -0.2, -3, -1.6); ctx.moveTo(-14, 2.2); ctx.quadraticCurveTo(-9, 1.4, -4, 0.4); ctx.stroke(); // grain
      rr(ctx, -15.6, -2.8, 1.4, 7.8, '#2a2a2a', 0.3); // butt plate
      poly(ctx, [0, 1, 3.2, 1, 2.2, 7.4, -1, 6.8], vgrad(ctx, 1, 7.4, woodL, wood, woodD)); // grip
      ctx.beginPath(); ctx.moveTo(8, 1); ctx.lineTo(12, 1); ctx.quadraticCurveTo(13.4, 5.5, 15.6, 9.4); ctx.lineTo(11.6, 10.6); ctx.quadraticCurveTo(9.6, 6, 8, 1); ctx.closePath(); ctx.fillStyle = '#8f3a16'; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 1.1; ctx.stroke(); // banana mag
      ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(9.4, 3); ctx.lineTo(12.6, 2.8); ctx.moveTo(10.2, 5.4); ctx.lineTo(13.6, 5); ctx.moveTo(11.2, 7.8); ctx.lineTo(14.6, 7.2); ctx.stroke();
      guard(ctx, 3.2, 1, 4.6, 3.2);
      rr(ctx, -2, -3.6, 15, 4.8, vgrad(ctx, -3.6, 1.2, stlL, stl, '#1e2025'), 0.8); // receiver
      ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(-1, -3.3, 13, 0.8); ctx.fillRect(9, -2.4, 3.6, 0.9); // dust cover + selector
      dot(ctx, 1, -0.6, 0.45, stlL); dot(ctx, 4, -0.6, 0.45, stlL); dot(ctx, 10.5, -0.6, 0.45, stlL);
      rr(ctx, 12.6, -5.2, 9.6, 1.6, stl, 0.6); // gas tube
      poly(ctx, [13, -3.6, 22.4, -3.3, 22.4, -0.4, 13, 0.4], vgrad(ctx, -3.6, 0.4, woodL, wood, woodD)); // upper handguard
      poly(ctx, [13, 0.4, 21.6, -0.4, 21.2, 2.4, 13.4, 2.8], wood); // lower handguard
      ctx.fillStyle = 'rgba(0,0,0,.35)'; for (let x = 15; x < 21; x += 1.6) ctx.fillRect(x, 0.6, 0.6, 1.6);
      rr(ctx, 22.2, -2.7, 9, 1.6, '#2c2f35', 0.3); rr(ctx, 29, -5, 1.2, 2.4, '#2c2f35', 0.2); rr(ctx, 31, -3.1, 2.6, 2.6, '#1e2025', 0.4); // barrel, front sight, brake
      rr(ctx, 11.2, -5.2, 1.6, 1.8, stl, 0.2); // rear sight
      ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fillRect(-1.5, -3.2, 14, 0.5);
      flash(ctx, w, 33.6, -1.9);
    },
    awm(ctx, w) {
      const ol = '#4f6a3a', olD = '#2e3f20', olL = '#7d9a5e', blk = '#1d2026';
      ctx.beginPath(); ctx.moveTo(-19, -3.6); ctx.lineTo(-2, -3.6); ctx.lineTo(-2, 1.8); ctx.lineTo(-5, 1.8); ctx.quadraticCurveTo(-8, 5.8, -12, 5.6); ctx.lineTo(-19, 5.2); ctx.closePath();
      ctx.fillStyle = vgrad(ctx, -3.6, 5.6, olL, ol, olD); ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 1.1; ctx.stroke(); // thumbhole stock
      ctx.fillStyle = OUT; ctx.beginPath(); ctx.ellipse(-8, 1.6, 2.6, 1.5, 0.15, 0, 6.283); ctx.fill(); // thumbhole
      rr(ctx, -16, -5.6, 8, 2.2, ol, 0.8); ticks(ctx, -15.4, -8.6, -5, 1, 1.3, 'rgba(0,0,0,.35)'); // cheek riser
      rr(ctx, -19.8, -4, 1.6, 9.6, '#222', 0.4); // recoil pad
      rr(ctx, 5.6, 1, 3.4, 4.4, blk, 0.4); // box mag
      guard(ctx, 0.6, 1.6, 4.4, 3);
      rr(ctx, -2, -3.6, 13, 5.2, vgrad(ctx, -3.6, 1.6, '#4a4f58', '#2b2f36', '#15171b'), 0.6); // action
      ctx.strokeStyle = '#6c717c'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(1.5, -2.4); ctx.lineTo(-0.6, -5.4); ctx.stroke(); dot(ctx, -0.8, -5.8, 1.1, '#9aa1ad'); // bolt handle
      poly(ctx, [11, -3.4, 24, -3, 24, 1.2, 11, 1.6], vgrad(ctx, -3.4, 1.6, olL, ol, olD)); // fore-end
      ctx.strokeStyle = OUT; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(16, 1.4); ctx.lineTo(22, 4.2); ctx.moveTo(17.5, 1.4); ctx.lineTo(23.5, 4); ctx.stroke(); // folded bipod
      rr(ctx, 24, -2.6, 13, 1.9, '#3a3d44', 0.3); rr(ctx, 36.6, -3.4, 4.6, 3.4, '#22252b', 0.5); ctx.fillStyle = OUT; for (let x = 37.4; x < 41; x += 1.2) ctx.fillRect(x, -3.1, 0.5, 2.8); // barrel + brake
      rr(ctx, 1, -6.4, 1.6, 2.8, blk, 0.2); rr(ctx, 9, -6.4, 1.6, 2.8, blk, 0.2); // scope rings
      rr(ctx, -0.6, -9.6, 14, 3.4, vgrad(ctx, -9.6, -6.2, '#4a4f58', '#24272d', '#121418'), 1.2); // scope tube
      poly(ctx, [12.6, -9.6, 17, -11.4, 17, -4.4, 12.6, -6.2], '#24272d'); poly(ctx, [-0.6, -9.4, -3, -10.4, -3, -5.4, -0.6, -6.4], '#24272d'); // bells
      ctx.fillStyle = '#5fe0ff'; ctx.globalAlpha *= 0.8; ctx.fillRect(16.2, -10.6, 0.9, 5.4); ctx.globalAlpha /= 0.8; rr(ctx, 5, -11.4, 2.2, 1.8, blk, 0.3); // lens glint + turret
      ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(0, -9.1, 12, 0.6); ctx.fillRect(11, -3, 12, 0.6);
      flash(ctx, w, 41, -1.7);
    },
    deagle(ctx, w) {
      const ch = vgrad(ctx, -4.6, -0.6, '#f2f5fa', '#b8c0cc', '#6b7380'), blk = '#1b1d22';
      poly(ctx, [0, 0.4, 3.8, 0.4, 3, 8, -1.6, 7.6], blk); for (let y = 2; y < 7; y += 1.1) for (let x = -0.4; x < 3; x += 1.1) dot(ctx, x + (y * 0.12), y, 0.22, 'rgba(255,255,255,.18)'); // grip w/ stipple
      rr(ctx, -1.2, -1, 14.4, 2.2, '#8c94a1', 0.4); // frame
      ctx.strokeStyle = OUT; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(4, 1.2); ctx.lineTo(4, 4.4); ctx.lineTo(9.6, 4.4); ctx.lineTo(10.2, 1.2); ctx.stroke(); rr(ctx, 6, 1.2, 0.9, 2.2, OUT, 0.2); // square guard + trigger
      poly(ctx, [-1.6, -4.6, 15.6, -4.6, 16.4, -3.4, 16.4, -1, -1.6, -1], ch); // slide
      ctx.fillStyle = 'rgba(0,0,0,.5)'; for (let x = -0.8; x < 3.4; x += 0.9) ctx.fillRect(x, -4.2, 0.45, 2.8); // serrations
      ctx.fillStyle = OUT; ctx.fillRect(15.9, -3.4, 0.8, 1.6); ctx.fillRect(4.6, -4.6, 9, 0.6); // muzzle + top rib
      rr(ctx, -2.6, -5.2, 1.6, 1.8, '#4a505a', 0.3); rr(ctx, 13.4, -5.6, 1, 1, OUT, 0.1); // hammer + front sight
      ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(4, -4, 10, 0.5); dot(ctx, 8, -2.2, 0.5, '#555');
      flash(ctx, w, 17, -2.6);
    },
    mp5(ctx, w) {
      const blk = vgrad(ctx, -3.8, 1, '#4b4f58', '#26292f', '#121418');
      rr(ctx, -12, -2.8, 10, 1, '#3a3d44', 0.3); rr(ctx, -12, 0.6, 10, 1, '#3a3d44', 0.3); rr(ctx, -13.4, -3.6, 1.8, 6, '#1d2026', 0.5); // retractable stock
      poly(ctx, [-0.4, 1, 3, 1, 2.2, 7, -1.2, 6.6], '#1d2026'); guard(ctx, 3, 1, 4.4, 3);
      ctx.beginPath(); ctx.moveTo(7.6, 1); ctx.lineTo(10.4, 1); ctx.quadraticCurveTo(11.4, 5, 13, 9); ctx.lineTo(10.2, 9.8); ctx.quadraticCurveTo(9, 5.6, 7.6, 1); ctx.closePath(); ctx.fillStyle = '#2b2e35'; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 1.1; ctx.stroke(); // curved mag
      rr(ctx, -2, -3.8, 16, 4.8, blk, 0.8); ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(0, -1.4, 12, 0.7); ctx.fillRect(5, -3.1, 3.4, 1.2); // stamped rib + port
      rr(ctx, 11.6, -5.2, 9.4, 1.5, '#2c2f35', 0.5); rr(ctx, 13.4, -5.6, 1.6, 0.9, '#5a5f69', 0.2); // cocking tube + handle
      rr(ctx, 14, -3.4, 7.2, 4.4, '#1d2026', 1.6); ctx.fillStyle = 'rgba(255,255,255,.1)'; for (let x = 15; x < 21; x += 1.4) ctx.fillRect(x, -2.8, 0.6, 3.2); // fat handguard
      rr(ctx, 21, -2.4, 3.4, 1.5, '#3a3d44', 0.3); rr(ctx, 24.2, -2.8, 1.8, 2.3, '#2a2d33', 0.3); // barrel + lugs
      ctx.strokeStyle = OUT; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.arc(19.4, -6.4, 1.1, 0, 6.283); ctx.stroke(); rr(ctx, 0.6, -6.2, 2.8, 2, '#2c2f35', 0.8); // front hood + drum sight
      ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.fillRect(-1.4, -3.4, 15, 0.5);
      flash(ctx, w, 26.4, -1.7);
    },
    spas(ctx, w) {
      const blk = vgrad(ctx, -4, 1, '#4b4f58', '#26292f', '#121418');
      rr(ctx, -12, -3, 10, 1, '#3a3d44', 0.3); rr(ctx, -12, 0.8, 10, 1, '#3a3d44', 0.3); rr(ctx, -13.4, -3.8, 1.8, 6.6, '#1d2026', 0.5);
      ctx.strokeStyle = '#3a3d44'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-6, -3); ctx.quadraticCurveTo(-5, -6.2, -2.6, -4.6); ctx.stroke(); // stock hook
      poly(ctx, [0, 1, 3.4, 1, 2.6, 7.2, -0.8, 6.8], '#1d2026'); guard(ctx, 3.4, 1, 4.6, 3.2);
      rr(ctx, -2, -4, 15, 5.2, blk, 0.8); ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(4, -2.8, 4.6, 1.6); ctx.fillStyle = '#b03a2a'; ctx.fillRect(5, -2.5, 1.8, 1); // receiver + shell
      rr(ctx, 12, -0.6, 17, 2.2, '#2c2f35', 0.8); // mag tube
      rr(ctx, 12, -3.4, 19, 2.4, '#3a3d44', 0.5); // barrel
      rr(ctx, 19, -5, 11, 1.6, '#1d2026', 0.4); ctx.fillStyle = 'rgba(255,255,255,.25)'; for (let x = 20; x < 29.5; x += 1.6) dot(ctx, x, -4.2, 0.4, 'rgba(255,255,255,.3)'); // heat shield
      rr(ctx, 13.4, -3.8, 8.6, 5.8, '#1d2026', 1); ctx.fillStyle = OUT; for (let x = 15; x < 21; x += 2) { ctx.beginPath(); ctx.arc(x, -0.8, 0.7, 0, 6.283); ctx.fill(); } // pump with holes
      rr(ctx, 30.6, -3.6, 1.6, 2.8, '#22252b', 0.3);
      ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.fillRect(-1.4, -3.6, 14, 0.5);
      flash(ctx, w, 32.4, -2.2);
    },
  };

  // the lines boil like the rest of the hand-drawn look
  for (const k of Object.keys(REAL)) { const f = REAL[k]; REAL[k] = (ctx, w) => { const H = HAND(); if (H) H.begin(w && w.owner ? w.owner.id : 0); f(ctx, w); }; }
  // ---------- weapon definitions ----------
  const D = (o) => Object.assign({ ammo: 12, rate: 4, auto: false, dmg: 18, speed: 2300, spread: 0.02, pellets: 1, recoil: 40, kick: 260, len: 22, twoHand: false, proj: 'bullet', sfx: 'shot_pistol', shell: true, weight: 3, shake: 0.06 }, o);
  const W = [
    D({ id: 'spark', name: 'Spark', cls: 'pistol', ammo: 12, rate: 4.5, dmg: 18, len: 18, weight: 6, draw: gun({ L: 12, H: 6, bl: 6, a: '#22e5ff' }) }),
    D({ id: 'hammer', name: 'Hammer', cls: 'pistol', ammo: 6, rate: 1.75, dmg: 50, speed: 2700, kick: 950, recoil: 240, len: 24, sfx: 'shot_heavy', shake: 0.2, draw: gun({ L: 14, H: 8, bl: 10, bw: 3.4, c: '#4a3a3a', a: '#ff8a1f', muzzle: 5 }) }),
    D({ id: 'twin', name: 'Twins', cls: 'pistol', ammo: 24, rate: 9, auto: true, dmg: 12, len: 18, twoHand: false, draw: (ctx, w) => { gun({ L: 11, H: 5.5, bl: 6, a: '#ff4fd8' })(ctx, w); ctx.save(); ctx.translate(-4, 5); gun({ L: 11, H: 5.5, bl: 6, a: '#ff4fd8' })(ctx, w); ctx.restore(); } }),
    D({ id: 'wasp', name: 'Wasp', cls: 'auto', ammo: 45, rate: 16, auto: true, dmg: 7, speed: 2100, spread: 0.13, kick: 110, recoil: 18, len: 22, sfx: 'shot_auto', draw: gun({ L: 14, H: 6, bl: 7, mag: 8, a: '#f5c542', c: '#3d3a2a' }) }),
    D({ id: 'fang', name: 'Fang', cls: 'auto', ammo: 30, rate: 10, auto: true, dmg: 11, spread: 0.045, kick: 200, recoil: 30, len: 32, twoHand: true, sfx: 'shot_auto', draw: gun({ L: 20, H: 7, bl: 12, mag: 9, stock: 9, a: '#22e5ff' }) }),
    D({ id: 'triple', name: 'Triplet', cls: 'auto', ammo: 30, rate: 2.6, burst: 3, burstGap: 0.065, dmg: 16, spread: 0.03, len: 32, twoHand: true, sfx: 'shot_auto', draw: gun({ L: 20, H: 7, bl: 12, mag: 7, stock: 8, scope: 7, a: '#7dff5a' }) }),
    D({ id: 'cyclone', name: 'Cyclone', cls: 'auto', ammo: 160, rate: 24, auto: true, spinUp: 0.5, dmg: 6, spread: 0.08, kick: 120, recoil: 58, len: 36, twoHand: true, sfx: 'shot_auto', shake: 0.04, weight: 2, draw: gun({ L: 18, H: 10, bl: 16, barrels: 3, bw: 2.4, spin: true, drum: 6, a: '#ff8a1f', c: '#33363f' }) }),
    D({ id: 'broom', name: 'Broom', cls: 'shotgun', ammo: 6, rate: 1.3, pellets: 8, spread: 0.22, dmg: 9, speed: 1900, proj: 'pellet', recoil: 300, kick: 170, len: 32, twoHand: true, sfx: 'shot_shotgun', shake: 0.2, draw: gun({ L: 18, H: 7, bl: 14, bw: 3.2, stock: 9, c: '#4a3b2c', hi: '#8a6a48', a: '#ff8a1f' }) }),
    D({ id: 'donkey', name: 'Donkey Kick', cls: 'shotgun', ammo: 4, rate: 1.1, pellets: 12, spread: 0.3, dmg: 8, speed: 1800, proj: 'pellet', recoil: 1150, kick: 150, len: 30, twoHand: true, sfx: 'shot_shotgun', shake: 0.35, selfStagger: true, draw: gun({ L: 16, H: 8, bl: 14, barrels: 2, bw: 3, stock: 8, c: '#4a3b2c', hi: '#8a6a48', a: '#f5c542' }) }),
    D({ id: 'nail', name: 'Nailer', cls: 'shotgun', ammo: 14, rate: 4, dmg: 21, speed: 1750, proj: 'nail', kick: 320, len: 26, shell: false, sfx: 'shot_nail', draw: gun({ L: 16, H: 8, bl: 8, mag: 6, c: '#5a4a1a', hi: '#c29c3a', a: '#f5c542' }) }),
    D({ id: 'falcon', name: 'Falcon', cls: 'precision', ammo: 4, rate: 0.8, dmg: 100, speed: 4300, spread: 0, kick: 1150, recoil: 340, len: 44, twoHand: true, sight: true, sfx: 'shot_sniper', shake: 0.3, draw: gun({ L: 24, H: 7, bl: 20, bw: 2.4, stock: 10, scope: 12, mag: 5, c: '#2c3a2c', a: '#ff3b5c' }) }),
    D({ id: 'piercer', name: 'Piercer', cls: 'precision', ammo: 3, rate: 0.7, chargeTime: 0.45, dmg: 100, kick: 1300, recoil: 420, len: 40, twoHand: true, pierce: true, proj: 'rail', shell: false, sfx: 'shot_rail', shake: 0.45, weight: 2, draw: gun({ L: 22, H: 9, bl: 16, bw: 4, barrels: 2, stock: 6, c: '#1f2a3d', a: '#22e5ff', orb: 3 }) }),
    D({ id: 'billiard', name: 'Billiard', cls: 'precision', ammo: 14, rate: 3.4, dmg: 22, speed: 1600, bounces: 4, len: 24, proj: 'bullet', draw: gun({ L: 14, H: 7, bl: 9, c: '#1f5a3a', hi: '#3fa36d', a: '#ffffff', orb: 2.5 }) }),
    D({ id: 'volcano', name: 'Volcano', cls: 'explosive', ammo: 3, rate: 0.9, dmg: 60, radius: 95, speed: 900, proj: 'rocket', recoil: 320, len: 38, twoHand: true, shell: false, sfx: 'shot_rocket', shake: 0.15, weight: 2, draw: gun({ L: 26, H: 10, bl: 6, bw: 8, c: '#4b5a3a', hi: '#7f9161', a: '#ff3b5c', muzzle: 10 }) }),
    D({ id: 'stubborn', name: 'Stubborn', cls: 'explosive', ammo: 3, rate: 0.8, dmg: 55, radius: 85, speed: 380, proj: 'homing', recoil: 150, len: 34, twoHand: true, shell: false, sfx: 'shot_rocket', weight: 2, draw: gun({ L: 22, H: 10, bl: 6, bw: 8, c: '#3a3f5a', a: '#ff8a1f', scope: 6, muzzle: 10 }) }),
    D({ id: 'bouncer', name: 'Bouncer', cls: 'explosive', ammo: 5, rate: 1.4, dmg: 55, radius: 90, speed: 900, proj: 'grenade', recoil: 120, len: 26, twoHand: true, shell: false, sfx: 'shot_thump', draw: gun({ L: 16, H: 9, bl: 8, bw: 6, drum: 6, c: '#3a4a3a', a: '#7dff5a' }) }),
    D({ id: 'family', name: 'Family', cls: 'explosive', ammo: 3, rate: 1, dmg: 40, radius: 70, speed: 850, proj: 'cluster', recoil: 140, len: 26, twoHand: true, shell: false, sfx: 'shot_thump', weight: 2, draw: gun({ L: 16, H: 10, bl: 8, bw: 7, drum: 7, c: '#5a3a3a', a: '#f5c542' }) }),
    D({ id: 'gum', name: 'Bubblegum', cls: 'explosive', ammo: 4, rate: 1.6, dmg: 60, radius: 85, speed: 850, proj: 'mine', recoil: 60, len: 22, shell: false, sfx: 'shot_thump', draw: gun({ L: 14, H: 8, bl: 6, bw: 6, c: '#5a2a4a', hi: '#a5508a', a: '#ff4fd8', orb: 3 }) }),
    D({ id: 'barrel', name: 'Barrel', cls: 'explosive', ammo: 3, rate: 0.9, dmg: 65, radius: 110, speed: 650, proj: 'barrel', recoil: 260, len: 30, twoHand: true, shell: false, sfx: 'shot_thump', weight: 2, draw: gun({ L: 18, H: 12, bl: 8, bw: 10, c: '#5a2a2a', hi: '#a34040', a: '#f5c542', muzzle: 12 }) }),
    D({ id: 'scalpel', name: 'Scalpel', cls: 'energy', ammo: 100, beam: true, dps: 120, drain: 22, dmg: 0, kick: 60, len: 30, twoHand: true, shell: false, sfx: 'beam', draw: gun({ L: 18, H: 7, bl: 12, bw: 3, c: '#2a2f45', a: '#ff3b5c', orb: 3.5 }) }),
    D({ id: 'moon', name: 'Moon', cls: 'energy', ammo: 6, rate: 1.2, dmg: 0, dps: 100, speed: 700, proj: 'plasma', recoil: 150, len: 28, twoHand: true, shell: false, sfx: 'shot_energy', draw: gun({ L: 18, H: 9, bl: 8, bw: 6, c: '#2a2245', a: '#a46bff', orb: 4.5 }) }),
    D({ id: 'bolt', name: 'Zapper', cls: 'energy', ammo: 8, rate: 2.1, dmg: 30, range: 420, kick: 300, len: 26, shell: false, proj: 'chain', sfx: 'zap', draw: gun({ L: 16, H: 8, bl: 9, bw: 3, barrels: 2, c: '#2a3550', a: '#9fe8ff', orb: 3 }) }),
    D({ id: 'vortex', name: 'Vortex', cls: 'energy', ammo: 2, rate: 0.6, dmg: 35, radius: 130, speed: 360, proj: 'blackhole', recoil: 200, len: 30, twoHand: true, shell: false, sfx: 'shot_energy', weight: 1, draw: gun({ L: 18, H: 11, bl: 8, bw: 8, c: '#1a1530', a: '#a46bff', orb: 5 }) }),
    D({ id: 'magnet', name: 'Magnet', cls: 'weird', ammo: 100, beam: true, magnet: true, drain: 24, dps: 20, dmg: 0, len: 26, shell: false, sfx: 'hum', draw: (ctx, w) => { gun({ L: 14, H: 7, bl: 4, c: '#3a3f4a', a: '#ff3b5c' })(ctx, w); ctx.lineWidth = 4; ctx.strokeStyle = '#0a0d14'; ctx.beginPath(); ctx.arc(22, 0, 7, -1.3, 1.3); ctx.stroke(); ctx.lineWidth = 2.6; ctx.strokeStyle = '#ff3b5c'; ctx.beginPath(); ctx.arc(22, 0, 7, -1.3, -0.4); ctx.stroke(); ctx.strokeStyle = '#d9dde6'; ctx.beginPath(); ctx.arc(22, 0, 7, 0.4, 1.3); ctx.stroke(); } }),
    D({ id: 'saw', name: 'Sawblade', cls: 'weird', ammo: 6, rate: 1.6, dmg: 32, speed: 900, proj: 'saw', recoil: 120, len: 24, shell: false, sfx: 'shot_thump', draw: gun({ L: 16, H: 9, bl: 6, bw: 7, c: '#4a4a3a', a: '#f5c542', orb: 3 }) }),
    D({ id: 'fridge', name: 'Fridge', cls: 'weird', ammo: 4, rate: 1.1, dmg: 10, speed: 1500, proj: 'ice', len: 26, shell: false, sfx: 'shot_energy', draw: gun({ L: 16, H: 9, bl: 9, bw: 5, c: '#2a4a5a', hi: '#5fa3c2', a: '#bff4ff', orb: 3.5 }) }),
    D({ id: 'dwarf', name: 'Shrinker', cls: 'weird', ammo: 8, rate: 2.4, dmg: 27, speed: 1500, proj: 'shrink', len: 24, shell: false, sfx: 'shot_weird', draw: gun({ L: 14, H: 8, bl: 9, bw: 4, c: '#4a2a4a', a: '#ff4fd8', orb: 3 }) }),
    D({ id: 'flip', name: 'Flipper', cls: 'weird', ammo: 4, rate: 1.1, dmg: 4, speed: 1500, proj: 'flip', len: 24, shell: false, sfx: 'shot_weird', draw: gun({ L: 14, H: 8, bl: 9, bw: 4, c: '#2a4a2a', a: '#7dff5a', orb: 3 }) }),
    D({ id: 'puff', name: 'Puff', cls: 'weird', ammo: 8, rate: 1.4, dmg: 0, kick: 1500, range: 280, proj: 'air', recoil: 260, len: 28, twoHand: true, shell: false, sfx: 'puff', shake: 0.15, draw: gun({ L: 16, H: 10, bl: 10, bw: 9, c: '#3a4a5a', a: '#9fe8ff', muzzle: 13 }) }),
    D({ id: 'disco', name: 'Disco', cls: 'weird', ammo: 4, rate: 1.2, dmg: 18, speed: 800, proj: 'disco', len: 24, shell: false, sfx: 'shot_weird', weight: 2, draw: gun({ L: 14, H: 9, bl: 7, bw: 5, c: '#4a2a5a', a: '#f5c542', orb: 4 }) }),
    // well-known guns: each with its own hand-placed drawing
    D({ id: 'scar', name: 'SCAR-H', pitch: 0.82, sfx2: 'clank', cls: 'auto', ammo: 20, rate: 6.5, auto: true, dmg: 20, speed: 2700, spread: 0.022, kick: 320, recoil: 70, len: 36, twoHand: true, sfx: 'shot_heavy', shake: 0.09, weight: 3, draw: REAL.scar }),
    D({ id: 'ak', name: 'AK-47', pitch: 0.9, cls: 'auto', ammo: 30, rate: 9, auto: true, dmg: 14, speed: 2400, spread: 0.06, kick: 230, recoil: 45, len: 34, twoHand: true, sfx: 'shot_auto', shake: 0.07, weight: 3, draw: REAL.ak }),
    D({ id: 'awm', name: 'AWM', pitch: 0.78, sfx2: 'clank', pierceN: 1, cls: 'precision', ammo: 5, rate: 0.65, dmg: 100, speed: 4600, spread: 0, kick: 1250, recoil: 380, len: 42, twoHand: true, sight: true, sfx: 'shot_sniper', shake: 0.32, weight: 2, draw: REAL.awm }),
    D({ id: 'deagle', name: 'Desert Eagle', pitch: 0.72, cls: 'pistol', ammo: 7, rate: 2.2, dmg: 36, speed: 2800, kick: 700, recoil: 170, len: 18, sfx: 'shot_heavy', shake: 0.14, weight: 4, draw: REAL.deagle }),
    D({ id: 'mp5', name: 'MP5', pitch: 1.25, cls: 'auto', ammo: 30, rate: 11, auto: true, dmg: 9, speed: 2400, spread: 0.03, kick: 130, recoil: 22, len: 26, sfx: 'shot_auto', weight: 3, draw: REAL.mp5 }),
    D({ id: 'spas', name: 'SPAS-12', pitch: 0.85, sfx2: 'clank', cls: 'shotgun', ammo: 8, rate: 1.6, pellets: 7, spread: 0.18, dmg: 9, speed: 2000, proj: 'pellet', recoil: 260, kick: 160, len: 32, twoHand: true, sfx: 'shot_shotgun', shake: 0.18, weight: 3, draw: REAL.spas }),
    D({ id: 'wrench', name: 'Wrench', cls: 'melee', ammo: 14, rate: 2.3, dmg: 40, kick: 1250, recoil: 0, len: 30, proj: 'swing', range: 112, shell: false, sfx: 'whoosh', shake: 0.12, weight: 4, draw: drawWrench }),
    D({ id: 'katana', name: 'Katana', cls: 'melee', ammo: 18, rate: 3.2, dmg: 30, kick: 760, recoil: 0, len: 34, proj: 'swing', range: 122, shell: false, sfx: 'whoosh', shake: 0.08, weight: 3, draw: drawKatana }),
    D({ id: 'sledge', name: 'Sledgehammer', cls: 'melee', ammo: 10, rate: 1.1, dmg: 58, kick: 1800, recoil: 0, len: 34, proj: 'swing', range: 116, shell: false, sfx: 'whoosh', shake: 0.24, weight: 2, draw: drawSledge }),
  ];
  BR.WEAPONS = W;
  BR.WEAPON_BY_ID = {};
  for (const w of W) { BR.WEAPON_BY_ID[w.id] = w; w.fire = w.fire || fireDefault; }
  BR.CLASS_COLOR = { melee: '#fff2c0', pistol: '#22e5ff', auto: '#7dff5a', shotgun: '#ff8a1f', precision: '#ff3b5c', explosive: '#f5c542', energy: '#a46bff', weird: '#ff4fd8' };

  // rough worth of a weapon (damage per second), used by bots to judge crates
  BR.weaponValue = (id) => { const d = BR.WEAPON_BY_ID[id]; if (!d) return 999; // special weapons (the Arsenal core) are never swapped away
    return Math.min(420, (d.dmg || 0) * (d.pellets || 1) * Math.min(d.rate || 1, 12)) * (d.cls === 'melee' ? 0.6 : 1) + (d.pierceN ? 40 : 0); };
  BR.giveWeapon = (r, id) => {
    const def = BR.WEAPON_BY_ID[id];
    r.weapon = { def, ammo: def.ammo, cd: 0.15, heat: 0, spin: 0, spinA: 0, charge: 0, kickT: 0, burst: 0, burstT: 0, alt: 0, over: false, pickT: 0.35 };
    if (BR.Fx && r.center && r.alive) { const c = r.center(); BR.Fx.emit('ring', c.x, c.y, { size: 54, life: 0.25, color: BR.CLASS_COLOR[def.cls] || '#fff' }); }
    if (BR.Game && BR.Game.world && BR.Game.world.stats && BR.Game.world.stats.weaponsUsed) {
      const u = BR.Game.world.stats.weaponsUsed; if (!r.isBot && !u.includes(id)) u.push(id);
    }
    return r.weapon;
  };

  // ---------- firing ----------
  function recoil(r, amt, stagger) {
    const c = Math.cos(r.aim), s = Math.sin(r.aim);
    const k = amt * (BR.Game && BR.Game.world ? BR.Game.world.mods.recoilMul || 1 : 1);
    for (const p of r.pts) P.impulse(p, -c * k * 0.85, -s * k * 0.85);
    P.impulse(r.pts[PART.HAND_F], -c * k * 0.5, -s * k * 0.5 - 60);
    if (stagger) r.stagger = Math.max(r.stagger, 0.35);
    if (BR.Camera && amt > 200 && !r.isBot) BR.Camera.punch = Math.min(0.06, BR.Camera.punch + amt / 22000);
  }
  function muzzleFx(r, def, m) {
    const F = fx(); if (!F) return;
    const col = BR.CLASS_COLOR[def.cls];
    F.emit('flash', m.x, m.y, { size: def.cls === 'shotgun' || def.cls === 'precision' ? 34 : 20, life: 0.06, color: def.cls === 'energy' || def.cls === 'weird' ? col : '#fff2c0' });
    F.emit('spark', m.x, m.y, { n: def.cls === 'shotgun' ? 8 : 3, angle: r.aim, spread: 0.35, speed: 0.8 });
    if (def.shell) F.emit('shell', r.pts[PART.HAND_F].x, r.pts[PART.HAND_F].y, { vx: -Math.cos(r.aim) * 120 });
    if (def.shake) F.shake(def.shake);
  }

  function fireDefault(r, world, w) {
    const def = w.def;
    const m = r.muzzle();
    const proj = def.proj;
    if (proj === 'swing') return fireSwing(r, world, w, m);
    if (proj === 'chain') return fireChain(r, world, w, m);
    if (proj === 'air') return firePuff(r, world, w, m);
    if (proj === 'rail') return fireRail(r, world, w, m);
    const n = def.pellets;
    for (let i = 0; i < n; i++) {
      const a = r.aim + (Math.random() - 0.5) * 2 * def.spread * (n > 1 ? 1 : 0.6);
      const sp = def.speed * (n > 1 ? BR.rand(0.85, 1.1) : 1);
      let mx = m.x, my = m.y;
      if (def.id === 'twin') { w.alt ^= 1; my += w.alt ? 3 : -3; }
      spawn(world, proj, mx, my, Math.cos(a) * sp, Math.sin(a) * sp, { owner: r, dmg: def.dmg * (w.gold ? 1.3 : 1), kick: def.kick, def, pierceLeft: def.pierceN || 0, bounces: def.bounces || (world.mods.bounceBullets ? 3 : 0), radius: def.radius });
    }
    muzzleFx(r, def, m);
    if (def.recoil) recoil(r, def.recoil, def.selfStagger);
    sfx(def.sfx, { x: m.x, pitch: def.pitch || 1 });
    if (def.sfx2) sfx(def.sfx2, { x: m.x, vol: 0.3, pitch: (def.pitch || 1) * 1.3 }); // the bolt / pump / mechanism
  }

  function fireChain(r, world, w, m) {
    const def = w.def;
    const hitList = [];
    let from = { x: m.x, y: m.y };
    let dmg = def.dmg;
    let target = null, best = def.range;
    for (const o of world.robots) {
      if (o === r || !o.alive || (world.teams && o.team === r.team)) continue;
      const c = o.center();
      const dx = c.x - m.x, dy = c.y - m.y, d = Math.hypot(dx, dy);
      const da = Math.abs(BR.angleLerp(0, Math.atan2(dy, dx) - r.aim, 1));
      if (d < best && da < 0.45) { best = d; target = o; }
    }
    const pts = [from];
    if (!target) {
      const end = { x: m.x + Math.cos(r.aim) * def.range * 0.7, y: m.y + Math.sin(r.aim) * def.range * 0.7 };
      const hit = P.raycast(m.x, m.y, end.x, end.y, world.rects);
      pts.push(hit ? { x: hit.x, y: hit.y } : end);
    }
    while (target && hitList.length < 4) {
      hitList.push(target);
      const c = target.center();
      pts.push(c);
      BR.resolveHit(world, target, { dmg, ix: (c.x - from.x) * 0.6, iy: -200, part: PART.CHEST, src: r, kind: 'beam' });
      target.stagger = Math.max(target.stagger, 0.4);
      fx() && fx().emit('energy', c.x, c.y, { n: 10, color: '#9fe8ff' });
      from = c; dmg *= 0.75;
      let next = null, nb = 220;
      for (const o of world.robots) {
        if (!o.alive || hitList.includes(o) || o === r) continue;
        const oc = o.center(); const d = Math.hypot(oc.x - c.x, oc.y - c.y);
        if (d < nb) { nb = d; next = o; }
      }
      target = next;
    }
    for (let i = 0; i < pts.length - 1; i++) world.beams.push({ type: 'lightning', x0: pts[i].x, y0: pts[i].y, x1: pts[i + 1].x, y1: pts[i + 1].y, life: 0.18, max: 0.18, color: '#9fe8ff', seed: Math.random() * 100 });
    fx() && fx().flash('#9fe8ff', 0.08);
    muzzleFx(r, def, m);
    sfx('zap', { x: m.x });
  }

  // melee: one big arc in front of you. Launches robots and bats bullets back at whoever fired them.
  function fireSwing(r, world, w, m) {
    const def = w.def, c = r.center(), reach = def.range * (r.scale || 1);
    w.swingAt = world.time; w.swingDir = r.facing || 1;
    let landed = 0;
    for (const o of world.robots) {
      if (o === r) continue;
      const oc = o.center(), dx = oc.x - c.x, dy = oc.y - c.y, d = Math.hypot(dx, dy);
      const da = Math.abs(BR.angleLerp(0, Math.atan2(dy, dx) - r.aim, 1));
      if (d > reach + 14 * (o.scale || 1) || da > 1.15) continue;
      if (world.teams && o.alive && o.team === r.team) continue;
      const ix = Math.cos(r.aim) * def.kick, iy = Math.sin(r.aim) * def.kick * 0.6 - 420;
      if (o.alive) { const res = BR.resolveHit(world, o, { dmg: def.dmg, ix, iy, part: PART.CHEST, src: r, kind: 'melee' }); if (res === 'hit') { o.stagger = Math.max(o.stagger, 0.6); landed++; } }
      else o.applyImpulse(ix, iy);
    }
    // bat away projectiles that are about to hit you
    let batted = 0;
    for (const p of world.projectiles) {
      if (p.dead || p.owner === r) continue;
      const dx = p.x - c.x, dy = p.y - c.y, d = Math.hypot(dx, dy);
      if (d > reach + 20 || Math.abs(BR.angleLerp(0, Math.atan2(dy, dx) - r.aim, 1)) > 1.25) continue;
      const sp = Math.max(700, Math.hypot(p.vx, p.vy)) * 1.15;
      p.vx = Math.cos(r.aim) * sp; p.vy = Math.sin(r.aim) * sp; p.owner = r; p.reflected = true; p.age = Math.max(p.age || 0, 0.3); batted++;
    }
    const F = fx();
    if (F) {
      const a0 = r.aim - 1.1 * w.swingDir, a1 = r.aim + 0.7 * w.swingDir;
      for (let i = 0; i <= 10; i++) { const a = a0 + (a1 - a0) * (i / 10); F.spawn({ kind: 'smoke', x: c.x + Math.cos(a) * reach * 0.85, y: c.y + Math.sin(a) * reach * 0.85, vx: Math.cos(a + 1.57 * w.swingDir) * 160, vy: Math.sin(a + 1.57 * w.swingDir) * 160, life: 0.18, size: 3 + i * 0.35, color: '#fff2c0', drag: 6, grow: 10 }); }
      if (landed) { F.hitstop(45); F.shake(0.28); F.emit('ring', c.x + Math.cos(r.aim) * reach * 0.7, c.y + Math.sin(r.aim) * reach * 0.7, { size: 70, color: '#f5c542', life: 0.22 }); }
      if (batted) F.emit('text', c.x, c.y - 70 * (r.scale || 1), { text: 'BATTED!', color: '#f5c542', size: 24 });
    }
    // a light hop forward so the swing carries you into it
    for (const q of r.pts) P.impulse(q, Math.cos(r.aim) * 90, 0);
    sfx(landed ? 'slam' : 'whoosh', { x: c.x, vol: landed ? 0.8 : 0.6 });
    if (batted) sfx('parry', { x: c.x, vol: 0.7 });
  }
  function drawWrench(ctx, w) {
    const T = BR.Game && BR.Game.world ? BR.Game.world.time : 0;
    const s = w && w.swingAt !== undefined ? BR.clamp((T - w.swingAt) / 0.2, 0, 1) : 1;
    // resting: raised back over the shoulder; swinging: whips through the front in 0.2 s
    const ang = s < 1 ? -1.9 + 2.5 * (1 - Math.pow(1 - s, 3)) : -1.1;
    ctx.save(); ctx.rotate(ang);
    if (BR.ART === 'hand' && BR.HandArt) { BR.HandArt.begin(w && w.owner ? w.owner.id : 0); BR.HandArt.wrench(ctx, s); ctx.restore(); return; }
    ctx.fillStyle = '#1b1f2c'; BR.roundRect(ctx, -3, -3.6, 31, 7.2, 3); ctx.fill();
    const g = ctx.createLinearGradient(0, -3, 0, 3); g.addColorStop(0, '#d9dee8'); g.addColorStop(0.5, '#9aa3b5'); g.addColorStop(1, '#5d6678');
    ctx.fillStyle = g; BR.roundRect(ctx, -2, -2.6, 29, 5.2, 2.4); ctx.fill();
    ctx.fillStyle = '#f5c542'; BR.roundRect(ctx, -2, -3, 11, 6, 2.5); ctx.fill(); // grip
    ctx.fillStyle = '#1b1f2c'; ctx.beginPath(); ctx.arc(31, 0, 9, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#b8c0cf'; ctx.beginPath(); ctx.arc(31, 0, 7.6, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#1b1f2c'; ctx.fillRect(31, -3.4, 10, 6.8); // jaw opening
    if (s < 0.6) { ctx.globalAlpha = 0.5 * (1 - s / 0.6); ctx.strokeStyle = '#fff2c0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 33, -0.9, 0.1); ctx.stroke(); ctx.globalAlpha = 1; }
    ctx.restore();
  }

  function swingAng(w) {
    const T = BR.Game && BR.Game.world ? BR.Game.world.time : 0;
    const s = w && w.swingAt !== undefined ? BR.clamp((T - w.swingAt) / 0.2, 0, 1) : 1;
    return [s, s < 1 ? -1.9 + 2.5 * (1 - Math.pow(1 - s, 3)) : -1.1];
  }
  function drawKatana(ctx, w) {
    const [s, ang] = swingAng(w);
    ctx.save(); ctx.rotate(ang);
    const ink = BR.ART === 'hand' ? '#1a1320' : '#10131c';
    ctx.fillStyle = ink; BR.roundRect(ctx, -4, -3.2, 14, 6.4, 2); ctx.fill();
    ctx.fillStyle = '#a3263a'; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-2 + i * 3.2, -2.6); ctx.lineTo(0.6 + i * 3.2, 0); ctx.lineTo(-2 + i * 3.2, 2.6); ctx.fill(); } // wrapped grip
    ctx.fillStyle = '#f5c542'; ctx.beginPath(); ctx.ellipse(11, 0, 2.4, 6, 0, 0, 6.283); ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = 1.2; ctx.stroke(); // tsuba
    const g = ctx.createLinearGradient(0, -2.4, 0, 2.4); g.addColorStop(0, '#ffffff'); g.addColorStop(0.45, '#c9d2e2'); g.addColorStop(1, '#6b7488');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(13, -2.2); ctx.quadraticCurveTo(32, -3.4, 50, -5.5); ctx.lineTo(46, 0.2); ctx.quadraticCurveTo(30, 1.6, 13, 2.2); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = ink; ctx.lineWidth = 1; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(15, -0.6); ctx.quadraticCurveTo(30, -1.4, 45, -3.2); ctx.stroke(); // hamon line
    if (s < 0.6) { ctx.globalAlpha = 0.55 * (1 - s / 0.6); ctx.strokeStyle = '#e8f4ff'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, 48, -1.0, 0.15); ctx.stroke(); ctx.globalAlpha = 1; }
    ctx.restore();
  }
  function drawSledge(ctx, w) {
    const [s, ang] = swingAng(w);
    ctx.save(); ctx.rotate(ang);
    const ink = BR.ART === 'hand' ? '#1a1320' : '#10131c';
    ctx.fillStyle = ink; BR.roundRect(ctx, -6, -3, 40, 6, 2.5); ctx.fill();
    const wood = ctx.createLinearGradient(0, -2, 0, 2); wood.addColorStop(0, '#c98a4a'); wood.addColorStop(1, '#7a4a22');
    ctx.fillStyle = wood; BR.roundRect(ctx, -5, -2, 38, 4, 2); ctx.fill();
    ctx.fillStyle = '#2a2f3c'; BR.roundRect(ctx, -5, -2.6, 9, 5.2, 2); ctx.fill(); // rubber grip
    ctx.fillStyle = ink; BR.roundRect(ctx, 27, -10, 15, 20, 3); ctx.fill();
    const st = ctx.createLinearGradient(0, -9, 0, 9); st.addColorStop(0, '#dfe5ef'); st.addColorStop(0.5, '#8d96a8'); st.addColorStop(1, '#4b5263');
    ctx.fillStyle = st; BR.roundRect(ctx, 28, -9, 13, 18, 2.5); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(29.5, -8, 2, 16);
    ctx.fillStyle = '#f5c542'; ctx.fillRect(28, -1.2, 13, 2.4); // hazard band
    if (s < 0.6) { ctx.globalAlpha = 0.5 * (1 - s / 0.6); ctx.strokeStyle = '#ffd08a'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, 0, 38, -0.9, 0.1); ctx.stroke(); ctx.globalAlpha = 1; }
    ctx.restore();
  }

  function firePuff(r, world, w, m) {
    const def = w.def;
    for (const o of world.robots) {
      if (o === r) continue;
      const c = o.center();
      const dx = c.x - m.x, dy = c.y - m.y, d = Math.hypot(dx, dy);
      const da = Math.abs(BR.angleLerp(0, Math.atan2(dy, dx) - r.aim, 1));
      if (d < def.range && da < 0.6) {
        const f = def.kick * (1 - d / def.range * 0.5);
        if (o.alive) { if (world.teams && o.team === r.team) continue; o.applyImpulse(Math.cos(r.aim) * f, Math.sin(r.aim) * f - 300, PART.CHEST); o.stagger = Math.max(o.stagger, 0.7); o.lastHitBy = r; o.lastHitT = world.time; }
        else o.applyImpulse(Math.cos(r.aim) * f, Math.sin(r.aim) * f - 200);
      }
    }
    for (const p of world.projectiles) {
      const dx = p.x - m.x, dy = p.y - m.y, d = Math.hypot(dx, dy);
      if (d < def.range && p.type !== 'bullet') { p.vx += Math.cos(r.aim) * 900; p.vy += Math.sin(r.aim) * 900; }
    }
    const F = fx();
    if (F) for (let i = 0; i < 14; i++) { const a = r.aim + BR.rand(-0.5, 0.5); const v = BR.rand(500, 1100); F.spawn({ kind: 'smoke', x: m.x, y: m.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.45, size: BR.rand(5, 10), color: '#cfe9ff', drag: 4, grow: 40 }); }
    if (F) F.emit('ring', m.x + Math.cos(r.aim) * 30, m.y + Math.sin(r.aim) * 30, { size: 60, color: '#cfe9ff', life: 0.25 });
    recoil(r, def.recoil);
    sfx('puff', { x: m.x });
    F && F.shake(def.shake);
  }

  function fireRail(r, world, w, m) {
    const def = w.def;
    const L = 1800;
    const ex = m.x + Math.cos(r.aim) * L, ey = m.y + Math.sin(r.aim) * L;
    const hits = [];
    for (const o of world.robots) {
      if (o === r) continue;
      const h = o.hitTest(m.x, m.y, ex, ey, 3);
      if (h) hits.push({ o, h });
    }
    hits.sort((a, b) => a.h.t - b.h.t);
    for (const { o, h } of hits) {
      if (o.alive) BR.resolveHit(world, o, { dmg: def.dmg, ix: Math.cos(r.aim) * def.kick, iy: Math.sin(r.aim) * def.kick - 200, part: h.part, src: r, kind: 'beam' });
      else o.applyImpulse(Math.cos(r.aim) * def.kick, Math.sin(r.aim) * def.kick);
    }
    world.beams.push({ type: 'rail', x0: m.x, y0: m.y, x1: ex, y1: ey, life: 0.35, max: 0.35, color: '#22e5ff' });
    const F = fx();
    if (F) {
      F.flash('#bff8ff', 0.18); F.chroma(0.9);
      for (let i = 0; i < 26; i++) { const t = Math.random(); F.emit('energy', m.x + (ex - m.x) * t * 0.5, m.y + (ey - m.y) * t * 0.5, { n: 1, color: '#9fe8ff' }); }
    }
    muzzleFx(r, def, m);
    recoil(r, def.recoil, true);
    sfx('shot_rail', { x: m.x });
  }

  // continuous beams (scalpel, magnet), called each step while held
  function beamTick(r, world, w, dt) {
    const def = w.def;
    const m = r.muzzle();
    const L = def.magnet ? 460 : 1100;
    let ex = m.x + Math.cos(r.aim) * L, ey = m.y + Math.sin(r.aim) * L;
    const wall = P.raycast(m.x, m.y, ex, ey, world.rects);
    if (wall) { ex = wall.x; ey = wall.y; }
    if (def.magnet) {
      for (const o of world.robots) {
        if (o === r || !o.alive || (world.teams && o.team === r.team)) continue;
        const c = o.center();
        const dx = c.x - m.x, dy = c.y - m.y, d = Math.hypot(dx, dy);
        const da = Math.abs(BR.angleLerp(0, Math.atan2(dy, dx) - r.aim, 1));
        if (d < L && da < 0.5) {
          const f = 2600 * dt * (1 - d / L * 0.4);
          const near = d < 110; // once caught, hold the target in place instead of flinging it past
          for (const p of o.pts) P.impulse(p, -dx / d * f * (near ? 0.25 : 1), -dy / d * f * (near ? 0.25 : 1) - (near ? 300 : 900) * dt);
          o.stagger = Math.max(o.stagger, 0.15);
          o.lastHitBy = r; o.lastHitT = world.time;
          if (near) BR.resolveHit(world, o, { dmg: def.dps * dt * 6, part: PART.CHEST, src: r, kind: 'beam' });
        }
      }
      world.beams.push({ type: 'magnet', x0: m.x, y0: m.y, x1: m.x + Math.cos(r.aim) * L * 0.6, y1: m.y + Math.sin(r.aim) * L * 0.6, life: 0.02, max: 0.02, color: '#ff3b5c', a: r.aim });
      return;
    }
    // laser: first robot along the beam
    let best = null;
    for (const o of world.robots) {
      if (o === r) continue;
      const h = o.hitTest(m.x, m.y, ex, ey, 2);
      if (h && (!best || h.t < best.h.t)) best = { o, h };
    }
    if (best) {
      ex = m.x + (ex - m.x) * best.h.t; ey = m.y + (ey - m.y) * best.h.t;
      if (best.o.alive) {
        const res = BR.resolveHit(world, best.o, { dmg: def.dps * dt, ix: Math.cos(r.aim) * 40, iy: Math.sin(r.aim) * 40, part: best.h.part, src: r, kind: 'beam' });
        if (res === 'hit') best.o.status.burn = 0.2;
      }
      fx() && Math.random() < 0.5 && fx().emit('spark', ex, ey, { n: 1, color: '#ff8a8a' });
    } else if (wall && fx() && Math.random() < 0.6) fx().emit('spark', ex, ey, { n: 1, color: '#ffb0b0' });
    world.beams.push({ type: 'laser', x0: m.x, y0: m.y, x1: ex, y1: ey, life: 0.02, max: 0.02, color: '#ff3b5c' });
  }

  // ---------- projectiles ----------
  function spawn(world, type, x, y, vx, vy, o = {}) {
    const p = Object.assign({ type, x, y, vx, vy, age: 0, life: 3, r: 3, dmg: 0, kick: 200, owner: null, bounces: 0, dead: false, hitCd: new Map() }, o);
    // the first sweep starts at the shooter's chest, so point-blank targets inside the barrel length are hit
    if (p.owner && p.owner.pts) { p.sx0 = p.owner.pts[2].x; p.sy0 = p.owner.pts[2].y; }
    switch (type) {
      case 'bullet': p.life = 1.6; break;
      case 'pellet': p.life = 0.45; p.drag = 2.2; break;
      case 'nail': p.life = 1.5; p.g = 300; break;
      case 'rocket': p.life = 4; p.r = 5; p.acc = 1800; break;
      case 'homing': p.life = 6; p.r = 6; break;
      case 'grenade': p.life = 1.6; p.r = 6; p.g = 1700; p.bounce = 0.55; p.fuse = true; break;
      case 'cluster': p.life = 1.2; p.r = 7; p.g = 1700; p.bounce = 0.5; p.fuse = true; break;
      case 'bomblet': p.life = BR.rand(0.4, 0.9); p.r = 4; p.g = 1700; p.bounce = 0.5; p.fuse = true; break;
      case 'mine': p.life = 14; p.r = 6; p.g = 1600; break;
      case 'barrel': p.life = 3.2; p.r = 15; p.g = 1800; p.bounce = 0.35; p.fuse = true; p.rot = 0; break;
      case 'plasma': p.life = 3; p.r = 20; break;
      case 'blackhole': p.life = 2.6; p.r = 14; break;
      case 'saw': p.life = 5; p.r = 11; p.g = 1600; p.bounce = 0.6; p.rot = 0; break;
      case 'ice': case 'shrink': case 'flip': p.life = 1.2; p.r = 5; break;
      case 'disco': p.life = 2.2; p.r = 9; p.g = 900; p.rot = 0; break;
      case 'thrown': p.life = 2; p.r = 8; p.g = 1500; p.rot = 0; p.bounce = 0.3; break;
    }
    world.projectiles.push(p);
    return p;
  }
  BR.spawnProj = spawn;

  function explode(world, x, y, radius, dmg, src, o = {}) {
    let killed = 0;
    for (const r of world.robots) {
      const c = r.center();
      const dx = c.x - x, dy = c.y - y, d = Math.hypot(dx, dy) || 1;
      if (d > radius + 20) continue;
      const k = 1 - Math.min(1, d / (radius + 20));
      const F = (o.force || 1500) * (0.35 + k * 0.65);
      const ix = (dx / d) * F, iy = (dy / d) * F - 450 * k;
      if (r.alive) {
        if (o.noSelf && r === src) continue;
        BR.resolveHit(world, r, { dmg: dmg * (0.3 + 0.7 * k) * (r === src ? 0.6 : 1), ix, iy, part: PART.CHEST, src, kind: 'explosion' });
        if (!r.alive && r !== src) killed++;
      } else r.applyImpulse(ix, iy);
    }
    if (killed >= 3 && src && !src.isBot && BR.save) BR.save.stats.triples = (BR.save.stats.triples || 0) + 1;
    for (const p of world.projectiles) {
      if (p.dead) continue;
      const dx = p.x - x, dy = p.y - y, d = Math.hypot(dx, dy) || 1;
      if (d < radius * 1.3 && (p.type === 'grenade' || p.type === 'barrel' || p.type === 'bomblet' || p.type === 'thrown' || p.type === 'disco')) { p.vx += dx / d * 900; p.vy += dy / d * 900 - 300; }
      if (d < radius * 0.8 && (p.type === 'mine' || p.type === 'barrel')) { p.life = Math.min(p.life, p.age + 0.08); p.stuck = null; }
    }
    for (const c of world.crates) { const dx = c.x - x, dy = c.y - y, d = Math.hypot(dx, dy) || 1; if (d < radius * 1.3) { c.vx = (c.vx || 0) + dx / d * 500; c.vy = (c.vy || 0) + dy / d * 500 - 300; c.landed = false; } }
    if (fx()) fx().explosion(x, y, radius, o);
    sfx('explode', { x, vol: Math.min(1, radius / 90) });
    if (world.onExplode) world.onExplode(x, y, radius, src);
  }
  BR.explode = explode;

  function projHitRobot(world, p, x0, y0, x1, y1) {
    let best = null;
    for (const r of world.robots) {
      // your own bullets never hurt you (ricochets, parried shots); explosives keep a short grace and blast you normally
      const boom = p.type === 'rocket' || p.type === 'homing' || p.type === 'grenade' || p.type === 'cluster' || p.type === 'bomblet' || p.type === 'barrel' || p.type === 'mine';
      if (r === p.owner && (!boom || (p.age < 0.25 && !p.reflected))) continue;
      if (p.ignore && p.ignore.includes(r)) continue;
      const h = r.hitTest(x0, y0, x1, y1, p.r * 0.6);
      if (h && (!best || h.t < best.h.t)) best = { r, h };
    }
    return best;
  }

  function onImpact(world, p, x, y, hitRobot) {
    const T = p.type;
    if (p.card && p.card.explode && !p.exploded) { p.exploded = true; explode(world, x, y, p.card.explode * Math.min(1.6, p.card.size), p.dmg * 0.6, p.owner, { force: 900 }); }
    if (T === 'rocket' || T === 'homing' || T === 'grenade' || T === 'cluster' || T === 'bomblet' || T === 'barrel' || T === 'mine') {
      if (T === 'cluster') {
        explode(world, x, y, 55, 18, p.owner);
        for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + BR.rand(-1.2, 1.2); spawn(world, 'bomblet', x, y - 4, Math.cos(a) * BR.rand(250, 520), Math.sin(a) * BR.rand(300, 600), { owner: p.owner, dmg: 22, radius: 50 }); }
      } else explode(world, x, y, p.radius || 90, p.dmg, p.owner);
      p.dead = true;
      return;
    }
    if (T === 'blackhole') { p.dead = true; return; }
    if (world.mods.explosiveBullets && (T === 'bullet' || T === 'pellet' || T === 'nail')) explode(world, x, y, 45, 12, p.owner, { force: 900 });
  }

  BR.Proj = {
    spawn,
    update(dt, world) {
      const rects = world.rects;
      const F = fx();
      for (const p of world.projectiles) {
        if (p.dead) continue;
        p.ox = p.x; p.oy = p.y;
        p.age += dt;
        const T = p.type;
        // fuse / lifetime
        if (p.age >= p.life) {
          if (p.fuse || T === 'mine') onImpact(world, p, p.x, p.y);
          else if (T === 'blackhole') { explode(world, p.x, p.y, p.radius || 130, p.dmg, p.owner, { force: 1800 }); F && F.flash('#a46bff', 0.15); }
          p.dead = true; continue;
        }
        // steering / forces
        if (T === 'rocket') { const sp = Math.hypot(p.vx, p.vy); const ns = Math.min(1700, sp + p.acc * dt); p.vx *= ns / sp; p.vy *= ns / sp; if (F && Math.random() < 0.7) F.emit('smoke', p.x, p.y, { n: 1, scale: 0.5 }); if (F && Math.random() < 0.6) F.emit('fire', p.x, p.y, { n: 1, scale: 0.3, speed: 0.2 }); }
        if (p.seek) {
          let tgt = null, bd = 520;
          for (const r of world.robots) { if (!r.alive || r === p.owner || (world.teams && p.owner && r.team === p.owner.team)) continue; const c = r.center(); const d = Math.hypot(c.x - p.x, c.y - p.y); if (d < bd) { bd = d; tgt = c; } }
          if (tgt) { const a = Math.atan2(p.vy, p.vx), want = Math.atan2(tgt.y - p.y, tgt.x - p.x), na = BR.angleLerp(a, want, Math.min(1, 3.2 * p.seek * dt)), sp = Math.hypot(p.vx, p.vy); p.vx = Math.cos(na) * sp; p.vy = Math.sin(na) * sp; }
        }
        if (T === 'homing') {
          let tgt = null, bd = 1e9;
          for (const r of world.robots) { if (!r.alive || r === p.owner || (world.teams && p.owner && r.team === p.owner.team)) continue; const c = r.center(); const d = Math.hypot(c.x - p.x, c.y - p.y); if (d < bd) { bd = d; tgt = c; } }
          const a = Math.atan2(p.vy, p.vx);
          if (tgt) { const want = Math.atan2(tgt.y - p.y, tgt.x - p.x); const na = BR.angleLerp(a, want, Math.min(1, 2.6 * dt)); const sp = Math.min(620, Math.hypot(p.vx, p.vy) + 200 * dt); p.vx = Math.cos(na) * sp; p.vy = Math.sin(na) * sp; }
          if (F && Math.random() < 0.6) F.emit('smoke', p.x, p.y, { n: 1, scale: 0.4 });
        }
        if (p.g) p.vy += p.g * dt * (world.mods.gravScale || 1) * (world.mods.projGrav || 1);
        if (p.drag) { const d = Math.exp(-p.drag * dt); p.vx *= d; p.vy *= d; }
        if (T === 'blackhole') {
          if (p.age < 0.9) { p.vx *= Math.exp(-1.2 * dt); p.vy *= Math.exp(-1.2 * dt); } else { p.vx = 0; p.vy = 0; p.active = true; }
          if (p.active) {
            for (const r of world.robots) {
              const c = r.center(); const dx = p.x - c.x, dy = p.y - c.y, d = Math.hypot(dx, dy) || 1;
              if (d < 280) { const f = 3200 * dt * (1 - d / 280); for (const q of r.pts) P.impulse(q, dx / d * f, dy / d * f); if (r.alive) r.stagger = Math.max(r.stagger, 0.2); if (r.alive && r !== p.owner) { r.lastHitBy = p.owner; r.lastHitT = world.time; } }
            }
            for (const q of world.projectiles) { if (q === p || q.dead) continue; const dx = p.x - q.x, dy = p.y - q.y, d = Math.hypot(dx, dy) || 1; if (d < 280) { q.vx += dx / d * 1400 * dt; q.vy += dy / d * 1400 * dt; } }
            if (F && Math.random() < 0.8) { const a = Math.random() * 6.283, d = BR.rand(80, 200); F.spawn({ kind: 'spark', x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d, vx: -Math.cos(a) * d * 3, vy: -Math.sin(a) * d * 3, life: 0.3, size: 1.6, color: '#c9a6ff', add: true }); }
          }
        }
        if (T === 'mine' && p.stuck) {
          if (p.stuck.robot) { const q = p.stuck.robot.pts[p.stuck.part]; p.x = q.x + p.stuck.ox; p.y = q.y + p.stuck.oy; }
          else if (p.stuck.rect) { p.x = p.stuck.rect.x + p.stuck.ox; p.y = p.stuck.rect.y + p.stuck.oy; if (p.stuck.rect.off) p.stuck = null; }
          if (p.age > 0.6) for (const r of world.robots) { if (!r.alive || r === p.owner && p.age < 2) continue; if (r.pts.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 34 * r.scale)) { p.life = Math.min(p.life, p.age + 0.12); } }
          continue;
        }
        if (p.rot !== undefined) p.rot += (T === 'saw' ? 24 : T === 'barrel' ? p.vx / 15 : 8) * dt;

        // movement with sweep
        const x0 = p.sx0 !== undefined ? p.sx0 : p.x, y0 = p.sx0 !== undefined ? p.sy0 : p.y;
        p.sx0 = undefined;
        let x1 = x0 + p.vx * dt, y1 = y0 + p.vy * dt;
        // robots
        const hitR = T === 'blackhole' ? null : projHitRobot(world, p, x0, y0, x1, y1);
        const wall = p.card && p.card.ghost && T === 'bullet' ? null : P.raycast(x0, y0, x1, y1, rects, { oneWay: T === 'grenade' || T === 'barrel' || T === 'saw' || T === 'mine' || T === 'cluster' || T === 'bomblet' || T === 'thrown' || T === 'disco' });
        const tR = hitR ? hitR.h.t : 2, tW = wall ? wall.t : 2;
        if (hitR && tR <= tW) {
          const r = hitR.r;
          const hx = x0 + (x1 - x0) * tR, hy = y0 + (y1 - y0) * tR;
          if (this.hitRobot(world, p, r, hitR.h.part, hx, hy)) continue;
          if (p.dead) continue;
        }
        if (wall && tW <= tR) {
          const wx = wall.x, wy = wall.y;
          if (T === 'mine') { p.x = wx; p.y = wy; p.stuck = { rect: wall.rect, ox: wx - wall.rect.x, oy: wy - wall.rect.y }; p.vx = p.vy = 0; sfx('clank', { x: wx, vol: 0.4 }); continue; }
          if (T === 'nail') { p.dead = true; F && F.emit('spark', wx, wy, { n: 4 }); world.items.push({ type: 'nailStuck', x: wx, y: wy, a: Math.atan2(p.vy, p.vx), life: 4, rect: wall.rect, ox: wx - wall.rect.x, oy: wy - wall.rect.y }); onImpact(world, p, wx, wy); continue; }
          if (p.bounce !== undefined || p.bounces > 0) {
            if (p.bounces > 0) p.bounces--;
            const b = p.bounce !== undefined ? p.bounce : 1;
            if (wall.nx) p.vx = -p.vx * b; else p.vy = -p.vy * b;
            if (T === 'saw' && wall.ny < 0) { p.vy = Math.min(p.vy, -80); p.vx += Math.sign(p.vx || 1) * 40; }
            p.x = wx + wall.nx * 0.5; p.y = wy + wall.ny * 0.5;
            if (wall.ny < 0 && (T === 'grenade' || T === 'barrel' || T === 'bomblet' || T === 'cluster')) p.vx *= 0.8;
            if (Math.abs(p.vx) + Math.abs(p.vy) > 200) { F && F.emit('spark', wx, wy, { n: 2 }); if (T === 'grenade' || T === 'barrel' || T === 'saw') sfx('clank', { x: wx, vol: 0.35 }); }
            if (T === 'bullet' || T === 'pellet') { p.reflected = true; }
            if (p.card && p.card.split && !p.isShard && (p.splits || 0) < p.card.split && world.projectiles.length < 400) {
              p.splits = (p.splits || 0) + 1; const a = Math.atan2(p.vy, p.vx), sp = Math.hypot(p.vx, p.vy);
              p.vx = Math.cos(a - 0.22) * sp; p.vy = Math.sin(a - 0.22) * sp;
              const q = spawn(world, 'bullet', p.x, p.y, Math.cos(a + 0.22) * sp, Math.sin(a + 0.22) * sp, { owner: p.owner, dmg: p.dmg, kick: p.kick, def: p.def, bounces: p.bounces });
              q.card = p.card; q.r = p.r; q.g = p.g; q.splits = p.splits; q.life = Math.max(0.3, p.life - p.age); F && F.emit('energy', p.x, p.y, { n: 4, color: '#9fe8ff' });
            }
            continue;
          }
          if (T === 'plasma' || T === 'ice' || T === 'shrink' || T === 'flip' || T === 'bullet' || T === 'pellet' || T === 'rocket' || T === 'homing' || T === 'blackhole') {
            if (T === 'blackhole') { p.x = wx + wall.nx * 4; p.y = wy + wall.ny * 4; p.vx = p.vy = 0; continue; }
            F && F.emit('spark', wx, wy, { n: T === 'pellet' ? 2 : 5, angle: Math.atan2(wall.ny, wall.nx), spread: 1.1 });
            if (T === 'ice') F && F.emit('ice', wx, wy, { n: 8 });
            onImpact(world, p, wx, wy);
            p.dead = true;
            continue;
          }
          if (T === 'thrown') { p.vx *= -0.3; p.vy *= -0.3; p.x = wx + wall.nx; p.y = wy + wall.ny; sfx('clank', { x: wx, vol: 0.5 }); continue; }
        }
        p.x = x1; p.y = y1;
        // persistent damage for plasma & saw (pass through)
        if (T === 'plasma' || T === 'saw') {
          for (const r of world.robots) {
            if (!r.alive || r === p.owner) continue;
            const c = r.center();
            if (Math.hypot(c.x - p.x, c.y - p.y) < p.r + 22 * r.scale) {
              const first = !p.hitCd.has(r), cd = p.hitCd.get(r) || 0;
              if (world.time >= cd) {
                p.hitCd.set(r, world.time + (T === 'saw' ? 0.25 : 0.12));
                const d = T === 'saw' ? p.dmg : (p.def ? p.def.dps : 70) * 0.12 + (first ? 26 : 0); // plasma: a solid jolt on contact, then burn
                BR.resolveHit(world, r, { dmg: d, ix: p.vx * 0.4, iy: -150, part: PART.CHEST, src: p.owner, kind: T === 'saw' ? 'bullet' : 'beam' });
                if (T === 'saw') { F && F.emit('spark', p.x, p.y, { n: 10 }); sfx('saw', { x: p.x }); }
              }
            }
          }
        }
      }
      // remove dead
      let j = 0;
      for (let i = 0; i < world.projectiles.length; i++) if (!world.projectiles[i].dead) world.projectiles[j++] = world.projectiles[i];
      world.projectiles.length = j;
      // items (stuck nails)
      for (const it of world.items) { it.life -= dt; if (it.rect) { it.x = it.rect.x + it.ox; it.y = it.rect.y + it.oy; } }
      world.items = world.items.filter((it) => it.life > 0);
      // beams
      for (const b of world.beams) b.life -= dt;
      world.beams = world.beams.filter((b) => b.life > 0);
    },

    // returns true if projectile continues past the robot
    hitRobot(world, p, r, part, hx, hy) {
      const T = p.type;
      const F = fx();
      const sp = Math.hypot(p.vx, p.vy) || 1;
      const dirx = p.vx / sp, diry = p.vy / sp;
      if (!r.alive) {
        r.applyImpulse(dirx * (p.kick || 200) * 0.8, diry * (p.kick || 200) * 0.8 - 80, part);
        F && F.emit('spark', hx, hy, { n: 3 });
        if (T === 'bullet' || T === 'pellet' || T === 'nail' || T === 'ice' || T === 'shrink' || T === 'flip') { p.dead = true; return false; }
        return true;
      }
      if (T === 'plasma' || T === 'saw') return true; // handled as area damage
      if (T === 'mine') { p.stuck = { robot: r, part, ox: hx - r.pts[part].x, oy: hy - r.pts[part].y }; p.vx = p.vy = 0; p.x = hx; p.y = hy; sfx('clank', { x: hx, vol: 0.5 }); return true; }
      if (T === 'rocket' || T === 'homing' || T === 'grenade' || T === 'cluster' || T === 'bomblet' || T === 'barrel') {
        if (r === p.owner && p.age < 0.3) return true;
        onImpact(world, p, hx, hy, r); return false;
      }
      const kick = p.kick || 200;
      const res = BR.resolveHit(world, r, { dmg: p.dmg, ix: dirx * kick, iy: diry * kick - 60, part, src: p.owner, kind: T === 'thrown' ? 'bullet' : 'bullet' });
      if (res === 'immune') return true;
      if (res === 'reflected') {
        p.vx = -p.vx * 1.1; p.vy = -p.vy * 1.1; p.owner = r; p.reflected = true; p.age = 0.3; p.x = hx - dirx * 4; p.y = hy - diry * 4;
        return true;
      }
      if (res === 'blocked') { p.dead = true; return false; }
      // status effects
      if (T === 'nail') { r.status.pinned = 0.8; r.pinAt = true; F && F.emit('spark', hx, hy, { n: 5 }); }
      if (T === 'ice') { r.status.frozen = 2.5; F && F.emit('ice', hx, hy, { n: 14 }); sfx('freeze', { x: hx }); }
      if (T === 'shrink') { r.status.shrink = 6; F && F.emit('energy', hx, hy, { n: 16, color: '#ff4fd8' }); sfx('shrink', { x: hx }); }
      if (T === 'flip') { if (!(r.status.gravFlip > 0)) r.status.gravFlip = 2.2; F && F.emit('energy', hx, hy, { n: 16, color: '#7dff5a' }); sfx('flip', { x: hx }); }
      if (T === 'disco') {
        for (const o of world.robots) { if (!o.alive) continue; const c = o.center(); if (Math.hypot(c.x - hx, c.y - hy) < 80 && !(world.teams && p.owner && o.team === p.owner.team && o !== r)) { o.status.dance = 2; o.danceId = null; } }
        F && F.emit('confetti', hx, hy, { n: 30 }); sfx('disco', { x: hx });
      }
      if (T === 'thrown') { r.stagger = Math.max(r.stagger, 0.5); sfx('clank', { x: hx }); }
      if (p.card) {
        const c = p.card, o = p.owner;
        if (c.execute && r.hp > 0 && r.hp < r.maxHp * 0.3 && !p.isShard) { r.damage(p.dmg * 2, 0, 0, part, o); F && F.emit('spark', hx, hy, { n: 10, color: '#ff3b5c' }); }
        if (c.chain && !p.isShard && !p.chained) {
          let best = null, bd = 260 + c.chain * 60;
          for (const q of world.robots) { if (!q.alive || q === r || q === o || (world.teams && o && q.team === o.team)) continue; const qc = q.center(), d = Math.hypot(qc.x - hx, qc.y - hy); if (d < bd) { bd = d; best = q; } }
          if (best) { const bc = best.center(); best.damage(p.dmg * 0.45 * c.chain, (bc.x - hx) * 0.4, -60, 1, o); if (F) { for (let k = 1; k < 7; k++) F.emit('energy', hx + (bc.x - hx) * k / 7 + (Math.random() - 0.5) * 14, hy + (bc.y - hy) * k / 7 + (Math.random() - 0.5) * 14, { n: 2, color: '#bff8ff' }); F.emit('energy', bc.x, bc.y, { n: 8, color: '#bff8ff' }); } sfx('zap', { x: bc.x, vol: 0.5 }); }
        }
        if (c.vortex) for (const q of world.robots) { if (!q.alive || q === o) continue; const qc = q.center(), dx = hx - qc.x, dy = hy - qc.y, d = Math.hypot(dx, dy); if (d > 20 && d < 170) q.applyImpulse(dx / d * 260 * c.vortex, dy / d * 200 * c.vortex - 40); }
        if (c.freeze) { r.status.frozen = Math.max(r.status.frozen, c.freeze); F && F.emit('ice', hx, hy, { n: 6 }); }
        if (c.burn) { r.burnT = 3; r.burnDps = c.burn; r.burnSrc = o; }
        if (c.lifesteal && o && o.alive) { o.hp = Math.min(o.maxHp, o.hp + p.dmg * c.lifesteal); F && F.emit('energy', o.center().x, o.center().y, { n: 4, color: '#ff3b5c' }); }
        if (c.shrapnel && !p.isShard) for (let i = 0; i < c.shrapnel; i++) { const a = Math.random() * Math.PI * 2; const q = spawn(world, 'bullet', hx, hy, Math.cos(a) * 1300, Math.sin(a) * 1300, { owner: o, dmg: 8, kick: 120 }); q.isShard = true; q.life = 0.25; q.ignore = [r]; }
        if (p.pierceLeft > 0) { p.pierceLeft--; p.ignore = (p.ignore || []).concat(r); onImpact(world, p, hx, hy, r); return true; }
      }
      onImpact(world, p, hx, hy, r);
      if (p.pierce) return true;
      p.dead = true;
      return false;
    },

    draw(ctx, world, alpha) {
      // draw projectiles between their last two physics positions (smooth on 120/144 Hz screens)
      const a = alpha === undefined ? 1 : alpha;
      for (const p of world.projectiles) if (p.ox !== undefined) { p.sx = p.x; p.sy = p.y; p.x = p.ox + (p.x - p.ox) * a; p.y = p.oy + (p.y - p.oy) * a; }
      try { this.drawAll(ctx, world); } finally { for (const p of world.projectiles) if (p.sx !== undefined) { p.x = p.sx; p.y = p.sy; p.sx = undefined; } }
    },
    drawAll(ctx, world) {
      const F = fx();
      // sniper sights
      for (const r of world.robots) {
        if (!r.alive || !r.weapon || !r.weapon.def.sight) continue;
        const m = r.muzzle();
        let ex = m.x + Math.cos(r.aim) * 1400, ey = m.y + Math.sin(r.aim) * 1400;
        const hit = P.raycast(m.x, m.y, ex, ey, world.rects);
        if (hit) { ex = hit.x; ey = hit.y; }
        ctx.strokeStyle = 'rgba(255,59,92,0.55)'; ctx.lineWidth = 1.2; ctx.setLineDash([6, 6]);
        ctx.beginPath(); ctx.moveTo(m.x, m.y); ctx.lineTo(ex, ey); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = '#ff3b5c'; ctx.beginPath(); ctx.arc(ex, ey, 2.5, 0, 6.283); ctx.fill();
      }
      for (const it of world.items) {
        if (it.type === 'nailStuck') { ctx.save(); ctx.translate(it.x, it.y); ctx.rotate(it.a); ctx.globalAlpha = Math.min(1, it.life); ctx.fillStyle = '#c9ced8'; ctx.fillRect(-12, -1, 12, 2); ctx.fillRect(-13, -2.5, 2, 5); ctx.restore(); ctx.globalAlpha = 1; }
      }
      for (const p of world.projectiles) {
        const T = p.type;
        switch (T) {
          case 'bullet': case 'pellet': case 'nail': {
            const sp = Math.hypot(p.vx, p.vy) || 1;
            const len = T === 'nail' ? 12 : Math.min(46, sp * 0.018);
            const col = p.card && p.card.ghost ? 'rgba(200,210,255,0.55)' : p.reflected ? '#f5c542' : T === 'nail' ? '#c9ced8' : (p.def && p.def.cls === 'precision' ? '#ff9aa8' : '#ffe7a0');
            ctx.globalCompositeOperation = T === 'nail' ? 'source-over' : 'lighter';
            ctx.strokeStyle = col; ctx.lineWidth = T === 'pellet' ? 2 : (p.def && p.def.dmg > 40 ? 3.5 : 2.4); ctx.lineCap = 'round';
            ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx / sp * len, p.y - p.vy / sp * len); ctx.stroke();
            if (T !== 'nail') { const g = F && F.glowSprite(col, 12); if (g) ctx.drawImage(g, p.x - 8, p.y - 8, 16, 16); }
            ctx.globalCompositeOperation = 'source-over';
            break;
          }
          case 'rocket': case 'homing': {
            const a = Math.atan2(p.vy, p.vx);
            ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(a);
            const g = F && F.glowSprite('#ff9a2e', 20);
            if (g) { ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(g, -30, -12, 24, 24); ctx.globalCompositeOperation = 'source-over'; }
            ctx.fillStyle = '#0a0d14'; BR.roundRect(ctx, -12, -4.5, 20, 9, 3); ctx.fill();
            ctx.fillStyle = T === 'homing' ? '#8b91c9' : '#a9b38a'; BR.roundRect(ctx, -11, -3.5, 18, 7, 2.5); ctx.fill();
            ctx.fillStyle = '#ff3b5c'; ctx.beginPath(); ctx.moveTo(7, -3.5); ctx.lineTo(12, 0); ctx.lineTo(7, 3.5); ctx.fill();
            ctx.fillStyle = '#0a0d14'; ctx.fillRect(-12, -7, 4, 14);
            if (p.seek) {
          let tgt = null, bd = 520;
          for (const r of world.robots) { if (!r.alive || r === p.owner || (world.teams && p.owner && r.team === p.owner.team)) continue; const c = r.center(); const d = Math.hypot(c.x - p.x, c.y - p.y); if (d < bd) { bd = d; tgt = c; } }
          if (tgt) { const a = Math.atan2(p.vy, p.vx), want = Math.atan2(tgt.y - p.y, tgt.x - p.x), na = BR.angleLerp(a, want, Math.min(1, 3.2 * p.seek * dt)), sp = Math.hypot(p.vx, p.vy); p.vx = Math.cos(na) * sp; p.vy = Math.sin(na) * sp; }
        }
        if (T === 'homing') { ctx.fillStyle = (p.age * 6 | 0) % 2 ? '#ff3b5c' : '#fff'; ctx.fillRect(0, -1.5, 3, 3); }
            ctx.restore();
            break;
          }
          case 'grenade': case 'cluster': case 'bomblet': case 'mine': {
            const blink = ((p.life - p.age) < 0.5 ? (p.age * 16 | 0) : (p.age * 5 | 0)) % 2;
            ctx.fillStyle = '#0a0d14'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 1.5, 0, 6.283); ctx.fill();
            ctx.fillStyle = T === 'mine' ? '#a5508a' : T === 'cluster' ? '#a34040' : '#4f6a4f'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill();
            ctx.fillStyle = blink ? '#ff3b5c' : '#401018'; ctx.beginPath(); ctx.arc(p.x, p.y - p.r * 0.2, p.r * 0.35, 0, 6.283); ctx.fill();
            if (blink && F) { const g = F.glowSprite('#ff3b5c', 12); ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(g, p.x - 10, p.y - 12, 20, 20); ctx.globalCompositeOperation = 'source-over'; }
            break;
          }
          case 'barrel': {
            ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
            ctx.fillStyle = '#0a0d14'; BR.roundRect(ctx, -12, -16, 24, 32, 4); ctx.fill();
            ctx.fillStyle = '#b8302a'; BR.roundRect(ctx, -10.5, -14.5, 21, 29, 3); ctx.fill();
            ctx.fillStyle = '#f5c542'; ctx.fillRect(-10.5, -4, 21, 8);
            ctx.fillStyle = '#0a0d14'; ctx.font = "9px 'Russo One'"; ctx.textAlign = 'center'; ctx.fillText('!', 0, 3.5);
            ctx.restore();
            break;
          }
          case 'plasma': case 'blackhole': {
            const col = T === 'plasma' ? '#a46bff' : '#7a3cff';
            const g = F && F.glowSprite(col, 48);
            const pul = 1 + Math.sin(p.age * 18) * 0.1;
            if (g) { ctx.globalCompositeOperation = 'lighter'; const s = (T === 'blackhole' && p.active ? 70 : 34) * pul; ctx.drawImage(g, p.x - s, p.y - s, s * 2, s * 2); ctx.globalCompositeOperation = 'source-over'; }
            if (T === 'blackhole') {
              ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (p.active ? 1.3 : 1), 0, 6.283); ctx.fill();
              ctx.strokeStyle = '#c9a6ff'; ctx.lineWidth = 2;
              for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 1.6 + i * 6, p.age * 6 + i * 2, p.age * 6 + i * 2 + 2.2); ctx.stroke(); }
            } else { ctx.fillStyle = '#f0e6ff'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 0.55 * pul, 0, 6.283); ctx.fill(); }
            break;
          }
          case 'saw': {
            ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
            ctx.fillStyle = '#0a0d14'; ctx.beginPath();
            for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; const rr = i % 2 ? p.r + 3 : p.r - 1; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
            ctx.fill();
            ctx.fillStyle = '#cfd5df'; ctx.beginPath(); ctx.arc(0, 0, p.r - 1.5, 0, 6.283); ctx.fill();
            ctx.fillStyle = '#0a0d14'; ctx.beginPath(); ctx.arc(0, 0, 3, 0, 6.283); ctx.fill();
            ctx.restore();
            break;
          }
          case 'ice': case 'shrink': case 'flip': {
            const col = T === 'ice' ? '#bff4ff' : T === 'shrink' ? '#ff4fd8' : '#7dff5a';
            const g = F && F.glowSprite(col, 20);
            if (g) { ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(g, p.x - 14, p.y - 14, 28, 28); ctx.globalCompositeOperation = 'source-over'; }
            ctx.strokeStyle = col; ctx.lineWidth = 2;
            if (T === 'shrink') { ctx.beginPath(); ctx.arc(p.x, p.y, 4 + Math.sin(p.age * 30) * 2, 0, 6.283); ctx.stroke(); }
            else if (T === 'flip') { ctx.beginPath(); ctx.moveTo(p.x - 4, p.y + 2); ctx.lineTo(p.x, p.y - 4); ctx.lineTo(p.x + 4, p.y + 2); ctx.stroke(); }
            else { ctx.fillStyle = col; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.age * 10); ctx.fillRect(-3, -3, 6, 6); ctx.restore(); }
            break;
          }
          case 'disco': {
            ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
            ctx.fillStyle = '#0a0d14'; ctx.beginPath(); ctx.arc(0, 0, p.r + 1.5, 0, 6.283); ctx.fill();
            for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { ctx.fillStyle = ['#e8eefc', '#9fe8ff', '#ff4fd8', '#f5c542'][(i + j + (p.age * 10 | 0)) % 4]; ctx.fillRect(-p.r * 0.7 + i * p.r * 0.36, -p.r * 0.7 + j * p.r * 0.36, p.r * 0.32, p.r * 0.32); }
            ctx.restore();
            break;
          }
          case 'thrown': {
            ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
            if (p.def && p.def.draw) p.def.draw(ctx, null); ctx.restore();
            break;
          }
        }
      }
      // beams
      for (const b of world.beams) {
        const k = b.life / b.max;
        ctx.globalCompositeOperation = 'lighter';
        if (b.type === 'laser' || b.type === 'rail') {
          const w0 = b.type === 'rail' ? 14 * k : 7 + Math.random() * 3;
          ctx.strokeStyle = b.color; ctx.globalAlpha = 0.35; ctx.lineWidth = w0 * 2.2; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(b.x0, b.y0); ctx.lineTo(b.x1, b.y1); ctx.stroke();
          ctx.globalAlpha = 1; ctx.lineWidth = w0 * 0.8; ctx.beginPath(); ctx.moveTo(b.x0, b.y0); ctx.lineTo(b.x1, b.y1); ctx.stroke();
          ctx.strokeStyle = '#ffffff'; ctx.lineWidth = w0 * 0.3; ctx.beginPath(); ctx.moveTo(b.x0, b.y0); ctx.lineTo(b.x1, b.y1); ctx.stroke();
        } else if (b.type === 'lightning') {
          ctx.strokeStyle = b.color; ctx.lineWidth = 3 * k + 1; ctx.globalAlpha = k;
          for (let pass = 0; pass < 2; pass++) {
            ctx.beginPath(); ctx.moveTo(b.x0, b.y0);
            const n = 8; const dx = b.x1 - b.x0, dy = b.y1 - b.y0; const L = Math.hypot(dx, dy) || 1;
            for (let i = 1; i < n; i++) { const t = i / n; const off = (Math.sin(b.seed + i * 12.9 + pass * 7 + world.time * 60) * 0.5) * Math.min(26, L * 0.1); ctx.lineTo(b.x0 + dx * t - dy / L * off, b.y0 + dy * t + dx / L * off); }
            ctx.lineTo(b.x1, b.y1); ctx.stroke();
            ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.2;
          }
        } else if (b.type === 'magnet') {
          ctx.strokeStyle = b.color; ctx.lineWidth = 2;
          for (let i = 0; i < 4; i++) {
            const t = ((world.time * 1.8 + i / 4) % 1);
            const d = Math.hypot(b.x1 - b.x0, b.y1 - b.y0) * (1 - t);
            ctx.globalAlpha = t * 0.8;
            ctx.beginPath(); ctx.arc(b.x0 + Math.cos(b.a) * d * 0.1, b.y0 + Math.sin(b.a) * d * 0.1, 0.1, 0, 0.1); ctx.stroke();
            ctx.beginPath(); ctx.arc(b.x0, b.y0, d, b.a - 0.35, b.a + 0.35); ctx.stroke();
          }
        }
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
      }
    },
  };

  // ---------- crates ----------
  BR.Crates = {
    timer: 3,
    reset(world) { this.timer = BR.rand(0.6, 1.4); world.crates = []; },
    pickWeapon(world) {
      if (world.mods.oneWeapon) return world.mods.oneWeapon;
      const pool = world.weaponPool || BR.WEAPONS;
      let tot = 0; for (const w of pool) tot += w.weight;
      let x = Math.random() * tot;
      for (const w of pool) { x -= w.weight; if (x <= 0) return w.id; }
      return 'spark';
    },
    spawn(world, x, id) {
      const view = world.view || { x: 0, y: 0, w: 1280, h: 720 };
      if (x === undefined) {
        // pick a column above solid ground
        const solids = world.rects.filter((r) => !r.off && !r.noCrate && r.w > 60 && r.y > view.y + 120);
        const R = solids.length ? BR.pick(solids) : { x: view.x + 200, w: view.w - 400 };
        x = R.x + 20 + Math.random() * (R.w - 40);
      }
      world.crates.push({ x, y: view.y - 40, vx: 0, vy: 0, w: 28, h: 24, id: id || this.pickWeapon(world), landed: false, age: 0, chute: true, gold: !id && !world.mods.oneWeapon && Math.random() < 0.05 });
    },
    update(dt, world) {
      if (!world.noCrates) {
        this.timer -= dt;
        const max = world.maxCrates || Math.max(3, world.robots.filter((r) => r.alive).length);
        if (this.timer <= 0) { // faster when most of the field is unarmed, so nobody stands around empty-handed for long
          const alive = world.robots.filter((r) => r.alive), bare = alive.filter((r) => !r.weapon || r.weapon.ammo <= 0).length;
          this.timer = BR.rand(2.2, 3.6) * (world.crateRate || 1) * (bare > alive.length / 2 ? 0.55 : 1) * Math.max(0.6, 1 - (world.fightT || 0) / 150); if (world.crates.length < max) this.spawn(world); }
      }
      for (const c of world.crates) {
        c.age += dt;
        if (!c.landed) {
          c.vy += 1500 * dt * (c.chute && c.vy > 230 ? 0 : 1);
          if (c.chute && c.vy > 230) c.vy = 230;
          c.vx *= Math.exp(-2 * dt);
          const nx = c.x + c.vx * dt, ny = c.y + c.vy * dt;
          const hit = P.raycast(c.x, c.y + c.h / 2, nx, ny + c.h / 2, world.rects, { oneWay: true });
          if (hit && hit.ny < 0) { c.y = hit.y - c.h / 2; c.x = nx; c.landed = true; c.ground = hit.rect; c.gx = c.x - hit.rect.x; c.vy = 0; c.chute = false; fx() && fx().emit('dust', c.x, c.y + c.h / 2, { n: 6 }); sfx('clank', { x: c.x, vol: 0.4 }); }
          else { c.x = nx; c.y = ny; }
        } else if (c.ground) {
          c.x = c.ground.x + c.gx; c.y = c.ground.y - c.h / 2;
          if (c.ground.off) { c.landed = false; c.ground = null; }
        }
        if (c.y > (world.bounds.y + world.bounds.h)) c.dead = true;
        // pickup
        for (const r of world.robots) {
          if (!r.alive || c.dead || r.status.frozen > 0) continue;
          if (r.weapon && r.weapon.ammo > 0 && !(r.isBot && (r.weapon.ammo < 2 || BR.weaponValue(c.id) > BR.weaponValue(r.weapon.def.id) * 2.2))) continue;
          const cc = r.center();
          if (Math.abs(cc.x - c.x) < 26 * r.scale + c.w / 2 && Math.abs(cc.y - c.y) < 38 * r.scale + c.h / 2) {
            BR.giveWeapon(r, c.id);
            if (c.gold && r.weapon) { r.weapon.gold = true; r.weapon.ammo = Math.ceil(r.weapon.ammo * 1.5); if (fx()) fx().emit('confetti', c.x, c.y, { n: 18 }); }
            c.dead = true;
            const def = BR.WEAPON_BY_ID[c.id];
            if (fx()) { fx().emit('flash', c.x, c.y, { size: 50, color: BR.CLASS_COLOR[def.cls] }); fx().emit('text', cc.x, cc.y - 70 * r.scale, { text: def.name, color: BR.CLASS_COLOR[def.cls], size: 24 }); }
            sfx('pickup', { x: c.x });
            if (world.onPickup) world.onPickup(r, def);
          }
        }
      }
      world.crates = world.crates.filter((c) => !c.dead);
    },
    draw(ctx, world, alpha) {
      // draw projectiles between their last two physics positions (smooth on 120/144 Hz screens)
      const a = alpha === undefined ? 1 : alpha;
      for (const p of world.projectiles) if (p.ox !== undefined) { p.sx = p.x; p.sy = p.y; p.x = p.ox + (p.x - p.ox) * a; p.y = p.oy + (p.y - p.oy) * a; }
      try { this.drawAll(ctx, world); } finally { for (const p of world.projectiles) if (p.sx !== undefined) { p.x = p.sx; p.y = p.sy; p.sx = undefined; } }
    },
    drawAll(ctx, world) {
      const F = fx();
      for (const c of world.crates) {
        const def = BR.WEAPON_BY_ID[c.id];
        const col = c.gold ? '#ffd700' : BR.CLASS_COLOR[def.cls];
        ctx.save(); ctx.translate(c.x, c.y);
        if (c.chute) {
          ctx.strokeStyle = 'rgba(220,230,255,0.6)'; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(-12, -10); ctx.lineTo(-26, -46); ctx.moveTo(12, -10); ctx.lineTo(26, -46); ctx.stroke();
          ctx.fillStyle = col; ctx.globalAlpha = 0.85;
          ctx.beginPath(); ctx.moveTo(-30, -44); ctx.quadraticCurveTo(0, -78, 30, -44); ctx.quadraticCurveTo(0, -52, -30, -44); ctx.fill(); ctx.globalAlpha = 1;
        }
        // the weapon itself floats over its drop spot, so players see what they'll get
        const hover = c.landed ? Math.sin(c.age * 3) * 3 - 6 : 0;
        const bob = c.landed ? Math.sin(c.age * 2.2) * 0.06 : Math.sin(c.age * 4) * 0.1;
        const g = F && F.glowSprite(col, 30);
        if (c.landed) {
          // soft pad of light on the floor under it
          ctx.save(); ctx.translate(0, c.h / 2 - 1); ctx.scale(1, 0.22);
          if (g) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5 + Math.sin(c.age * 5) * 0.15; ctx.drawImage(g, -34, -34, 68, 68); }
          ctx.restore(); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
        }
        ctx.translate(0, hover); ctx.rotate(bob);
        if (g) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.3 + Math.sin(c.age * 5) * 0.12; ctx.drawImage(g, -32, -32, 64, 64); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
        const len = def.len || 22, k = Math.min(2, 48 / len);
        ctx.scale(k, k); ctx.translate(-len * 0.42, 0);
        const ws = c.ws || (c.ws = { def, ammo: def.ammo, cd: 0, heat: 0, spin: 0, spinA: 0, charge: 0, kickT: 0, burst: 0, burstT: 0, alt: 0, over: false });
        if (def.draw) {
          // class-coloured rim so it reads against any background
          ctx.save(); ctx.shadowColor = col; ctx.shadowBlur = 10; def.draw(ctx, ws, null); ctx.restore();
          def.draw(ctx, ws, null);
        }
        ctx.restore();
        // its name, above it once landed and under it while it floats down (so you know what you are running for)
        {
          const nm = (c.gold ? '★ ' : '') + (BR.t ? BR.t(def.name) : def.name), ny = c.landed ? c.y - 30 : c.y + 32;
          ctx.save(); ctx.globalAlpha = c.landed ? Math.min(1, c.age * 3) * 0.95 : 0.8;
          ctx.font = "700 12px 'Chakra Petch', 'Cairo', sans-serif"; ctx.textAlign = 'center';
          ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(5,7,12,.9)'; ctx.strokeText(nm, c.x, ny);
          ctx.fillStyle = col; ctx.fillText(nm, c.x, ny);
          ctx.restore();
        }
      }
    },
  };

  // ---------- combat step: edges, firing, block/shove/throw ----------
  BR.Combat = {
    step(dt, world, intents) {
      const robots = world.robots;
      for (let i = 0; i < robots.length; i++) {
        const r = robots[i];
        const it = intents ? intents[i] : r.intent;
        if (!it) continue;
        this.robot(r, it, world, dt);
      }
      BR.Proj.update(dt, world);
      BR.Crates.update(dt, world);
    },
    robot(r, it, world, dt) {
      const prev = r.cPrev || (r.cPrev = {});
      const w = r.weapon;
      if (w) { w.cd -= dt; w.kickT = Math.max(0, w.kickT - dt * 4); w.spinA += w.spin * dt * 40; if (w.emptyT > 0) w.emptyT -= dt; if (w.pickT > 0) w.pickT -= dt; }
      const st = r.status;
      const can = r.alive && st.frozen <= 0 && st.dance <= 0;
      if (can) {
        if (it.block && !prev.block) { r.worldRef = world; r.tryBlock(world.time); }
        if (it.shove && !prev.shove) r.tryShove(world);
        if (it.throw && !prev.throw && w && !w.def.noThrow) this.throwWeapon(r, world);
        else if (w) this.fireLogic(r, it, prev, world, dt);
      } else if (w) { w.spin = Math.max(0, w.spin - dt * 2); w.charge = 0; }
      if (w && w.def.beam && (!it.fire || !can || w.ammo <= 0)) w.heat = Math.max(0, w.heat - dt * 0.8);
      prev.fire = it.fire; prev.block = it.block; prev.shove = it.shove; prev.throw = it.throw;
    },
    throwWeapon(r, world) {
      const w = r.weapon;
      const m = r.muzzle();
      const sp = 900;
      const heavy = w.def.twoHand ? 1.6 : w.def.cls === 'melee' ? 1.35 : w.def.cls === 'pistol' ? 0.8 : 1.1;
      spawn(world, 'thrown', m.x, m.y, Math.cos(r.aim) * sp + BR.P.vel(r.pts[2]).x * 0.5, Math.sin(r.aim) * sp - 220, { owner: r, dmg: Math.round(15 * heavy), kick: 600 * heavy, def: w.def });
      r.weapon = null;
      sfx('whoosh', { x: m.x });
    },
    fireLogic(r, it, prev, world, dt) {
      const w = r.weapon, def = w.def;
      const inf = world.mods.infiniteAmmo || r.infAmmo;
      const pressed = it.fire && !prev.fire;
      if (def.reload) {
        if (w.reloadT > 0) {
          w.reloadT -= dt;
          if (w.reloadT <= 0) { w.reloadT = 0; w.ammo = def.ammo; sfx('clank', { x: r.center().x, vol: 0.25, pitch: 1.6 }); }
          return;
        }
        if (w.ammo <= 0 && !inf) { w.reloadT = def.reload; sfx('empty', { x: r.center().x, vol: 0.35 }); return; }
      }
      if (w.ammo <= 0 && !inf) {
        if (pressed) { w.emptyT = 0.35; sfx('empty', { x: r.center().x, vol: 0.5 }); fx() && fx().emit('text', r.center().x, r.center().y - 60, { text: 'EMPTY!', color: '#ff3b5c', size: 18, life: 0.6 }); }
        return;
      }
      const use = (n = 1) => { if (!inf) w.ammo = Math.max(0, w.ammo - n); };
      if (def.beam) {
        if (it.fire && !w.over) {
          beamTick(r, world, w, dt);
          use(def.drain * dt);
          w.heat += dt / 2.4;
          if (w.heat >= 1) { w.over = true; sfx('overheat', { x: r.center().x }); }
          if (BR.Audio && (world.time * 20 | 0) % 3 === 0) sfx(def.sfx, { x: r.center().x, vol: 0.25 });
        }
        if (w.over && w.heat <= 0.35) w.over = false;
        return;
      }
      if (def.chargeTime) {
        if (it.fire && w.cd <= 0) {
          w.charge += dt / def.chargeTime;
          if (w.charge >= 1) { def.fire(r, world, w); use(); w.cd = 1 / def.rate; w.charge = 0; w.kickT = 1; }
        } else w.charge = Math.max(0, w.charge - dt * 3);
        return;
      }
      if (def.spinUp) {
        w.spin = it.fire ? Math.min(1, w.spin + dt / def.spinUp) : Math.max(0, w.spin - dt * 1.5);
        if (it.fire && w.spin >= 1 && w.cd <= 0) { def.fire(r, world, w); use(); w.cd = 1 / def.rate; w.kickT = 1; }
        return;
      }
      if (def.burst) {
        if (w.burst > 0) {
          w.burstT -= dt;
          if (w.burstT <= 0 && w.ammo > 0) { def.fire(r, world, w); use(); w.burst--; w.burstT = def.burstGap; w.kickT = 1; }
          return;
        }
        if (pressed && w.cd <= 0) { w.burst = def.burst; w.burstT = 0; w.cd = 1 / def.rate; }
        return;
      }
      if (pressed) w.buf = 0.18; else w.buf = (w.buf || 0) - dt;
      const want = def.auto ? it.fire : w.buf > 0 || (it.fire && r.isBot);
      if (want && w.cd <= 0) { def.fire(r, world, w); use(); w.cd = 1 / def.rate; w.kickT = 1; w.buf = 0; }
    },
    drawShields(ctx, world) {
      for (const r of world.robots) {
        if (!r.alive) continue;
        if (r.isBlocking(world.time)) {
          const c = r.center();
          const perfect = r.isPerfectBlock(world.time);
          const k = (world.time - r.blockT) / BR.BLOCK.DUR;
          const op = BR.easeOutBack ? Math.max(0.05, BR.easeOutBack(Math.min(1, (world.time - r.blockT) / 0.09))) : 1; // snaps open
          const col = perfect ? '#f5c542' : '#22e5ff';
          const sa = r.shieldAng(), x = c.x + Math.cos(sa) * 26 * r.scale, y = c.y + Math.sin(sa) * 26 * r.scale;
          ctx.globalCompositeOperation = 'lighter';
          const g = BR.Fx && BR.Fx.glowSprite(col, 40);
          if (g) { ctx.globalAlpha = 0.5 * (1 - k * 0.5); ctx.save(); ctx.translate(x, y); ctx.rotate(sa); ctx.drawImage(g, -30, -46 * r.scale, 60, 92 * r.scale); ctx.restore(); }
          ctx.globalAlpha = 1 - k * 0.6;
          ctx.strokeStyle = col; ctx.lineWidth = perfect ? 4 : 3;
          ctx.beginPath(); ctx.arc(c.x, c.y, 40 * r.scale * op, sa - 0.95 * op, sa + 0.95 * op); ctx.stroke();
          ctx.lineWidth = 1.2; ctx.strokeStyle = '#ffffff';
          ctx.beginPath(); ctx.arc(c.x, c.y, 37 * r.scale * op, sa - 0.8 * op, sa + 0.8 * op); ctx.stroke();
          ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
        }
      }
    },
  };
})(globalThis.BR = globalThis.BR || {});


