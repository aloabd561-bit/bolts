// ---------- decor.js ----------
// ===== decor: detailed platform materials (pre-rendered once per platform) + map props =====
(function (BR) {
  const hasDoc = typeof document !== 'undefined';
  const TAU = Math.PI * 2;
  const rng = (seed) => { let s = (Math.abs(Math.round(seed)) % 2147483646) + 1; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; };
  const rgb = (hex) => { const n = parseInt(String(hex).slice(1, 7), 16) || 0; return [n >> 16, (n >> 8) & 255, n & 255]; };
  const alpha = (hex, a) => { const c = rgb(hex); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; };
  const shade = (hex, k) => { const c = rgb(hex).map((v) => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)); return 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')'; };
  function mk(w, h) { if (!hasDoc) return null; const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r); g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h); g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r); g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath(); }
  function rivet(g, x, y, r) { g.fillStyle = 'rgba(0,0,0,0.5)'; g.beginPath(); g.arc(x + 0.6, y + 0.8, r, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,255,255,0.22)'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(x - r * 0.4, y - r * 0.5, r * 0.6, r * 0.4); }
  function crack(g, R, x, y, len, a) { g.beginPath(); g.moveTo(x, y); let cx = x, cy = y; for (let i = 0; i < 4; i++) { cx += (R() - 0.3) * len / 3; cy += R() * len / 3; g.lineTo(cx, cy); } g.strokeStyle = 'rgba(0,0,0,' + (a || 0.45) + ')'; g.lineWidth = 1.2; g.stroke(); }
  function hazard(g, x, y, w, h) { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = '#f5c542'; g.fillRect(x, y, w, h); g.fillStyle = '#14141a'; for (let i = -h; i < w; i += 16) { g.beginPath(); g.moveTo(x + i, y + h); g.lineTo(x + i + 8, y + h); g.lineTo(x + i + 8 + h, y); g.lineTo(x + i + h, y); g.fill(); } g.restore(); }
  function grime(g, R, w, h, n, a) { for (let i = 0; i < n; i++) { const x = R() * w, y = R() * h, s = 6 + R() * 26; const gr = g.createRadialGradient(x, y, 0, x, y, s); gr.addColorStop(0, 'rgba(0,0,0,' + (a || 0.18) + ')'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - s, y - s, s * 2, s * 2); } }
  function streaks(g, R, w, h, n, col) { for (let i = 0; i < n; i++) { const x = R() * w, l = 20 + R() * Math.min(120, h); const gr = g.createLinearGradient(0, 4, 0, 4 + l); gr.addColorStop(0, col || 'rgba(0,0,0,0.22)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x, 4, 2 + R() * 4, l); } }
  function base(g, w, h, c) { const gr = g.createLinearGradient(0, 0, 0, Math.min(h, 160)); gr.addColorStop(0, c[2]); gr.addColorStop(0.08, c[1]); gr.addColorStop(1, c[0]); g.fillStyle = gr; g.fillRect(0, 0, w, h); }

  // ---------- materials: paint(g, w, h, R, L, opt) in local pixel units ----------
  const MAT = {
    steel: { c: ['#171c2b', '#283049', '#3e4a6c'], paint(g, w, h, R, L) {
      const ph = Math.min(46, h);
      let x = 0;
      while (x < w) {
        const pw = 56 + R() * 56;
        g.fillStyle = 'rgba(255,255,255,' + (0.02 + R() * 0.04) + ')'; g.fillRect(x + 2, 2, Math.min(pw, w - x) - 4, h - 4);
        g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(x, 0, 2, h); g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(x + 2, 0, 1, h);
        for (let y = 0; y < h; y += ph) for (const [rx, ry] of [[x + 6, y + 6], [x + pw - 6, y + 6], [x + 6, y + ph - 6], [x + pw - 6, y + ph - 6]]) if (rx < w - 3 && ry < h - 3) rivet(g, rx, ry, 1.8);
        if (h > 60 && R() < 0.4) { g.strokeStyle = 'rgba(0,0,0,0.2)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x + 8, 14); g.lineTo(x + pw - 8, Math.min(h, 120) - 8); g.moveTo(x + pw - 8, 14); g.lineTo(x + 8, Math.min(h, 120) - 8); g.stroke(); }
        x += pw;
      }
      for (let y = ph; y < h; y += ph) { g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(0, y, w, 2); g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(0, y + 2, w, 1); }
      g.strokeStyle = 'rgba(255,255,255,0.035)'; g.lineWidth = 1; for (let i = 0; i < w / 6; i++) { const y = R() * h; g.beginPath(); g.moveTo(R() * w, y); g.lineTo(R() * w, y + R() * 2); g.stroke(); }
      if (h >= 24 && R() < 0.45) hazard(g, 0, 4, w, 5);
      streaks(g, R, w, h, w / 40);
    } },
    concrete: { c: ['#22242a', '#3a3d45', '#5a5e68'], paint(g, w, h, R, L) {
      for (let i = 0; i < w * h / 90; i++) { g.fillStyle = R() < 0.5 ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.05)'; g.fillRect(R() * w, R() * h, 1.5, 1.5); }
      for (let y = 34; y < h; y += 38) { g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, y, w, 1.5); }
      for (let y = 18; y < h - 6; y += 38) for (let x = 24; x < w - 6; x += 60) { g.fillStyle = 'rgba(0,0,0,0.45)'; g.beginPath(); g.arc(x, y, 2.2, 0, TAU); g.fill(); }
      streaks(g, R, w, h, w / 30, 'rgba(20,14,8,0.28)');
      for (let i = 0; i < w / 90; i++) crack(g, R, R() * w, R() * h * 0.6, 40, 0.35);
      g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(0, 0, w, 5); g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, 5, w, 2);
      if (h > 40) for (let i = 0; i < w / 160; i++) { const x = 20 + R() * (w - 40); g.fillStyle = '#6a4a32'; g.fillRect(x, 0, 3, 6); g.fillRect(x + 7, 0, 3, 6); }
      grime(g, R, w, h, w / 50, 0.2);
    } },
    brick: { c: ['#2a1612', '#4a2820', '#6a3a2a'], paint(g, w, h, R, L) {
      const bh = 13, bw = 30;
      for (let y = 0, row = 0; y < h; y += bh, row++) for (let x = (row % 2) * -bw / 2; x < w; x += bw) {
        const k = R(); g.fillStyle = k < 0.08 ? '#1a0e0c' : 'rgb(' + Math.round(80 + k * 40) + ',' + Math.round(38 + k * 18) + ',' + Math.round(28 + k * 12) + ')';
        g.fillRect(x + 1, y + 1, bw - 2, bh - 2); g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(x + 1, y + 1, bw - 2, 2);
      }
      grime(g, R, w, h, w / 40, 0.25); streaks(g, R, w, h, w / 50);
      g.fillStyle = '#5a5a62'; g.fillRect(0, 0, w, 6); g.fillStyle = 'rgba(255,255,255,0.15)'; g.fillRect(0, 0, w, 2);
    } },
    roof: { c: ['#141824', '#232a3c', '#384260'], paint(g, w, h, R, L) {
      // a building top: parapet cap, then a facade with windows
      g.fillStyle = '#4a5270'; g.fillRect(0, 0, w, 10); g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(0, 0, w, 2); g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(0, 10, w, 3);
      for (let x = 8; x < w - 4; x += 22) rivet(g, x, 5, 1.4);
      for (let y = 30; y < h - 10; y += 48) for (let x = 14; x < w - 24; x += 38) {
        const lit = R() < 0.35;
        g.fillStyle = '#0a0d16'; g.fillRect(x - 1, y - 1, 22, 28);
        g.fillStyle = lit ? alpha(L, 0.55 + R() * 0.3) : 'rgba(40,60,100,' + (0.25 + R() * 0.2) + ')'; g.fillRect(x, y, 20, 26);
        g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(x + 9, y, 2, 26); g.fillRect(x, y + 12, 20, 2);
        g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(x - 2, y + 27, 24, 2);
      }
      streaks(g, R, w, h, w / 35);
    } },
    lab: { c: ['#0e1e26', '#16303a', '#23505e'], paint(g, w, h, R, L) {
      for (let x = 0; x < w; x += 48) for (let y = 12; y < h; y += 40) { rr(g, x + 3, y + 3, 42, 34, 4); g.fillStyle = 'rgba(255,255,255,0.04)'; g.fill(); g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 1.5; g.stroke(); if (R() < 0.15) { g.fillStyle = 'rgba(0,0,0,0.35)'; for (let k = 0; k < 4; k++) g.fillRect(x + 10, y + 10 + k * 5, 26, 2); } }
      g.fillStyle = alpha(L, 0.85); g.fillRect(0, 7, w, 2); g.fillStyle = alpha(L, 0.2); g.fillRect(0, 4, w, 8);
      for (let x = 20; x < w; x += 90) { g.fillStyle = alpha(L, 0.5 + R() * 0.4); g.fillRect(x, 16, 4, 4); }
    } },
    rock: { c: ['#1a0e0c', '#2c1712', '#4a2418'], paint(g, w, h, R, L) {
      for (let i = 0; i < w * h / 500 + 6; i++) {
        const x = R() * w, y = R() * h, s = 8 + R() * 22, k = R();
        g.fillStyle = 'rgb(' + Math.round(40 + k * 40) + ',' + Math.round(22 + k * 18) + ',' + Math.round(16 + k * 12) + ')';
        g.beginPath(); for (let a = 0; a < 6; a++) { const rr2 = s * (0.6 + R() * 0.5); g.lineTo(x + Math.cos(a / 6 * TAU) * rr2, y + Math.sin(a / 6 * TAU) * rr2 * 0.7); } g.closePath(); g.fill();
        g.fillStyle = 'rgba(255,200,150,0.06)'; g.fillRect(x - s * 0.4, y - s * 0.5, s * 0.6, 2);
      }
      for (let i = 0; i < w / 50; i++) crack(g, R, R() * w, R() * h, 30, 0.5);
      const gr = g.createLinearGradient(0, h - 30, 0, h); gr.addColorStop(0, 'rgba(255,90,31,0)'); gr.addColorStop(1, alpha(L, 0.35)); g.fillStyle = gr; g.fillRect(0, h - 30, w, 30);
    } },
    stone: { c: ['#2a1e1a', '#4a3630', '#7a5e50'], paint(g, w, h, R, L, o) {
      const bh = 26;
      for (let y = 0, row = 0; y < h; y += bh, row++) { let x = row % 2 ? -20 : 0; while (x < w) { const bw = 40 + R() * 44, k = R();
        g.fillStyle = 'rgb(' + Math.round(70 + k * 34) + ',' + Math.round(52 + k * 26) + ',' + Math.round(44 + k * 20) + ')'; g.fillRect(x + 1.5, y + 1.5, bw - 3, bh - 3);
        g.fillStyle = 'rgba(255,230,200,0.14)'; g.fillRect(x + 1.5, y + 1.5, bw - 3, 2); g.fillRect(x + 1.5, y + 1.5, 2, bh - 3);
        g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(x + 1.5, y + bh - 4, bw - 3, 2.5);
        if (o && o.glyphs && R() < 0.2 && bh > 20) { g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 1.5; const cx = x + bw / 2, cy = y + bh / 2; g.strokeRect(cx - 6, cy - 6, 12, 12); g.beginPath(); g.moveTo(cx - 6, cy); g.lineTo(cx + 6, cy); g.moveTo(cx, cy - 6); g.lineTo(cx, cy + 3); g.stroke(); }
        if (R() < 0.15) crack(g, R, x + R() * bw, y + 2, 18, 0.5);
        x += bw; } }
      grime(g, R, w, h, w / 40, 0.22);
    } },
    wood: { c: ['#2a1a10', '#4a2e1c', '#7a5030'], paint(g, w, h, R, L) {
      for (let y = 0; y < h; y += 12) { const k = R(); g.fillStyle = 'rgb(' + Math.round(90 + k * 40) + ',' + Math.round(56 + k * 24) + ',' + Math.round(32 + k * 14) + ')'; g.fillRect(0, y + 1, w, 10.5);
        g.strokeStyle = 'rgba(0,0,0,0.18)'; g.lineWidth = 1; for (let i = 0; i < w / 40; i++) { const x = R() * w; g.beginPath(); g.moveTo(x, y + 3 + R() * 6); g.quadraticCurveTo(x + 20, y + 2 + R() * 8, x + 40 + R() * 30, y + 4 + R() * 5); g.stroke(); }
        for (let x = R() * 60; x < w; x += 70 + R() * 60) { g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(x, y + 1, 2, 10.5); rivet(g, x + 5, y + 6, 1.3); } }
    } },
    train: { c: ['#2a1c18', '#4a2e22', '#7a4a2e'], paint(g, w, h, R, L) {
      for (let x = 0; x < w; x += 10) { g.fillStyle = (x / 10) % 2 ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.05)'; g.fillRect(x, 0, 5, h); }
      g.fillStyle = '#5a5e68'; g.fillRect(0, 0, w, 7); g.fillStyle = 'rgba(255,255,255,0.2)'; g.fillRect(0, 0, w, 2);
      for (let x = 6; x < w; x += 18) rivet(g, x, 4, 1.2);
      for (let y = 20; y < h; y += 40) { g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(0, y, w, 2); }
      for (let x = 30; x < w - 60; x += 74) { g.fillStyle = '#0c0e14'; rr(g, x, 28, 46, 30, 5); g.fill(); g.fillStyle = alpha(L, 0.25 + R() * 0.25); rr(g, x + 3, 31, 40, 24, 4); g.fill(); g.fillStyle = 'rgba(255,255,255,0.15)'; g.fillRect(x + 6, 33, 14, 3); }
      if (w > 200) { g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(w / 2 - 22, 24, 44, h - 24); g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(w / 2 - 1, 24, 2, h - 24); }
      g.fillStyle = 'rgba(245,197,66,0.6)'; g.fillRect(0, 70, w, 4);
      streaks(g, R, w, h, w / 25, 'rgba(90,40,10,0.35)');
      if (h > 110) for (let x = 40; x < w; x += w - 100) { g.fillStyle = '#0a0a0c'; g.beginPath(); g.arc(x, h - 6, 22, 0, TAU); g.arc(x + 50, h - 6, 22, 0, TAU); g.fill(); g.fillStyle = '#3a3e48'; g.beginPath(); g.arc(x, h - 6, 10, 0, TAU); g.arc(x + 50, h - 6, 10, 0, TAU); g.fill(); }
    } },
    arena: { c: ['#151226', '#211c3c', '#332b5c'], paint(g, w, h, R, L) {
      for (let x = 0; x < w; x += 80) { g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x, 0, 2, h); g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(x + 2, 14, 76, h); }
      g.fillStyle = alpha(L, 0.9); g.fillRect(0, 8, w, 2); g.fillStyle = alpha(L, 0.18); g.fillRect(0, 4, w, 10);
      if (h > 40) for (let x = 40; x < w - 40; x += 160) { g.save(); g.translate(x + 40, 50); g.fillStyle = alpha(L, 0.12); g.beginPath(); g.moveTo(-8, -20); g.lineTo(6, -20); g.lineTo(-2, -2); g.lineTo(10, -2); g.lineTo(-8, 22); g.lineTo(-2, 4); g.lineTo(-12, 4); g.closePath(); g.fill(); g.restore(); }
      for (let x = 10; x < w; x += 20) { g.fillStyle = alpha(L, 0.25 + R() * 0.4); g.fillRect(x, Math.min(20, h - 5), 6, 3); }
      for (let x = 6; x < w; x += 30) rivet(g, x, 3, 1.1);
    } },
    ice: { c: ['#3a6a8c', '#7ab8dc', '#e8f8ff'], paint(g, w, h, R, L) {
      let x = 0; while (x < w) { const bw = 50 + R() * 60; g.fillStyle = 'rgba(255,255,255,' + (0.05 + R() * 0.1) + ')'; g.fillRect(x + 2, 6, bw - 4, h - 8); g.fillStyle = 'rgba(30,70,110,0.45)'; g.fillRect(x, 0, 2, h); x += bw; }
      for (let i = 0; i < w / 40; i++) { g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 1; const x0 = R() * w, y0 = 6 + R() * h * 0.5; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + (R() - 0.5) * 30, y0 + 10 + R() * 20); g.lineTo(x0 + (R() - 0.5) * 40, y0 + 20 + R() * 30); g.stroke(); }
      for (let i = 0; i < w * h / 600; i++) { g.fillStyle = 'rgba(255,255,255,0.45)'; g.beginPath(); g.arc(R() * w, 10 + R() * (h - 10), 0.8 + R() * 1.6, 0, TAU); g.fill(); }
      g.fillStyle = 'rgba(255,255,255,0.35)'; for (let x2 = 30; x2 < w - 40; x2 += 110) { g.beginPath(); g.moveTo(x2, 5); g.lineTo(x2 + 40, 5); g.lineTo(x2 + 30, 9); g.lineTo(x2 - 10, 9); g.fill(); }
      g.fillStyle = '#f4fbff'; g.fillRect(0, 0, w, 4);
    } },
    snowrock: { c: ['#1c2232', '#3a4458', '#6a7488'], paint(g, w, h, R, L) { MAT.rock.paint(g, w, h, R, '#9fd8ff'); } },
    pipe: { c: ['#22293e', '#323c5a', '#4c5a80'], paint(g, w, h, R, L) {
      const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(0,0,0,0.45)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.18)'); gr.addColorStop(1, 'rgba(0,0,0,0.5)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      for (let y = 18; y < h; y += 46) { g.fillStyle = '#5a6890'; g.fillRect(-2, y, w + 4, 7); g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(-2, y + 7, w + 4, 2); rivet(g, 4, y + 3.5, 1.5); rivet(g, w - 4, y + 3.5, 1.5); }
      streaks(g, R, w, h, 3, 'rgba(90,50,20,0.3)');
    } },
    crane: { c: ['#3a3418', '#6a5a20', '#b89a2a'], paint(g, w, h, R, L) {
      g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 2.5; const s = h; for (let x = 0; x < w; x += s) { g.beginPath(); g.moveTo(x, 2); g.lineTo(x + s, h - 2); g.moveTo(x + s, 2); g.lineTo(x, h - 2); g.stroke(); }
      g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(0, 0, w, 3); g.fillRect(0, h - 3, w, 3);
      for (let x = 10; x < w; x += 30) rivet(g, x, 6, 1.6);
    } },
    piston: { c: ['#1a1e2a', '#3a4258', '#6a7698'], paint(g, w, h, R, L) { MAT.steel.paint(g, w, h, R, L); g.fillStyle = 'rgba(255,59,92,0.85)'; g.fillRect(0, h - 5, w, 3); } },
    container: { c: ['#3a1414', '#6a2222', '#9a3a2a'], paint(g, w, h, R, L) {
      for (let x = 4; x < w; x += 9) { g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x, 4, 3, h - 8); g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(x + 3, 4, 2, h - 8); }
      g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(0, 0, w, 4); g.fillRect(0, h - 4, w, 4); g.fillRect(0, 0, 4, h); g.fillRect(w - 4, 0, 4, h);
      g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(10, 10, Math.min(46, w * 0.3), 5); g.fillRect(10, 18, Math.min(26, w * 0.2), 4);
      streaks(g, R, w, h, w / 20, 'rgba(60,30,10,0.4)');
    } },
    server: { c: ['#0a0e14', '#141c26', '#24303e'], paint(g, w, h, R, L) {
      for (let x = 6; x < w - 6; x += 44) { g.fillStyle = '#05080c'; g.fillRect(x, 10, 38, h - 14); for (let y = 14; y < h - 8; y += 9) { g.fillStyle = '#1a2230'; g.fillRect(x + 2, y, 34, 7); g.fillStyle = R() < 0.6 ? alpha(L, 0.8) : (R() < 0.5 ? '#7dff5a' : '#f5c542'); g.fillRect(x + 4, y + 2.5, 2, 2); g.fillRect(x + 8, y + 2.5, 2, 2); g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(x + 14, y + 2, 20, 1); } }
      g.fillStyle = alpha(L, 0.8); g.fillRect(0, 5, w, 2);
    } },
    temple: { c: ['#22281a', '#3e4630', '#6a7450'], paint(g, w, h, R, L) { MAT.stone.paint(g, w, h, R, L, { glyphs: true }); g.fillStyle = 'rgba(40,80,30,0.2)'; g.fillRect(0, 0, w, h); } },
    tile: { c: ['#1a1f2e', '#2a3248', '#46527a'], paint(g, w, h, R, L) {
      for (let x = 0; x < w; x += 32) for (let y = 8; y < h; y += 32) { g.fillStyle = 'rgba(255,255,255,' + (0.02 + R() * 0.05) + ')'; g.fillRect(x + 1, y + 1, 30, 30); g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(x, y, 32, 1); g.fillRect(x, y, 1, 32); }
      g.fillStyle = alpha(L, 0.6); for (let x = 16; x < w; x += 64) g.fillRect(x, 3, 10, 2);
      g.fillStyle = '#56628a'; g.fillRect(0, 0, w, 2);
    } },
    crumble: { c: ['#2a201c', '#5a4636', '#a88a6a'], paint(g, w, h, R, L) { MAT.stone.paint(g, w, h, R, L); for (let i = 0; i < w / 25; i++) crack(g, R, R() * w, 2, 16, 0.6); } },
    lift: { c: ['#22201a', '#4a4430', '#8a7a40'], paint(g, w, h, R, L) { MAT.crane.paint(g, w, h, R, L); hazard(g, 0, h - 6, w, 4); } },
    sign: { c: ['#2a2a10', '#6a6020', '#f5c542'], paint(g, w, h, R, L) { hazard(g, 3, 3, w - 6, h - 6); g.fillStyle = '#111'; g.fillRect(w / 2 - 3, 6, 6, h - 12); } },
    stone2: null,
  };
  MAT.steel2 = MAT.steel;
  delete MAT.stone2;
  const ALIAS = { fan: 'steel', tramp: 'steel', crusher: 'steel', conveyor: 'steel' };

  // theme-specific top dressing: snow caps, grass, moss, sand
  function topper(g, w, h, kind, R) {
    if (kind === 'snow') {
      g.fillStyle = '#eef6ff'; g.beginPath(); g.moveTo(0, 7); for (let x = 0; x <= w; x += 10) g.lineTo(x, 4 + R() * 5); g.lineTo(w, 0); g.lineTo(0, 0); g.fill();
      for (let x = 6; x < w; x += 18 + R() * 30) { g.beginPath(); g.moveTo(x, 6); g.quadraticCurveTo(x + 3, 12 + R() * 8, x + 6, 6); g.fill(); }
      g.fillStyle = 'rgba(160,210,255,0.5)'; g.fillRect(0, 0, w, 1.5);
    } else if (kind === 'grass' || kind === 'moss') {
      g.fillStyle = kind === 'grass' ? '#3c6a22' : '#4a5a2a'; g.fillRect(0, 0, w, 5);
      for (let x = 0; x < w; x += 3) { const l = 3 + R() * (kind === 'grass' ? 9 : 4); g.fillStyle = R() < 0.5 ? '#5a9a30' : '#3c7a24'; g.fillRect(x, -l + 4, 2, l); }
      for (let x = 10; x < w; x += 30 + R() * 50) { g.fillStyle = 'rgba(60,110,30,0.8)'; g.beginPath(); g.moveTo(x, 4); g.quadraticCurveTo(x + 2, 12 + R() * 16, x + 5, 4); g.fill(); }
    } else if (kind === 'sand') {
      g.fillStyle = 'rgba(220,170,110,0.55)'; g.beginPath(); g.moveTo(0, 5); for (let x = 0; x <= w; x += 16) g.lineTo(x, 2 + R() * 4); g.lineTo(w, 0); g.lineTo(0, 0); g.fill();
    }
  }

  const Decor = (BR.Decor = {
    MAT, alpha, shade, rng,
    // paint a detailed solid platform into g (local coords 0..w, 0..h)
    paintSurface(g, w, h, style, light, seed, opt) {
      const st = MAT[style] ? style : (ALIAS[style] || 'steel');
      const M = MAT[st], R = rng(seed + w * 7 + h * 13), L = light || '#22e5ff';
      base(g, w, h, M.c);
      g.save(); g.beginPath(); g.rect(0, 0, w, h); g.clip();
      M.paint(g, w, h, R, L, opt || {});
      if (h < 34) { g.fillStyle = 'rgba(0,0,0,0.28)'; for (let x = 6; x < w - 8; x += 16) g.fillRect(x, h - 5, 8, 2); }
      // depth: darker towards the bottom of what can be seen, light spill on top
      const ao = g.createLinearGradient(0, 0, 0, Math.min(h, 200)); ao.addColorStop(0, 'rgba(0,0,0,0)'); ao.addColorStop(1, 'rgba(0,0,0,0.38)'); g.fillStyle = ao; g.fillRect(0, 0, w, h);
      const sp = g.createLinearGradient(0, 0, 0, Math.min(30, h)); sp.addColorStop(0, alpha(L, 0.16)); sp.addColorStop(1, alpha(L, 0)); g.fillStyle = sp; g.fillRect(0, 0, w, Math.min(30, h));
      g.fillStyle = 'rgba(255,255,255,0.07)'; g.fillRect(0, 0, 2, h);
      g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(w - 2, 0, 2, h);
      if (opt && opt.topper && h >= 14 && st !== 'ice' && st !== 'pipe') topper(g, w, h, opt.topper, R);
      g.restore();
      g.strokeStyle = '#05070c'; g.lineWidth = 2; g.strokeRect(1, 1, w - 2, h - 2);
    },
    PLANKS: ['grate', 'wood', 'neon', 'stone', 'ice'],
    paintPlank(g, w, h, kind, light, seed) {
      const R = rng(seed + w), L = light || '#22e5ff';
      g.fillStyle = '#05070c'; g.fillRect(0, 0, w, h);
      if (kind === 'wood') {
        for (let x = 1; x < w - 1; x += 22) { const k = R(); g.fillStyle = 'rgb(' + Math.round(100 + k * 40) + ',' + Math.round(64 + k * 22) + ',' + Math.round(36 + k * 12) + ')'; g.fillRect(x, 1, 21, h - 3); g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(x, 1, 21, 2); rivet(g, x + 4, h / 2, 1.2); rivet(g, x + 17, h / 2, 1.2); }
        g.fillStyle = '#3a2414'; g.fillRect(0, h - 3, w, 3);
      } else if (kind === 'neon') {
        g.fillStyle = 'rgba(30,10,50,0.9)'; g.fillRect(1, 1, w - 2, h - 2);
        g.fillStyle = alpha(L, 0.9); g.fillRect(0, 0, w, 2); g.fillRect(0, h - 2, w, 2);
        for (let x = 10; x < w - 10; x += 14) { g.fillStyle = alpha(L, 0.18 + R() * 0.25); g.fillRect(x, 4, 8, h - 8); }
      } else if (kind === 'stone') {
        let x = 1; while (x < w - 1) { const bw = 24 + R() * 30, k = R(); g.fillStyle = 'rgb(' + Math.round(80 + k * 30) + ',' + Math.round(62 + k * 24) + ',' + Math.round(50 + k * 18) + ')'; g.fillRect(x, 1, Math.min(bw, w - 1 - x) - 1.5, h - 2); g.fillStyle = 'rgba(255,230,200,0.15)'; g.fillRect(x, 1, Math.min(bw, w - 1 - x) - 1.5, 2); x += bw; }
      } else if (kind === 'ice') {
        g.fillStyle = 'rgba(170,220,255,0.75)'; g.fillRect(1, 1, w - 2, h - 2); g.fillStyle = '#f4fbff'; g.fillRect(0, 0, w, 3);
        for (let i = 0; i < w / 20; i++) { g.fillStyle = 'rgba(255,255,255,0.6)'; g.fillRect(R() * w, 4 + R() * (h - 6), 4 + R() * 10, 1); }
      } else {
        g.fillStyle = '#2a3350'; g.fillRect(1, 1, w - 2, h - 2);
        g.fillStyle = '#4a5680'; g.fillRect(1, 1, w - 2, 3);
        g.fillStyle = '#05070c'; for (let x = 8; x < w - 6; x += 12) g.fillRect(x, 5, 6, h - 7);
        g.fillStyle = '#3a4566'; g.fillRect(1, h - 3, w - 2, 2);
        for (let x = 4; x < w; x += w - 8) rivet(g, x, 3, 1.2);
      }
    },
    // cached texture for a rect (re-made if resolution changes)
    texture(r, style, light, opt, kind) {
      const K = Math.min(2, Math.max(1, (BR.Game && BR.Game.dpr) || 1)) ; // capped: big floors stay a few MB
      const key = (kind || style) + '|' + r.w + '|' + r.h + '|' + light + '|' + (opt && opt.topper) + '|' + K;
      if (r._tex && r._texKey === key) return r._tex;
      const pad = kind ? 0 : 14; // room above for grass / snow that pokes up
      const c = mk((r.w) * K, (r.h + pad) * K);
      if (!c) return null;
      const g = c.getContext('2d'); g.scale(K, K); g.translate(0, pad);
      const seed = (r.baseX || r.x) * 31 + (r.baseY || r.y) * 17;
      if (kind) this.paintPlank(g, r.w, r.h, kind, light, seed); else this.paintSurface(g, r.w, r.h, style, light, seed, opt);
      r._tex = c; r._texKey = key; r._texPad = pad;
      return c;
    },
    drawRect(ctx, r, style, light, opt, kind) {
      const c = this.texture(r, style, light, opt, kind);
      if (!c) return false;
      ctx.drawImage(c, r.x, r.y - r._texPad, r.w, r.h + r._texPad);
      return true;
    },

    // ---------- props ----------
    PROPS: {},
    drawPropNow(ctx, p, t, L) {
      const D = this.PROPS[p.t]; if (!D) return;
      ctx.save(); ctx.translate(p.x, p.y); if (p.flip) ctx.scale(-1, 1); if (p.s) ctx.scale(p.s, p.s); if (p.rot) ctx.rotate(p.rot);
      const R = rng((p.x * 13 + p.y * 7) | 0);
      if (D.draw) D.draw(ctx, p, L, R);
      if (D.live) D.live(ctx, p, t, L, R);
      ctx.restore();
    },
    // static part cached into a sprite; animated part drawn live on top
    drawProps(ctx, world, layer) {
      const props = world.props; if (!props || !props.length) return;
      const L = BR.Arena && BR.Arena.lightOf ? BR.Arena.lightOf(world) : '#22e5ff';
      const t = world.time, low = BR.Fx && BR.Fx.quality === 'low';
      for (const p of props) {
        if ((p.layer || 'mid') !== layer) continue;
        const D = this.PROPS[p.t]; if (!D) continue;
        if (layer === 'bg') ctx.globalAlpha = p.a || 0.7;
        ctx.save(); ctx.translate(p.x, p.y); if (p.flip) ctx.scale(-1, 1); if (p.s) ctx.scale(p.s, p.s);
        if (D.draw) {
          const box = typeof D.box === 'function' ? D.box(p) : D.box;
          const spr = this.propSprite(p, D, box, L);
          if (spr) ctx.drawImage(spr, box[0] - 2, box[1] - 2, box[2] - box[0] + 4, box[3] - box[1] + 4);
          else D.draw(ctx, p, L, rng((p.x * 13 + p.y * 7) | 0));
        }
        if (D.live && !(low && D.fancy)) D.live(ctx, p, t, L, rng((p.x * 13 + p.y * 7) | 0));
        ctx.restore();
        ctx.globalAlpha = 1;
      }
    },
    propSprite(p, D, box, L) {
      const K = Math.min(2, Math.max(1, (BR.Game && BR.Game.dpr) || 1)) * (p.s || 1);
      const key = L + '|' + K;
      if (p._spr && p._sprKey === key) return p._spr;
      const w = box[2] - box[0] + 4, h = box[3] - box[1] + 4;
      const c = mk(w * K, h * K); if (!c) return null;
      const g = c.getContext('2d'); g.scale(K, K); g.translate(-box[0] + 2, -box[1] + 2);
      D.draw(g, p, L, rng((p.x * 13 + p.y * 7) | 0));
      if (p.layer === 'bg') { g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(8,10,20,0.45)'; g.fillRect(box[0] - 2, box[1] - 2, w, h); }
      p._spr = c; p._sprKey = key;
      return c;
    },
  });

  // ---------- prop library (local coords: (0,0) is where it stands / hangs from) ----------
  const glow = (ctx, x, y, r, col, a) => { const g = BR.Fx && BR.Fx.glowSprite && BR.Fx.glowSprite(col, 40); if (!g) return; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a; ctx.drawImage(g, x - r, y - r, r * 2, r * 2); ctx.restore(); };
  const cone = (ctx, x, y, w0, w1, len, col, a) => { ctx.save(); ctx.globalCompositeOperation = 'lighter'; const gr = ctx.createLinearGradient(0, y, 0, y + len); gr.addColorStop(0, alpha(col, a)); gr.addColorStop(1, alpha(col, 0)); ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(x - w0, y); ctx.lineTo(x + w0, y); ctx.lineTo(x + w1, y + len); ctx.lineTo(x - w1, y + len); ctx.fill(); ctx.restore(); };
  const P = Decor.PROPS;
  P.barrel = { box: [-15, -40, 15, 1], draw(g, p, L) {
    const c = p.toxic ? '#2a6a2a' : (p.c || '#8a2a22');
    const gr = g.createLinearGradient(-14, 0, 14, 0); gr.addColorStop(0, shade(c, -0.5)); gr.addColorStop(0.35, shade(c, 0.25)); gr.addColorStop(1, shade(c, -0.6));
    g.fillStyle = gr; rr(g, -14, -38, 28, 38, 4); g.fill();
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(-14, -28, 28, 3); g.fillRect(-14, -12, 28, 3);
    g.fillStyle = shade(c, -0.3); g.beginPath(); g.ellipse(0, -38, 14, 3.5, 0, 0, TAU); g.fill();
    if (p.toxic) { g.fillStyle = '#c8ff3a'; g.beginPath(); g.arc(0, -20, 5, 0, TAU); g.fill(); g.fillStyle = '#1a3a10'; g.beginPath(); g.arc(0, -20, 2, 0, TAU); g.fill(); }
    else { g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(-8, -22, 16, 4); }
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(-14, -5, 28, 5);
  }, live(ctx, p, t) { if (p.toxic) glow(ctx, 0, -40, 22, '#7dff5a', 0.25 + Math.sin(t * 3 + p.x) * 0.08); } };
  P.crate = { box: [-19, -36, 19, 1], draw(g, p) {
    g.fillStyle = '#6a4424'; g.fillRect(-18, -34, 36, 34); g.strokeStyle = '#3a2210'; g.lineWidth = 3; g.strokeRect(-16.5, -32.5, 33, 31);
    g.lineWidth = 2.5; g.beginPath(); g.moveTo(-15, -31); g.lineTo(15, -3); g.stroke();
    g.fillStyle = 'rgba(255,220,160,0.15)'; for (let y = -30; y < -2; y += 7) g.fillRect(-15, y, 30, 1);
    g.fillStyle = 'rgba(255,255,255,0.15)'; g.fillRect(-18, -34, 36, 2); g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(-18, -3, 36, 3);
  } };
  P.crates = { box: [-40, -70, 40, 1], draw(g, p, L, R) { for (const [x, y] of [[-19, 0], [19, 0], [3, -34]]) { g.save(); g.translate(x, y); P.crate.draw(g, p); g.restore(); } } };
  P.lamp = { box: [-10, -132, 38, 1], draw(g) {
    g.fillStyle = '#1a1e2a'; g.fillRect(-3, -124, 6, 124); g.fillRect(-8, -8, 16, 8);
    g.fillRect(-3, -126, 30, 5); g.fillStyle = '#2a3046'; g.beginPath(); g.moveTo(16, -122); g.lineTo(36, -122); g.lineTo(32, -114); g.lineTo(20, -114); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.1)'; g.fillRect(-3, -124, 2, 116);
  }, live(ctx, p, t, L) { const f = 0.85 + Math.sin(t * 13 + p.x) * 0.04 + (Math.sin(t * 2.3 + p.x) > 0.97 ? -0.4 : 0); ctx.fillStyle = alpha('#fff6d0', f); ctx.fillRect(20, -115, 12, 3); glow(ctx, 26, -112, 30, p.c || '#ffd27a', 0.45 * f); cone(ctx, 26, -112, 6, 60, 112, p.c || '#ffd27a', 0.13 * f); }, fancy: false };
  P.hanglamp = { box: (p) => [-18, 0, 18, (p.len || 80) + 22], draw(g, p) {
    const l = p.len || 80; g.strokeStyle = '#2a3046'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, l); g.stroke();
    g.fillStyle = '#20263a'; g.beginPath(); g.moveTo(-16, l + 16); g.lineTo(16, l + 16); g.lineTo(6, l); g.lineTo(-6, l); g.fill(); g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(-6, l, 4, 14);
  }, live(ctx, p, t, L) { const l = p.len || 80, f = 0.9 + Math.sin(t * 9 + p.x) * 0.05; ctx.fillStyle = alpha('#fff6d0', f); ctx.fillRect(-10, l + 15, 20, 3); glow(ctx, 0, l + 18, 34, p.c || L, 0.4 * f); cone(ctx, 0, l + 17, 14, 90, p.cone || 170, p.c || L, 0.12 * f); } };
  P.sign = { box: (p) => [-(p.w || 90) / 2 - 4, -(p.h || 40) - 4, (p.w || 90) / 2 + 4, 4], draw(g, p, L, R) {
    const w = p.w || 90, h = p.h || 40; g.fillStyle = '#0a0a14'; rr(g, -w / 2, -h, w, h, 5); g.fill(); g.strokeStyle = '#2a2a3a'; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#1a1a26'; g.fillRect(-2, 0, 4, 4);
  }, live(ctx, p, t, L, R) {
    const w = p.w || 90, h = p.h || 40, col = p.c || L;
    const on = Math.sin(t * 23 + p.x) > -0.95 && !(Math.sin(t * 1.7 + p.x) > 0.985);
    if (!on) return;
    ctx.strokeStyle = col; ctx.lineWidth = 2.5; rr(ctx, -w / 2 + 4, -h + 4, w - 8, h - 8, 4); ctx.stroke();
    ctx.fillStyle = col; const bars = p.bars || 3; for (let i = 0; i < bars; i++) { const bw = (w - 26) / bars - 6; ctx.fillRect(-w / 2 + 13 + i * ((w - 26) / bars), -h / 2 - 4, bw * (0.6 + R() * 0.4), 8); }
    glow(ctx, 0, -h / 2, w * 0.7, col, 0.28);
  } };
  P.vent = { box: [-22, -26, 22, 1], draw(g) { g.fillStyle = '#20263a'; rr(g, -21, -25, 42, 25, 3); g.fill(); g.fillStyle = '#05070c'; for (let y = -21; y < -3; y += 5) g.fillRect(-17, y, 34, 2.5); g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(-21, -25, 42, 2); rivet(g, -18, -22, 1.2); rivet(g, 18, -22, 1.2); } };
  P.pipe = { box: (p) => [-13, -(p.len || 200), 13, 1], draw(g, p) {
    const l = p.len || 200, c = p.c || '#3a4668'; const gr = g.createLinearGradient(-10, 0, 10, 0); gr.addColorStop(0, shade(c, -0.5)); gr.addColorStop(0.4, shade(c, 0.25)); gr.addColorStop(1, shade(c, -0.6)); g.fillStyle = gr; g.fillRect(-9, -l, 18, l);
    for (let y = -l + 20; y < 0; y += 60) { g.fillStyle = shade(c, 0.1); g.fillRect(-12, y, 24, 7); g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(-12, y + 7, 24, 2); }
    if (p.valve) { g.strokeStyle = '#ff3b5c'; g.lineWidth = 3; g.beginPath(); g.arc(14, -l / 2, 9, 0, TAU); g.moveTo(5, -l / 2); g.lineTo(23, -l / 2); g.moveTo(14, -l / 2 - 9); g.lineTo(14, -l / 2 + 9); g.stroke(); }
  } };
  P.pipeH = { box: (p) => [0, -12, p.len || 200, 12], draw(g, p) {
    const l = p.len || 200, c = p.c || '#3a4668'; const gr = g.createLinearGradient(0, -9, 0, 9); gr.addColorStop(0, shade(c, 0.25)); gr.addColorStop(1, shade(c, -0.6)); g.fillStyle = gr; g.fillRect(0, -9, l, 18);
    for (let x = 20; x < l; x += 70) { g.fillStyle = shade(c, 0.1); g.fillRect(x, -12, 7, 24); }
  }, live(ctx, p, t) { if (p.drip && BR.Fx && Math.random() < 0.02) BR.Fx.emit('spark', p.x + (p.len || 200) * Math.random(), p.y + 10, { n: 1, color: p.drip, angle: Math.PI / 2, spread: 0.1, speed: 0.3 }); } };
  P.tank = { box: [-24, -76, 24, 1], draw(g, p) {
    const c = p.c || '#4a5a7a'; const gr = g.createLinearGradient(-22, 0, 22, 0); gr.addColorStop(0, shade(c, -0.5)); gr.addColorStop(0.35, shade(c, 0.3)); gr.addColorStop(1, shade(c, -0.6));
    g.fillStyle = gr; rr(g, -22, -72, 44, 70, 18); g.fill(); g.fillStyle = '#1a1e2a'; g.fillRect(-18, -6, 6, 6); g.fillRect(12, -6, 6, 6);
    g.fillStyle = '#0a0c12'; g.beginPath(); g.arc(0, -42, 9, 0, TAU); g.fill(); g.fillStyle = '#e8eef8'; g.beginPath(); g.arc(0, -42, 7, 0, TAU); g.fill();
    g.fillStyle = '#f5c542'; g.fillRect(-22, -62, 44, 4);
  }, live(ctx, p, t) { const a = -2.4 + Math.sin(t * 0.7 + p.x) * 0.3 + Math.sin(t * 7) * 0.03; ctx.strokeStyle = '#ff3b5c'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, -42); ctx.lineTo(Math.cos(a) * 6, -42 + Math.sin(a) * 6); ctx.stroke(); } };
  P.screen = { box: [-32, -50, 32, 1], draw(g) { g.fillStyle = '#1a1e2a'; g.fillRect(-4, -12, 8, 12); g.fillRect(-14, -3, 28, 3); g.fillStyle = '#0a0c14'; rr(g, -31, -48, 62, 38, 3); g.fill(); g.strokeStyle = '#2a3046'; g.lineWidth = 2; g.stroke(); } , live(ctx, p, t, L) {
    const col = p.c || L; ctx.fillStyle = alpha(col, 0.12); ctx.fillRect(-27, -44, 54, 30);
    ctx.fillStyle = alpha(col, 0.75); for (let i = 0; i < 5; i++) { const w = 10 + ((Math.sin(i * 7.3 + Math.floor(t * 4 + p.x)) + 1) * 18); ctx.fillRect(-24, -41 + i * 5.5, w, 2.5); }
    ctx.fillRect(14, -41 + ((t * 20) % 22), 8, 2); glow(ctx, 0, -29, 40, col, 0.18);
  } };
  P.plant = { box: [-22, -28, 22, 1], draw(g, p, L, R) { const c = p.c || '#3c7a24'; for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + (i - 4) * 0.28, l = 14 + R() * 12; g.fillStyle = i % 2 ? c : shade(c, 0.2); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(Math.cos(a) * l * 0.6 - 4, Math.sin(a) * l * 0.6, Math.cos(a) * l, Math.sin(a) * l); g.quadraticCurveTo(Math.cos(a) * l * 0.6 + 4, Math.sin(a) * l * 0.6, 0, 0); g.fill(); } } };
  P.grass = { box: (p) => [-(p.w || 80) / 2, -14, (p.w || 80) / 2, 1], draw(g, p, L, R) { const w = p.w || 80; for (let x = -w / 2; x < w / 2; x += 2.5) { const l = 4 + R() * 10; g.strokeStyle = R() < 0.5 ? '#4a8a2a' : '#2e6a1c'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, 0); g.quadraticCurveTo(x + 1, -l / 2, x + (R() - 0.5) * 6, -l); g.stroke(); } } };
  P.vine = { box: (p) => [-12, 0, 12, (p.len || 120) + 6], draw(g, p, L, R) { const l = p.len || 120; g.strokeStyle = '#2e5a1c'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, 0); for (let y = 0; y <= l; y += 10) g.lineTo(Math.sin(y * 0.08) * 4, y); g.stroke(); for (let y = 10; y < l; y += 12) { g.fillStyle = R() < 0.5 ? '#4a8a2a' : '#3a7a22'; g.beginPath(); g.ellipse(Math.sin(y * 0.08) * 4 + (y % 24 ? 5 : -5), y, 5, 2.5, y % 24 ? 0.5 : -0.5, 0, TAU); g.fill(); } } };
  P.rubble = { box: [-28, -18, 28, 1], draw(g, p, L, R) { for (let i = 0; i < 9; i++) { const x = (R() - 0.5) * 44, s = 4 + R() * 8, k = R(); g.fillStyle = 'rgb(' + Math.round(60 + k * 40) + ',' + Math.round(56 + k * 34) + ',' + Math.round(60 + k * 30) + ')'; g.beginPath(); g.moveTo(x - s, 0); g.lineTo(x - s * 0.6, -s * (0.8 + R() * 0.6)); g.lineTo(x + s * 0.5, -s); g.lineTo(x + s, 0); g.fill(); } } };
  P.ac = { box: [-30, -40, 30, 1], draw(g) { g.fillStyle = '#5a6070'; rr(g, -29, -38, 58, 38, 3); g.fill(); g.fillStyle = 'rgba(255,255,255,0.15)'; g.fillRect(-29, -38, 58, 3); g.fillStyle = '#1a1e26'; g.beginPath(); g.arc(-8, -19, 14, 0, TAU); g.fill(); g.fillStyle = '#3a404c'; for (let y = -32; y < -6; y += 4) g.fillRect(12, y, 13, 2); g.fillStyle = '#2a2e38'; g.fillRect(-26, -2, 8, 2); g.fillRect(18, -2, 8, 2); },
    live(ctx, p, t) { ctx.save(); ctx.translate(-8, -19); ctx.rotate(t * 9 + p.x); ctx.fillStyle = '#6a7080'; for (let i = 0; i < 3; i++) { ctx.rotate(TAU / 3); ctx.beginPath(); ctx.ellipse(6, 0, 7, 2.6, 0.3, 0, TAU); ctx.fill(); } ctx.restore(); ctx.strokeStyle = '#2a2e38'; ctx.lineWidth = 1; for (let k = -10; k <= 10; k += 5) { ctx.beginPath(); ctx.moveTo(-8 + k, -32); ctx.lineTo(-8 + k, -6); ctx.stroke(); } } };
  P.antenna = { box: [-18, -168, 18, 1], draw(g) { g.strokeStyle = '#2a3046'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(-12, 0); g.lineTo(0, -160); g.lineTo(12, 0); for (let y = -20; y > -150; y -= 20) { const k = (-y) / 160; g.moveTo(-12 * (1 - k), y); g.lineTo(12 * (1 - k + 0.12), y - 20); } g.stroke(); g.fillStyle = '#2a3046'; g.fillRect(-14, -110, 28, 3); g.fillRect(-10, -138, 20, 3); },
    live(ctx, p, t) { const on = (t + p.x * 0.01) % 1.4 < 0.5; ctx.fillStyle = on ? '#ff3b5c' : '#5a1020'; ctx.beginPath(); ctx.arc(0, -162, 3.5, 0, TAU); ctx.fill(); if (on) glow(ctx, 0, -162, 22, '#ff3b5c', 0.55); } };
  P.watertower = { box: [-54, -176, 54, 1], draw(g) { g.strokeStyle = '#2a2420'; g.lineWidth = 4; g.beginPath(); for (const x of [-36, -12, 12, 36]) { g.moveTo(x, 0); g.lineTo(x * 0.8, -90); } g.moveTo(-34, -30); g.lineTo(34, -60); g.moveTo(34, -30); g.lineTo(-34, -60); g.stroke();
    const gr = g.createLinearGradient(-48, 0, 48, 0); gr.addColorStop(0, '#2a1e18'); gr.addColorStop(0.4, '#6a4a34'); gr.addColorStop(1, '#1e1410'); g.fillStyle = gr; g.fillRect(-46, -150, 92, 62); g.fillStyle = '#3a2a20'; g.beginPath(); g.moveTo(-50, -150); g.lineTo(0, -176); g.lineTo(50, -150); g.fill();
    g.fillStyle = 'rgba(0,0,0,0.35)'; for (let x = -40; x < 46; x += 12) g.fillRect(x, -150, 2, 62); g.fillStyle = '#1a1410'; g.fillRect(-48, -100, 96, 4); g.fillRect(-48, -140, 96, 4); } };
  P.rack = { box: [-22, -114, 22, 1], draw(g) { g.fillStyle = '#0c1018'; g.fillRect(-21, -112, 42, 112); g.strokeStyle = '#2a3242'; g.lineWidth = 2; g.strokeRect(-20, -111, 40, 110); for (let y = -106; y < -6; y += 10) { g.fillStyle = '#18202c'; g.fillRect(-17, y, 34, 8); g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(-5, y + 3, 18, 1); } },
    live(ctx, p, t, L) { for (let i = 0, y = -103; y < -6; y += 10, i++) for (let k = 0; k < 2; k++) { const on = Math.sin(t * (3 + i * 0.7 + k) + i * 2 + p.x) > 0.2; ctx.fillStyle = on ? (k ? '#7dff5a' : (p.c || L)) : '#14202a'; ctx.fillRect(-15 + k * 5, y, 2.5, 2.5); } } };
  P.cable = { live(ctx, p) { const x2 = p.x2 - p.x, y2 = p.y2 - p.y; ctx.strokeStyle = p.c || '#14161e'; ctx.lineWidth = p.w || 2.5; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(x2 / 2, Math.max(0, y2) / 2 + (p.sag || 40), x2, y2); ctx.stroke(); } };
  P.chain = { live(ctx, p, t) { const l = p.len || 120, sw = Math.sin(t * 1.3 + p.x) * 0.05; ctx.save(); ctx.rotate(sw); ctx.strokeStyle = '#3a4258'; ctx.lineWidth = 2; for (let y = 0; y < l; y += 8) { ctx.beginPath(); ctx.ellipse(0, y + 4, y % 16 ? 1.5 : 3, 4, 0, 0, TAU); ctx.stroke(); } ctx.strokeStyle = '#5a6480'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(-4, l + 8, 7, -0.5, Math.PI + 0.8); ctx.stroke(); ctx.restore(); } };
  P.crystal = { box: [-24, -44, 24, 1], draw(g, p, L, R) { const c = p.c || L; for (let i = 0; i < 5; i++) { const x = (i - 2) * 8, h = 18 + R() * 24, a = (i - 2) * 0.18; g.save(); g.translate(x, 0); g.rotate(a); const gr = g.createLinearGradient(-5, 0, 5, 0); gr.addColorStop(0, shade(c, -0.4)); gr.addColorStop(0.5, shade(c, 0.4)); gr.addColorStop(1, shade(c, -0.3)); g.fillStyle = gr; g.beginPath(); g.moveTo(-5, 0); g.lineTo(-5, -h + 6); g.lineTo(0, -h); g.lineTo(5, -h + 6); g.lineTo(5, 0); g.fill(); g.restore(); } },
    live(ctx, p, t, L) { glow(ctx, 0, -20, 40, p.c || L, 0.3 + Math.sin(t * 2 + p.x) * 0.1); } };
  P.tree = { box: [-34, -118, 34, 1], draw(g, p) { g.fillStyle = '#2a1a10'; g.fillRect(-4, -20, 8, 20); for (let i = 0; i < 4; i++) { const y = -20 - i * 24, w = 32 - i * 6; g.fillStyle = i % 2 ? '#1a3a2a' : '#224a34'; g.beginPath(); g.moveTo(-w, y); g.lineTo(0, y - 36); g.lineTo(w, y); g.fill(); if (p.snow) { g.fillStyle = '#eef6ff'; g.beginPath(); g.moveTo(-w * 0.55, y - 14); g.lineTo(0, y - 36); g.lineTo(w * 0.55, y - 14); g.quadraticCurveTo(0, y - 20, -w * 0.55, y - 14); g.fill(); } } } };
  P.fern = { box: [-40, -50, 40, 1], draw(g, p, L, R) { for (let i = 0; i < 7; i++) { const a = -Math.PI / 2 + (i - 3) * 0.38, l = 34 + R() * 12; g.strokeStyle = '#2e6a1c'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 0); const ex = Math.cos(a) * l, ey = Math.sin(a) * l * 0.9; g.quadraticCurveTo(ex * 0.5, ey * 0.9 - 6, ex, ey); g.stroke(); for (let k = 0.2; k < 1; k += 0.12) { const x = ex * k, y = ey * k - Math.sin(k * Math.PI) * 4; g.fillStyle = k * 10 % 2 < 1 ? '#3c8a26' : '#2e7a1e'; g.beginPath(); g.ellipse(x, y, 6 * (1 - k * 0.5), 2, a + 1.2, 0, TAU); g.fill(); } } } };
  P.column = { box: (p) => [-24, -(p.h || 140) - 12, 24, 1], draw(g, p) { const h = p.h || 140; const gr = g.createLinearGradient(-18, 0, 18, 0); gr.addColorStop(0, '#4a3a30'); gr.addColorStop(0.4, '#8a7060'); gr.addColorStop(1, '#3a2c24'); g.fillStyle = gr; g.fillRect(-17, -h, 34, h); g.fillStyle = 'rgba(0,0,0,0.25)'; for (let x = -13; x < 16; x += 7) g.fillRect(x, -h, 2, h); g.fillStyle = '#6a5446'; g.fillRect(-22, -10, 44, 10);
    if (p.broken) { g.fillStyle = '#6a5446'; g.beginPath(); g.moveTo(-17, -h); g.lineTo(-6, -h - 12); g.lineTo(4, -h - 4); g.lineTo(17, -h - 10); g.lineTo(17, -h); g.fill(); } else { g.fillRect(-22, -h - 12, 44, 12); } } };
  P.cone = { box: [-10, -24, 10, 1], draw(g) { g.fillStyle = '#ff6a1f'; g.beginPath(); g.moveTo(-8, -2); g.lineTo(-2, -22); g.lineTo(2, -22); g.lineTo(8, -2); g.fill(); g.fillStyle = '#fff'; g.fillRect(-5, -13, 10, 3); g.fillStyle = '#2a2a2a'; g.fillRect(-10, -3, 20, 3); } };
  P.banner = { live(ctx, p, t, L) { const w = p.w || 40, h = p.h || 100, c = p.c || L, sw = Math.sin(t * 1.5 + p.x) * 3; ctx.fillStyle = '#1a1e2a'; ctx.fillRect(-w / 2 - 4, -2, w + 8, 4); ctx.fillStyle = alpha(c, 0.85); ctx.beginPath(); ctx.moveTo(-w / 2, 0); ctx.lineTo(w / 2, 0); ctx.lineTo(w / 2 + sw, h); ctx.lineTo(sw, h - 14); ctx.lineTo(-w / 2 + sw, h); ctx.fill(); ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(-w / 2 + 4, 14, w - 8, 3); ctx.fillRect(-w / 2 + 4, 22, w - 8, 3); ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.beginPath(); ctx.moveTo(-4 + sw * 0.4, 36); ctx.lineTo(6 + sw * 0.4, 36); ctx.lineTo(0 + sw * 0.5, 50); ctx.lineTo(8 + sw * 0.5, 50); ctx.lineTo(-6 + sw * 0.6, 70); ctx.lineTo(-1 + sw * 0.5, 54); ctx.lineTo(-8 + sw * 0.5, 54); ctx.fill(); } };
  P.gear = { live(ctx, p, t) { const r = p.r || 40, n = Math.max(8, Math.round(r / 5)); ctx.save(); ctx.rotate(t * (p.spin || 0.6) + p.x); ctx.fillStyle = p.c || '#2a3046'; ctx.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i / (n * 2) * TAU, rr2 = i % 2 ? r : r + 7; ctx.lineTo(Math.cos(a - 0.08) * rr2, Math.sin(a - 0.08) * rr2); ctx.lineTo(Math.cos(a + 0.08) * rr2, Math.sin(a + 0.08) * rr2); } ctx.fill(); ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.arc(0, 0, r * 0.62, 0, TAU); ctx.fill(); ctx.fillStyle = p.c || '#2a3046'; for (let i = 0; i < 4; i++) { ctx.rotate(TAU / 4); ctx.fillRect(-3, 0, 6, r * 0.62); } ctx.beginPath(); ctx.arc(0, 0, r * 0.2, 0, TAU); ctx.fill(); ctx.restore(); } };
  P.container = { box: [-82, -84, 82, 1], draw(g, p) { const r = { w: 164, h: 84 }; g.save(); g.translate(-82, -84); const c = p.c || '#7a2a22'; const gr = g.createLinearGradient(0, 0, 0, 84); gr.addColorStop(0, shade(c, 0.15)); gr.addColorStop(1, shade(c, -0.4)); g.fillStyle = gr; g.fillRect(0, 0, r.w, r.h); MAT.container.paint(g, r.w, r.h, rng(p.x), '#fff'); g.restore(); } };
  P.window = { box: [-34, -56, 34, 1], draw(g, p, L) { g.fillStyle = '#05070c'; g.fillRect(-33, -55, 66, 55); const gr = g.createLinearGradient(0, -52, 0, -4); gr.addColorStop(0, alpha(p.c || L, 0.5)); gr.addColorStop(1, alpha(p.c || L, 0.1)); g.fillStyle = gr; g.fillRect(-29, -51, 58, 47); g.fillStyle = '#1a1e2a'; g.fillRect(-2, -51, 4, 47); g.fillRect(-29, -29, 58, 4); g.fillStyle = 'rgba(255,255,255,0.2)'; g.beginPath(); g.moveTo(-26, -48); g.lineTo(-14, -48); g.lineTo(-26, -34); g.fill(); g.fillStyle = '#3a4258'; g.fillRect(-36, -2, 72, 4); } };
  P.porthole = { box: [-26, -52, 26, 1], draw(g, p) { g.fillStyle = '#2a3046'; g.beginPath(); g.arc(0, -26, 25, 0, TAU); g.fill(); g.fillStyle = '#02030a'; g.beginPath(); g.arc(0, -26, 18, 0, TAU); g.fill(); const R = rng(p.x); g.fillStyle = '#cfe0ff'; for (let i = 0; i < 14; i++) { const a = R() * TAU, d = R() * 16; g.fillRect(Math.cos(a) * d, -26 + Math.sin(a) * d, 1.2, 1.2); } for (let a = 0; a < TAU; a += TAU / 8) rivet(g, Math.cos(a) * 22, -26 + Math.sin(a) * 22, 1.4); g.fillStyle = 'rgba(255,255,255,0.15)'; g.beginPath(); g.arc(-6, -32, 6, 0, TAU); g.fill(); } };
  P.fence = { box: (p) => [-(p.w || 120) / 2, -62, (p.w || 120) / 2, 1], draw(g, p) { const w = p.w || 120; g.strokeStyle = 'rgba(120,130,150,0.55)'; g.lineWidth = 1; for (let x = -w / 2; x < w / 2; x += 8) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 30, -56); g.moveTo(x + 30, 0); g.lineTo(x, -56); g.stroke(); } g.fillStyle = '#3a4050'; g.fillRect(-w / 2, -60, w, 4); for (let x = -w / 2; x <= w / 2; x += 60) g.fillRect(x - 2, -62, 4, 62); } };
  P.tires = { box: [-22, -40, 22, 1], draw(g) { for (let i = 0; i < 3; i++) { const y = -6 - i * 12; g.fillStyle = '#121216'; g.beginPath(); g.ellipse(0, y, 20, 7, 0, 0, TAU); g.fill(); g.fillStyle = '#2a2a30'; g.beginPath(); g.ellipse(0, y - 2, 20, 6, 0, 0, TAU); g.fill(); g.fillStyle = '#0a0a0c'; g.beginPath(); g.ellipse(0, y - 3, 9, 3, 0, 0, TAU); g.fill(); } } };
  P.torch = { box: [-8, -56, 8, 1], draw(g) { g.fillStyle = '#3a2a1c'; g.fillRect(-3, -44, 6, 44); g.fillStyle = '#5a4030'; g.fillRect(-7, -50, 14, 8); },
    live(ctx, p, t) { const f = 1 + Math.sin(t * 17 + p.x) * 0.12 + Math.sin(t * 7.3 + p.x) * 0.1; ctx.fillStyle = '#ff8a1f'; ctx.beginPath(); ctx.moveTo(-6, -50); ctx.quadraticCurveTo(-2, -64 * f, 0, -72 * f); ctx.quadraticCurveTo(3, -62 * f, 6, -50); ctx.fill(); ctx.fillStyle = '#ffe07a'; ctx.beginPath(); ctx.moveTo(-3, -50); ctx.quadraticCurveTo(0, -60 * f, 1, -64 * f); ctx.quadraticCurveTo(2, -58, 3, -50); ctx.fill(); glow(ctx, 0, -60, 46, '#ff8a1f', 0.4 * f); if (BR.Fx && Math.random() < 0.03) BR.Fx.emit('fire', p.x, p.y - 66, { n: 1, scale: 0.25, speed: 0.15 }); } };
  P.billboard = { box: [-96, -162, 96, 1], draw(g) { g.fillStyle = '#1a1e2a'; g.fillRect(-60, -60, 8, 60); g.fillRect(52, -60, 8, 60); g.strokeStyle = '#1a1e2a'; g.lineWidth = 3; g.beginPath(); g.moveTo(-56, -10); g.lineTo(56, -56); g.moveTo(56, -10); g.lineTo(-56, -56); g.stroke(); g.fillStyle = '#0a0c14'; g.fillRect(-94, -160, 188, 100); g.strokeStyle = '#2a3046'; g.lineWidth = 3; g.strokeRect(-92, -158, 184, 96); g.fillStyle = '#2a3046'; g.fillRect(-90, -58, 180, 4); },
    live(ctx, p, t, L) { const c = p.c || L, on = !(Math.sin(t * 1.3 + p.x) > 0.98); if (!on) return; ctx.fillStyle = alpha(c, 0.16); ctx.fillRect(-88, -154, 176, 88); ctx.strokeStyle = c; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-60, -80); ctx.lineTo(-40, -140); ctx.lineTo(-20, -96); ctx.lineTo(0, -140); ctx.lineTo(20, -80); ctx.stroke(); ctx.fillStyle = c; ctx.fillRect(34, -136, 40, 8); ctx.fillRect(34, -118, 30, 8); ctx.fillRect(34, -100, 44, 8); glow(ctx, 0, -110, 120, c, 0.22); } };
  P.console = { box: [-32, -38, 32, 1], draw(g) { g.fillStyle = '#20263a'; g.beginPath(); g.moveTo(-30, 0); g.lineTo(-30, -22); g.lineTo(-20, -36); g.lineTo(30, -36); g.lineTo(30, 0); g.fill(); g.fillStyle = '#0a0c14'; g.fillRect(-16, -33, 42, 9); g.fillStyle = 'rgba(255,255,255,0.1)'; g.fillRect(-30, -22, 60, 2); },
    live(ctx, p, t, L) { for (let i = 0; i < 6; i++) { ctx.fillStyle = Math.sin(t * (2 + i) + i + p.x) > 0 ? ['#ff3b5c', '#7dff5a', '#f5c542', L][i % 4] : '#1a2030'; ctx.fillRect(-24 + i * 8, -16, 5, 4); } ctx.fillStyle = alpha(L, 0.7); ctx.fillRect(-14, -31, 10 + (t * 30 % 26), 2); } };
  P.stalactite = { box: (p) => [-16, 0, 16, (p.len || 60)], draw(g, p, L, R) { const l = p.len || 60, c = p.ice ? '#bfe6ff' : '#3a1e16'; g.fillStyle = c; g.beginPath(); g.moveTo(-14, 0); g.lineTo(-4, l * 0.6); g.lineTo(0, l); g.lineTo(5, l * 0.5); g.lineTo(9, l * 0.7); g.lineTo(14, 0); g.fill(); g.fillStyle = p.ice ? 'rgba(255,255,255,0.6)' : 'rgba(255,120,60,0.15)'; g.fillRect(-6, 0, 3, l * 0.5); } };
  P.snowman = { box: [-20, -62, 20, 1], draw(g) { for (const [y, r] of [[-14, 15], [-38, 11], [-54, 8]]) { g.fillStyle = '#eef6ff'; g.beginPath(); g.arc(0, y, r, 0, TAU); g.fill(); g.fillStyle = 'rgba(120,170,220,0.4)'; g.beginPath(); g.arc(3, y + 3, r * 0.8, 0, TAU); g.fill(); } g.fillStyle = '#111'; g.fillRect(-3, -57, 2, 2); g.fillRect(2, -57, 2, 2); g.fillStyle = '#ff8a1f'; g.beginPath(); g.moveTo(0, -54); g.lineTo(10, -52); g.lineTo(0, -51); g.fill(); g.fillStyle = '#c03030'; g.fillRect(-9, -47, 18, 4); } };
  P.pallet = { box: [-26, -10, 26, 1], draw(g) { g.fillStyle = '#7a5434'; g.fillRect(-25, -9, 50, 3); g.fillRect(-25, -3, 50, 3); g.fillStyle = '#5a3a20'; for (const x of [-25, -3, 19]) g.fillRect(x, -6, 6, 3); } };
  P.sandbags = { box: [-32, -22, 32, 1], draw(g) { for (const [x, y] of [[-20, -6], [0, -6], [20, -6], [-10, -16], [10, -16]]) { g.fillStyle = '#8a7a52'; g.beginPath(); g.ellipse(x, y, 11, 6, 0, 0, TAU); g.fill(); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x - 1, y - 5, 2, 10); } } };
  P.skeleton = { box: [-22, -12, 22, 1], draw(g) { g.fillStyle = '#5a6070'; g.fillRect(-18, -5, 30, 5); g.beginPath(); g.arc(16, -6, 6, 0, TAU); g.fill(); g.fillStyle = '#0a0c12'; g.fillRect(15, -8, 3, 3); g.fillStyle = '#4a5060'; for (let x = -16; x < 10; x += 5) g.fillRect(x, -9, 2, 9); } };
})(globalThis.BR = globalThis.BR || {});


