// ---------- cardart.js ----------
// ===== card art: a hand-inked comic illustration for every Arsenal card =====
// Everything is drawn once per card into a cached canvas: wobbly ink outlines, cel shading,
// halftone, neon backdrops and comic sound effects, so each card reads like a little painting.
(function (BR) {
  const W = 300, H = 190, S = 2, INK = '#0c0e1a';
  let seed = 1;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const jit = (a) => (rnd() - 0.5) * 2 * a;
  const PAL = {
    weapon: { sky: ['#140726', '#5a1660', '#ff6a5a'], sun: '#ffd23f', sun2: '#ff4fd8', glow: '#22e5ff', grid: '#ff4fd8', ray: 'rgba(255,79,216,0.16)' },
    body: { sky: ['#041a16', '#0d4d45', '#7dff9a'], sun: '#eaff7a', sun2: '#22e5ff', glow: '#7dff5a', grid: '#22e5ff', ray: 'rgba(125,255,90,0.15)' },
    guard: { sky: ['#1e0c03', '#7a2e0a', '#ffb347'], sun: '#fff1a8', sun2: '#ff8a1f', glow: '#f5c542', grid: '#ff8a1f', ray: 'rgba(245,197,66,0.17)' },
  };

  // ---------- point lists ----------
  const circ = (cx, cy, rx, ry, n) => { const p = []; n = n || 22; ry = ry || rx; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; p.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]); } return p; };
  const box = (x, y, w, h, r) => {
    r = Math.min(r || 0, w / 2, h / 2); const p = [];
    const corner = (cx, cy, a0) => { if (!r) { p.push([cx + Math.cos(a0 + Math.PI / 4) * 0, cy]); return; } for (let k = 0; k <= 3; k++) { const a = a0 + (k / 3) * Math.PI / 2; p.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } };
    if (!r) return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
    corner(x + w - r, y + r, -Math.PI / 2); corner(x + w - r, y + h - r, 0); corner(x + r, y + h - r, Math.PI / 2); corner(x + r, y + r, Math.PI);
    return p;
  };
  const star = (cx, cy, r1, r2, n, rot) => { const p = []; for (let i = 0; i < n * 2; i++) { const a = (rot || 0) + (i / (n * 2)) * Math.PI * 2, r = i % 2 ? r2 : r1; p.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } return p; };
  const xf = (pts, x, y, a, s) => { const c = Math.cos(a || 0), si = Math.sin(a || 0); s = s || 1; return pts.map(([px, py]) => [x + (px * c - py * si) * s, y + (px * si + py * c) * s]); };

  // a slightly shaky, smoothed path through the points — the "hand" in hand-drawn (jittered once per shape)
  function mkPath(pts, closed, wob, isSharp) {
    wob = wob === undefined ? 0.7 : wob;
    const q = pts.map(([x, y]) => [x + jit(wob), y + jit(wob)]);
    const p = new Path2D();
    if (isSharp) { q.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); if (closed) p.closePath(); return p; }
    if (!closed) { p.moveTo(q[0][0], q[0][1]); for (let i = 1; i < q.length - 1; i++) p.quadraticCurveTo(q[i][0], q[i][1], (q[i][0] + q[i + 1][0]) / 2, (q[i][1] + q[i + 1][1]) / 2); p.lineTo(q[q.length - 1][0], q[q.length - 1][1]); return p; }
    const m = (i) => { const a = q[i % q.length], b = q[(i + 1) % q.length]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
    const st = m(q.length - 1); p.moveTo(st[0], st[1]);
    for (let i = 0; i < q.length; i++) { const e = m(i); p.quadraticCurveTo(q[i][0], q[i][1], e[0], e[1]); }
    p.closePath(); return p;
  }
  const moved = (path, dx, dy) => { const p = new Path2D(); p.addPath(path, new DOMMatrix([1, 0, 0, 1, dx, dy])); return p; };

  // ink a shape: base fill, cel shadow on the lower right, rim light on the upper left, thick outline + sketch pass
  function ink(g, pts, fill, o) {
    o = o || {};
    const path = mkPath(pts, true, o.wob, o.sharp);
    g.save();
    g.fillStyle = fill; g.fill(path);
    if (o.shade !== false) {
      g.clip(path);
      const d = o.sd || 6, sh = new Path2D();
      sh.rect(-50, -50, W + 100, H + 100); sh.addPath(path, new DOMMatrix([1, 0, 0, 1, -d, -d]));
      g.fillStyle = o.shade || 'rgba(8,10,30,0.38)'; g.fill(sh, 'evenodd');
      if (o.hi !== false) { g.strokeStyle = o.hiCol || 'rgba(255,255,255,0.55)'; g.lineWidth = 2.4; g.stroke(moved(path, 3, 3)); }
    }
    g.restore();
    if (o.line !== false) {
      g.lineJoin = 'round'; g.lineCap = 'round';
      g.strokeStyle = INK; g.lineWidth = o.lw || 3.6; g.stroke(path);
      g.globalAlpha = 0.3; g.lineWidth = 1.2; g.stroke(moved(path, 0.9, -0.7)); g.globalAlpha = 1;
    }
    return path;
  }
  const line = (g, pts, col, lw, wob) => { g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = col; g.lineWidth = lw; g.stroke(mkPath(pts, false, wob)); };
  const inkLine = (g, pts, col, lw) => { const p = mkPath(pts, false, 0.4); g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = INK; g.lineWidth = lw + 3.4; g.stroke(p); g.strokeStyle = col; g.lineWidth = lw; g.stroke(p); };
  function glow(g, x, y, r, col, a) { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = a === undefined ? 0.8 : a; g.globalCompositeOperation = 'lighter'; g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; }
  function speed(g, x, y, ang, n, len, spread, col) {
    g.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const o = (i - (n - 1) / 2) * spread, L = len * (0.55 + rnd() * 0.45), dx = Math.cos(ang), dy = Math.sin(ang), nx = -dy, ny = dx;
      const sx = x + nx * o + dx * rnd() * 14, sy = y + ny * o + dy * rnd() * 14;
      g.strokeStyle = col || 'rgba(255,255,255,0.75)'; g.lineWidth = 1.5 + rnd() * 1.8;
      g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx - dx * L, sy - dy * L); g.stroke();
    }
  }
  const spark = (g, x, y, r, col) => { ink(g, star(x, y, r, r * 0.28, 4, rnd() * 0.4), col || '#fff8c0', { lw: 2.2, shade: false, wob: 0.2 }); };
  function dots(g, x, y, r, col, step) {
    g.fillStyle = col; step = step || 7;
    for (let yy = y - r; yy < y + r; yy += step) for (let xx = x - r; xx < x + r; xx += step) {
      const d = Math.hypot(xx - x, yy - y) / r; if (d > 1) continue;
      g.beginPath(); g.arc(xx + ((yy / step) % 2 ? step / 2 : 0), yy, (1 - d) * step * 0.42, 0, 6.283); g.fill();
    }
  }
  // comic sound effect: jagged burst + thick-outlined lettering
  function pow(g, x, y, text, col, rot, size, burst) {
    size = size || 26;
    g.save(); g.translate(x, y); g.rotate(rot || 0);
    if (burst !== false) ink(g, star(0, 0, size * 1.55 + text.length * 3, size * 0.95 + text.length * 2, 11, 0.2), burst || '#fff36b', { lw: 3, sd: 4, sharp: true });
    g.font = '900 ' + size + 'px "Russo One", Impact, "Arial Black", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineJoin = 'round'; g.strokeStyle = INK; g.lineWidth = 7; g.strokeText(text, 0, 2);
    g.fillStyle = col || '#ff3b5c'; g.fillText(text, 0, 1);
    g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillText(text, -1, -1); g.fillStyle = col || '#ff3b5c'; g.fillText(text, 0, 0.5);
    g.restore();
  }
  function label(g, x, y, text, col, size, rot) {
    g.save(); g.translate(x, y); g.rotate(rot || 0);
    g.font = '900 ' + (size || 20) + 'px "Russo One", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineJoin = 'round'; g.strokeStyle = INK; g.lineWidth = 6; g.strokeText(text, 0, 0); g.fillStyle = col; g.fillText(text, 0, 0); g.restore();
  }

  // ---------- backdrops ----------
  function sky(g, P) { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, P.sky[0]); gr.addColorStop(0.62, P.sky[1]); gr.addColorStop(1, P.sky[2]); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
  function bgSunset(g, P, sx, sy) {
    sky(g, P);
    for (let i = 0; i < 26; i++) { g.fillStyle = 'rgba(255,255,255,' + (0.3 + rnd() * 0.5) + ')'; g.fillRect(rnd() * W, rnd() * H * 0.45, 1.4, 1.4); }
    sx = sx || W * 0.5; sy = sy || 118;
    glow(g, sx, sy, 110, P.sun2, 0.45);
    g.save(); g.beginPath(); g.arc(sx, sy, 52, 0, 6.283); g.clip();
    const sg = g.createLinearGradient(0, sy - 52, 0, sy + 52); sg.addColorStop(0, P.sun); sg.addColorStop(1, P.sun2); g.fillStyle = sg; g.fillRect(sx - 52, sy - 52, 104, 104);
    g.fillStyle = P.sky[1]; for (let k = 0; k < 6; k++) g.fillRect(sx - 60, sy + 4 + k * 8 + k * k * 0.6, 120, 2 + k * 0.9);
    g.restore();
    // perspective grid floor
    const hz = 132; g.fillStyle = 'rgba(6,4,18,0.86)'; g.fillRect(0, hz, W, H - hz);
    g.strokeStyle = P.grid; g.globalAlpha = 0.7; g.lineWidth = 1.3;
    for (let k = -10; k <= 10; k++) { g.beginPath(); g.moveTo(W / 2 + k * 14, hz); g.lineTo(W / 2 + k * 60, H); g.stroke(); }
    for (let k = 0; k < 7; k++) { const y = hz + Math.pow(k / 6, 1.8) * (H - hz); g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    g.globalAlpha = 1; g.fillStyle = P.grid; g.fillRect(0, hz - 1, W, 2);
  }
  function bgBurst(g, P, cx, cy) {
    sky(g, P); cx = cx === undefined ? W / 2 : cx; cy = cy === undefined ? H / 2 : cy;
    g.fillStyle = P.ray;
    for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * 400, cy + Math.sin(a) * 400); g.lineTo(cx + Math.cos(a + 0.17) * 400, cy + Math.sin(a + 0.17) * 400); g.fill(); }
    glow(g, cx, cy, 120, P.glow, 0.35);
    dots(g, W - 30, 30, 60, 'rgba(255,255,255,0.12)', 8); dots(g, 26, H - 24, 50, 'rgba(0,0,0,0.25)', 8);
  }
  function bgLab(g, P) {
    sky(g, P);
    g.strokeStyle = 'rgba(255,255,255,0.07)'; g.lineWidth = 1;
    for (let x = 0; x < W; x += 20) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
    for (let y = 0; y < H; y += 20) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    glow(g, W / 2, H / 2, 130, P.glow, 0.3);
    dots(g, W - 40, 34, 70, 'rgba(255,255,255,0.1)', 7);
  }
  function floor(g, y, col) { ink(g, [[-10, y], [W + 10, y], [W + 10, H + 10], [-10, H + 10]], col || '#2a2440', { lw: 3, sd: 5, hi: false }); }

  // ---------- recurring props ----------
  function bullet(g, x, y, ang, len, r, col, tip) {
    const p = [[-len / 2, -r], [len / 2 - r * 1.6, -r], [len / 2, 0], [len / 2 - r * 1.6, r], [-len / 2, r]];
    ink(g, xf(p, x, y, ang), col || '#f0b23c', { lw: 3, sd: 3 });
    if (tip) ink(g, xf([[len / 2 - r * 1.6, -r], [len / 2, 0], [len / 2 - r * 1.6, r]], x, y, ang), tip, { lw: 2.6, sd: 2, hi: false });
    const b = xf([[-len / 2 + 7, -r + 2], [-len / 2 + 7, r - 2]], x, y, ang); g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.moveTo(b[0][0], b[0][1]); g.lineTo(b[1][0], b[1][1]); g.stroke();
  }
  function blaster(g, x, y, s, col, acc) {
    g.save(); g.translate(x, y); g.scale(s, s);
    ink(g, box(-10, 8, 18, 34, 4).map(([a, b]) => [a - b * 0.25, b]), '#3a3f55', { lw: 3.4 }); // grip
    ink(g, box(-34, -14, 82, 26, 6), col || '#5a6280', { lw: 3.6 });                          // body
    ink(g, box(44, -9, 34, 15, 3), '#2c3046', { lw: 3.2 });                                    // barrel
    ink(g, box(-20, -22, 40, 9, 3), acc || '#22e5ff', { lw: 2.8, sd: 3 });                     // top rail
    g.fillStyle = acc || '#22e5ff'; for (let k = 0; k < 3; k++) g.fillRect(-24 + k * 12, -2, 7, 4);
    g.restore();
  }
  function robotHead(g, x, y, s, col, eye, ang) {
    g.save(); g.translate(x, y); g.rotate(ang || 0); g.scale(s, s);
    line(g, [[0, -30], [2, -44]], INK, 3.4); ink(g, circ(2, -46, 5, 5, 10), eye || '#22e5ff', { lw: 2.4, shade: false });
    ink(g, box(-26, -30, 52, 46, 10), col || '#aab3c8', { lw: 3.6 });
    ink(g, box(-19, -18, 38, 14, 6), INK, { shade: false, lw: 2 });
    g.fillStyle = eye || '#22e5ff'; g.fillRect(-14, -14, 28, 5); glow(g, 0, -11, 24, eye || '#22e5ff', 0.6);
    for (let k = -1; k <= 1; k++) { g.fillStyle = INK; g.fillRect(-8 + k * 8 + 6, 4, 4, 6); }
    g.restore();
  }
  function robotBody(g, x, y, s, col, pose) {
    // a chunky little robot: legs, torso, arms; pose = 'jump' | 'fly' | 'stand' | 'rise'
    g.save(); g.translate(x, y); g.scale(s, s);
    const c = col || '#aab3c8', d = '#6c7590';
    const legs = pose === 'jump' ? [[[-8, 18], [-16, 30], [-10, 40]], [[8, 18], [18, 26], [24, 34]]] : pose === 'fly' ? [[[-8, 18], [-26, 22], [-38, 18]], [[8, 18], [-6, 32], [-18, 36]]] : [[[-8, 18], [-10, 30], [-12, 42]], [[8, 18], [10, 30], [12, 42]]];
    for (const L of legs) inkLine(g, L, d, 6);
    const arms = pose === 'jump' ? [[[-18, -6], [-30, -20], [-34, -32]], [[18, -6], [30, -20], [34, -32]]] : pose === 'fly' ? [[[-18, -6], [-36, -2], [-50, -8]], [[18, -6], [6, 8], [-8, 14]]] : pose === 'rise' ? [[[-18, -6], [-32, -24], [-30, -40]], [[18, -6], [32, -24], [30, -40]]] : [[[-18, -6], [-26, 8], [-26, 20]], [[18, -6], [26, 8], [26, 20]]];
    for (const A of arms) inkLine(g, A, d, 6);
    ink(g, box(-20, -14, 40, 34, 8), c, { lw: 3.4 });
    ink(g, box(-10, -6, 20, 10, 3), '#22e5ff', { lw: 2.2, shade: false });
    g.restore();
    robotHead(g, x, y - 34 * s, s * 0.62, c);
  }
  function flame(g, x, y, ang, len, wid) {
    const f = (L, w2, col) => ink(g, xf([[0, -w2], [L * 0.45, -w2 * 0.8], [L, 0], [L * 0.45, w2 * 0.8], [0, w2]], x, y, ang), col, { lw: 2.6, shade: false, wob: 1.4 });
    f(len, wid, '#ff3b2f'); f(len * 0.74, wid * 0.7, '#ff8a1f'); f(len * 0.45, wid * 0.42, '#ffe96b');
  }
  function puff(g, x, y, r, col) { for (let k = 0; k < 4; k++) ink(g, circ(x + jit(r * 0.6), y + jit(r * 0.4), r * (0.55 + rnd() * 0.3), 0, 12), col || '#dfe4f0', { lw: 2.4, sd: 3 }); }
  function heart(g, x, y, s, col) { const p = []; for (let i = 0; i < 28; i++) { const t = (i / 28) * Math.PI * 2; p.push([x + s * 16 * Math.pow(Math.sin(t), 3), y - s * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))]); } ink(g, p, col || '#ff3b5c', { lw: 3.4 }); }
  function bolt(g, x, y, s, ang, col) { ink(g, xf([[-6, -22], [8, -22], [2, -4], [12, -4], [-8, 24], [-2, 4], [-12, 4]], x, y, ang || 0, s), col || '#fff36b', { lw: 2.8, sd: 3, sharp: true }); }
  function snow(g, x, y, r) { g.strokeStyle = INK; g.lineWidth = 3.6; g.lineCap = 'round'; for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3; g.beginPath(); g.moveTo(x - Math.cos(a) * r, y - Math.sin(a) * r); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); g.stroke(); } g.strokeStyle = '#e8fbff'; g.lineWidth = 1.6; for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3; g.beginPath(); g.moveTo(x - Math.cos(a) * r, y - Math.sin(a) * r); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); g.stroke(); } }
  function boom(g, x, y, r) {
    ink(g, star(x, y, r * 1.25, r * 0.85, 9, rnd()), '#ff3b2f', { lw: 3.4, sd: 6, wob: 2 });
    ink(g, star(x, y, r * 0.95, r * 0.62, 8, rnd()), '#ff8a1f', { lw: 2.6, sd: 4, wob: 1.6, line: true });
    ink(g, circ(x, y, r * 0.5, r * 0.45, 12), '#fff06b', { lw: 2.4, shade: false, wob: 1.8 });
    glow(g, x, y, r * 2, '#ffb347', 0.5);
  }
  function crack(g, x, y, r) { g.strokeStyle = INK; g.lineWidth = 2.2; for (let k = 0; k < 6; k++) { let a = rnd() * 6.28, px = x, py = y; g.beginPath(); g.moveTo(px, py); for (let j = 0; j < 3; j++) { a += jit(0.5); px += Math.cos(a) * r / 3; py += Math.sin(a) * r / 3; g.lineTo(px, py); } g.stroke(); } }

  // ---------- the illustrations ----------
  const ART = {
    battlerifle(g, P) { bgBurst(g, P, 150, 100); blaster(g, 150, 100, 1.3, '#3d3a2a', '#f5c542'); for (let k = 0; k < 3; k++) inkLine(g, [[205 + k * 18, 92], [235 + k * 18, 92]], 'rgba(255,230,140,0.8)', 3); },
    boltaction(g, P) { bgBurst(g, P, 150, 100); blaster(g, 140, 100, 1.25, '#2c3a2c', '#ff3b5c'); inkLine(g, [[190, 96], [290, 96]], '#ff6a80', 3); for (const x of [215, 255]) ink(g, circ(x, 96, 10, 14, 12), 'rgba(255,255,255,0.25)', { lw: 2 }); },
    pump(g, P) { bgBurst(g, P, 150, 100); blaster(g, 130, 100, 1.25, '#4a3a3a', '#ff8a1f'); for (let k = -2; k <= 2; k++) inkLine(g, [[190, 100], [270, 100 + k * 22]], 'rgba(255,190,110,0.85)', 2.6); },
    chain(g, P) { bgBurst(g, P, 150, 100); bolt(g, 80, 70, 1.1, -0.4, '#bff8ff'); bolt(g, 150, 110, 1.2, 0.3, '#fff36b'); bolt(g, 225, 80, 1.0, -0.2, '#bff8ff'); for (const [x, y] of [[60, 140], [150, 160], [245, 140]]) { ink(g, circ(x, y, 16, 16, 14), '#2b3f63', { lw: 3 }); glow(g, x, y, 34, '#5ad2ff', 0.8); } },
    ghost(g, P) { bgBurst(g, P, 150, 100); ink(g, [[110, 40], [140, 40], [140, 180], [110, 180]], '#3a4357', { lw: 3 }); for (let k = 0; k < 3; k++) { ink(g, circ(70 + k * 70, 110, 12, 7, 14), 'rgba(220,226,255,0.75)', { lw: 2.4 }); glow(g, 70 + k * 70, 110, 26, '#d8dcff', 0.7); } },
    blink(g, P) { bgBurst(g, P, 150, 100); for (let k = 0; k < 4; k++) ink(g, circ(90 + k * 40, 110 - k * 12, 30 - k * 4, 30 - k * 4, 18), 'rgba(180,107,255,' + (0.25 + k * 0.2) + ')', { lw: 2.4 }); glow(g, 210, 75, 60, '#b46bff', 0.9); },
    split(g, P) { bgBurst(g, P, 150, 100); ink(g, [[40, 40], [60, 40], [60, 180], [40, 180]], '#3a4357', { lw: 3 }); inkLine(g, [[250, 110], [62, 110]], '#7afff0', 4); inkLine(g, [[62, 110], [230, 50]], '#7afff0', 4); inkLine(g, [[62, 110], [230, 170]], '#ff5ad8', 4); glow(g, 62, 110, 40, '#7afff0', 0.9); },
    vortex(g, P) { bgBurst(g, P, 150, 100); for (let k = 0; k < 5; k++) { g.strokeStyle = 'rgba(154,255,176,' + (0.9 - k * 0.15) + ')'; g.lineWidth = 4; g.beginPath(); g.arc(150, 105, 18 + k * 16, k, k + 4.2); g.stroke(); } glow(g, 150, 105, 50, '#7aff9a', 0.9); },
    execute(g, P) { bgBurst(g, P, 150, 100); ink(g, circ(150, 95, 42, 44, 22), '#f4efe8', { lw: 3.4 }); ink(g, circ(134, 90, 10, 12, 12), '#1a0206', { lw: 2 }); ink(g, circ(166, 90, 10, 12, 12), '#1a0206', { lw: 2 }); ink(g, box(132, 126, 36, 16, 3), '#f4efe8', { lw: 3 }); glow(g, 150, 95, 80, '#ff3b5c', 0.6); },
    recoil(g, P) { bgBurst(g, P, 150, 100); blaster(g, 150, 70, 1.1, '#5a6280', '#ff8a1f'); for (let k = 0; k < 3; k++) inkLine(g, [[140 + k * 10, 90], [130 + k * 14, 170]], 'rgba(255,200,112,0.7)', 3); boom(g, 150, 175, 22); },
    overclock(g, P) {
      bgBurst(g, P, 120, 96);
      for (let k = 0; k < 4; k++) line(g, [[150 + k * 14, 70], [146 + k * 14, 56], [154 + k * 14, 44], [150 + k * 14, 30]], 'rgba(255,190,120,0.55)', 2.2, 1);
      blaster(g, 108, 104, 1.15, '#5a6280', '#ff4fd8');
      const bg2 = g.createLinearGradient(160, 0, 200, 0); bg2.addColorStop(0, '#ff8a1f'); bg2.addColorStop(1, '#fff36b');
      ink(g, box(158, 93, 40, 18, 4), bg2, { lw: 3.2 }); glow(g, 196, 102, 40, '#ff8a1f', 0.9);
      bolt(g, 60, 52, 0.9, -0.3); bolt(g, 232, 140, 0.8, 0.4, '#22e5ff'); bolt(g, 250, 52, 0.6, 0.2);
      // speedometer pinned in the red
      ink(g, circ(238, 150, 34, 34, 26), '#1c2038', { lw: 3.4 }); g.lineWidth = 6;
      for (let k = 0; k < 5; k++) { g.strokeStyle = ['#7dff5a', '#c8ff5a', '#fff36b', '#ff8a1f', '#ff3b2f'][k]; g.beginPath(); g.arc(238, 150, 25, Math.PI + k * Math.PI / 5, Math.PI + (k + 1) * Math.PI / 5); g.stroke(); }
      inkLine(g, [[238, 150], [258, 132]], '#ffffff', 3); ink(g, circ(238, 150, 5, 5, 10), '#ff3b2f', { lw: 2, shade: false });
      pow(g, 62, 140, 'ZZT!', '#22e5ff', -0.2, 22);
    },
    slug(g, P) {
      bgSunset(g, P, 90, 112);
      speed(g, 120, 96, 0, 7, 90, 9);
      ink(g, box(212, 40, 70, 112, 6), '#6b6f86', { lw: 3.6 }); crack(g, 222, 96, 60);
      for (let k = 0; k < 6; k++) ink(g, circ(206 + jit(16), 70 + rnd() * 60, 4 + rnd() * 5, 0, 7), '#8a8ea6', { lw: 2.2, sd: 2 });
      const bg2 = g.createLinearGradient(0, 70, 0, 124); bg2.addColorStop(0, '#ffd77a'); bg2.addColorStop(1, '#b8741c');
      ink(g, xf([[-60, -26], [24, -26], [52, -10], [58, 0], [52, 10], [24, 26], [-60, 26]], 152, 97, 0), bg2, { lw: 4.2, sd: 8 });
      ink(g, box(84, 70, 16, 54, 3), '#8a5a14', { lw: 3, sd: 3 });
      spark(g, 212, 70, 10); spark(g, 214, 126, 8);
      pow(g, 246, 30, 'THUD!', '#ff8a1f', 0.18, 20);
    },
    scatter(g, P) {
      bgBurst(g, P, 70, 96);
      ink(g, box(-10, 82, 68, 28, 5), '#3a3f55', { lw: 3.4 });
      ink(g, star(72, 96, 34, 14, 8, 0.2), '#fff36b', { lw: 3, sd: 4 }); glow(g, 72, 96, 60, '#ffd23f', 0.8);
      for (const [a, c] of [[-0.42, '#22e5ff'], [0, '#ff4fd8'], [0.42, '#7dff5a']]) {
        const x = 72 + Math.cos(a) * 140, y = 96 + Math.sin(a) * 140;
        g.strokeStyle = c; g.globalAlpha = 0.45; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(90 + Math.cos(a) * 10, 96 + Math.sin(a) * 10); g.lineTo(x - Math.cos(a) * 24, y - Math.sin(a) * 24); g.stroke(); g.globalAlpha = 1;
        bullet(g, x, y, a, 40, 9, '#f0b23c', c);
      }
      pow(g, 250, 160, 'x3', '#ffffff', -0.15, 24, '#ff4fd8');
    },
    ricochet(g, P) {
      bgSunset(g, P, 220, 120);
      ink(g, box(-10, 6, W + 20, 22, 2), '#4a4f6a', { lw: 3.4, hi: false });
      ink(g, box(-10, 118, W + 20, 20, 2), '#4a4f6a', { lw: 3.4, hi: false });
      const pts = [[20, 108], [86, 30], [150, 116], [214, 30], [262, 78]];
      g.setLineDash([8, 7]); g.strokeStyle = '#ffffff'; g.lineWidth = 3.2; g.lineJoin = 'miter'; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); g.setLineDash([]);
      for (const [x, y] of [pts[1], pts[2], pts[3]]) { spark(g, x, y, 12, '#fff36b'); }
      bullet(g, 266, 84, 0.8, 34, 8, '#f0b23c', '#ff4fd8');
      ink(g, circ(40, 162, 22, 22, 20), '#111322', { lw: 3.4 }); ink(g, circ(36, 158, 10, 10, 14), '#ffffff', { lw: 2, shade: false }); label(g, 36, 158, '8', INK, 13);
      pow(g, 150, 162, 'PING!', '#ffd23f', 0.1, 18, '#ff4fd8');
    },
    boomtips(g, P) {
      bgBurst(g, P, 200, 96);
      boom(g, 210, 96, 54);
      speed(g, 110, 100, 0, 6, 80, 9);
      bullet(g, 120, 100, 0, 72, 16, '#f0b23c', '#ff3b2f');
      line(g, [[150, 92], [158, 80], [154, 70], [162, 60]], INK, 2.6); spark(g, 163, 58, 8, '#ffe96b');
      pow(g, 222, 34, 'BOOM!', '#ff3b2f', -0.12, 22);
    },
    bigmag(g, P) {
      bgLab(g, P);
      const mag = [[96, 20], [176, 20], [190, 172], [104, 176]];
      ink(g, mag, '#4a5068', { lw: 4 });
      ink(g, [[112, 34], [160, 34], [170, 158], [120, 160]], '#14172a', { shade: false, lw: 2.6 });
      for (let k = 0; k < 7; k++) { const t = k / 6, y = 46 + t * 104, x = 120 + t * 8; bullet(g, x + 22, y, 0, 40, 7, '#f0b23c', '#ffd23f'); }
      ink(g, box(90, 10, 92, 16, 4), '#2c3046', { lw: 3 });
      pow(g, 236, 70, '+4', '#7dff5a', 0.15, 30, '#14172a');
      label(g, 236, 128, 'AMMO', '#ffd23f', 16, 0.1);
    },
    quickhands(g, P) {
      bgBurst(g, P, 150, 100);
      for (let r = 46; r < 90; r += 14) { g.strokeStyle = 'rgba(255,255,255,' + (0.5 - r / 220) + ')'; g.lineWidth = 3; g.beginPath(); g.arc(150, 104, r, -2.6, -0.9); g.stroke(); }
      blaster(g, 92, 74, 0.95, '#5a6280', '#22e5ff');
      ink(g, box(84, 100, 22, 44, 4), '#f0b23c', { lw: 3 });
      // robot hand slapping the magazine home
      ink(g, box(62, 136, 60, 34, 12), '#aab3c8', { lw: 3.6 });
      for (let k = 0; k < 3; k++) ink(g, box(64 + k * 17, 124, 14, 22, 6), '#c4cbe0', { lw: 3 });
      speed(g, 92, 176, -Math.PI / 2, 5, 30, 10);
      // stopwatch
      ink(g, circ(236, 92, 40, 40, 26), '#f2f4fa', { lw: 4 }); ink(g, box(228, 42, 16, 12, 3), '#ff3b5c', { lw: 3 });
      inkLine(g, [[236, 92], [236, 62]], '#ff3b5c', 3); inkLine(g, [[236, 92], [256, 104]], INK, 2);
      pow(g, 236, 160, 'x2', '#ffd23f', -0.12, 24, '#ff3b5c');
    },
    leech(g, P) {
      bgBurst(g, P, 150, 90);
      // bat wings
      for (const s of [-1, 1]) ink(g, [[150 + s * 30, 70], [150 + s * 80, 30], [150 + s * 120, 50], [150 + s * 104, 74], [150 + s * 120, 96], [150 + s * 92, 100], [150 + s * 84, 120], [150 + s * 40, 104]], '#2a0f2e', { lw: 3.6, sharp: true });
      robotHead(g, 150, 108, 1.5, '#9aa3bb', '#ff2a4a');
      ink(g, [[136, 118], [142, 118], [139, 130]], '#ffffff', { lw: 2, shade: false, sharp: true });
      ink(g, [[158, 118], [164, 118], [161, 130]], '#ffffff', { lw: 2, shade: false, sharp: true });
      for (let k = 0; k < 4; k++) { const x = 70 + k * 52, y = 150 + jit(8); ink(g, [[x, y - 10], [x + 6, y], [x, y + 6], [x - 6, y]], '#ff2a4a', { lw: 2.4, sd: 2 }); }
      heart(g, 252, 150, 1.3, '#ff3b5c'); inkLine(g, [[176, 126], [214, 150], [236, 150]], '#ff3b5c', 4);
    },
    titan(g, P) {
      bgSunset(g, P, 150, 100);
      floor(g, 168, '#2a2440');
      // huge armoured frame
      inkLine(g, [[124, 120], [116, 166]], '#6c7590', 14); inkLine(g, [[176, 120], [184, 166]], '#6c7590', 14);
      ink(g, box(90, 50, 120, 84, 18), '#8f9ab6', { lw: 4.4, sd: 10 });
      ink(g, box(104, 64, 92, 42, 8), '#c4cbe0', { lw: 3.4 });
      for (const [x, y] of [[112, 70], [188, 70], [112, 98], [188, 98]]) ink(g, circ(x, y, 3.5, 3.5, 8), '#5a6280', { lw: 1.6, shade: false });
      ink(g, box(66, 56, 30, 60, 10), '#6c7590', { lw: 3.6 }); ink(g, box(204, 56, 30, 60, 10), '#6c7590', { lw: 3.6 });
      robotHead(g, 150, 46, 1.1, '#aab3c8', '#ffd23f');
      robotBody(g, 254, 152, 0.42, '#c8ccd8');
      pow(g, 52, 150, '+60', '#7dff5a', -0.15, 24, '#14172a');
    },
    feather(g, P) {
      bgSunset(g, P, 220, 118);
      // a big drifting feather: spine + notched vanes
      const A = [40, 172], B = [182, 14], len = Math.hypot(B[0] - A[0], B[1] - A[1]), ux = (B[0] - A[0]) / len, uy = (B[1] - A[1]) / len, nx = -uy, ny = ux;
      const L = [], Rr = [];
      for (let i = 0; i <= 16; i++) {
        const t = i / 16, w = Math.sin(Math.min(1, t * 1.15) * Math.PI) * (t < 0.12 ? 4 : 26) + 2, notch = i % 3 === 1 ? 0.62 : 1;
        const px = A[0] + (B[0] - A[0]) * t, py = A[1] + (B[1] - A[1]) * t;
        L.push([px + nx * w * notch - ux * 6 * (1 - notch), py + ny * w * notch - uy * 6 * (1 - notch)]);
        Rr.unshift([px - nx * w * (i % 4 === 2 ? 0.7 : 1), py - ny * w * (i % 4 === 2 ? 0.7 : 1)]);
      }
      ink(g, L.concat(Rr), '#f6f2ff', { lw: 3.4, sd: 7, shade: 'rgba(120,90,200,0.35)' });
      line(g, [A, [A[0] + (B[0] - A[0]) * 0.5, A[1] + (B[1] - A[1]) * 0.5 + 3], B], INK, 2.6, 0.2);
      for (let i = 2; i < 15; i++) { const t = i / 16, px = A[0] + (B[0] - A[0]) * t, py = A[1] + (B[1] - A[1]) * t; for (const sg of [1, -1]) line(g, [[px, py], [px + nx * 16 * sg + ux * 10, py + ny * 16 * sg + uy * 10]], 'rgba(12,14,26,0.35)', 1.3, 0.2); }
      robotBody(g, 226, 92, 0.6, '#c8ccd8', 'jump');
      for (let k = 0; k < 2; k++) { g.strokeStyle = INK; g.lineWidth = 3.4; g.beginPath(); g.ellipse(226, 132 + k * 18, 28 - k * 6, 6, 0, 0, 6.283); g.stroke(); g.strokeStyle = '#7dff5a'; g.lineWidth = 1.6; g.stroke(); }
      speed(g, 226, 60, -Math.PI / 2, 4, 26, 12, 'rgba(255,255,255,0.6)');
    },
    frost(g, P) {
      sky(g, { sky: ['#06142a', '#11406a', '#8fe8ff'] }); glow(g, 150, 96, 130, '#8fe8ff', 0.45);
      dots(g, 40, 40, 60, 'rgba(255,255,255,0.12)', 8);
      // ice block holding a frozen bullet
      ink(g, [[86, 46], [196, 30], [222, 120], [124, 158], [74, 110]], 'rgba(170,240,255,0.82)', { lw: 4, sd: 10, shade: 'rgba(40,120,180,0.45)', sharp: true });
      bullet(g, 148, 96, -0.3, 74, 15, '#f0b23c', '#8fe8ff');
      g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 3; g.beginPath(); g.moveTo(96, 56); g.lineTo(126, 50); g.moveTo(98, 66); g.lineTo(110, 64); g.stroke();
      for (let k = 0; k < 9; k++) { const x = 14 + k * 34 + jit(5), L = 14 + rnd() * 18; ink(g, [[x - 8, -4], [x + 8, -4], [x + 1, L]], '#cff6ff', { lw: 2.6, sd: 3, sharp: true }); }
      ink(g, [[-6, 176], [W + 6, 176], [W + 6, H + 6], [-6, H + 6]], '#bfefff', { lw: 3, sd: 4, hi: false });
      snow(g, 40, 36, 12); snow(g, 256, 46, 16); snow(g, 262, 150, 10); snow(g, 30, 140, 9);
      pow(g, 246, 104, 'KRSH', '#8fe8ff', 0.2, 16, '#14172a');
    },
    thermite(g, P) {
      bgBurst(g, P, 110, 100);
      flame(g, 176, 100, Math.PI, 150, 34);
      for (let k = 0; k < 10; k++) { const x = 40 + rnd() * 140, y = 70 + rnd() * 60; g.fillStyle = ['#ffe96b', '#ff8a1f'][k % 2]; g.beginPath(); g.arc(x, y, 1.5 + rnd() * 2.5, 0, 6.283); g.fill(); }
      bullet(g, 200, 100, 0, 76, 17, '#f0b23c', '#ff3b2f');
      glow(g, 236, 100, 46, '#ff8a1f', 0.7);
      pow(g, 246, 40, 'FWOOSH', '#ff8a1f', 0.12, 15);
    },
    seeker(g, P) {
      bgLab(g, P);
      // target
      for (const [r, c] of [[40, '#ff3b5c'], [28, '#f2f4fa'], [16, '#ff3b5c']]) ink(g, circ(238, 66, r, r, 26), c, { lw: 3.2, sd: 4 });
      g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.moveTo(190, 66); g.lineTo(286, 66); g.moveTo(238, 20); g.lineTo(238, 112); g.stroke();
      // a curling homing trail
      g.setLineDash([2, 8]); g.lineCap = 'round'; g.strokeStyle = '#22e5ff'; g.lineWidth = 5;
      g.beginPath(); g.moveTo(26, 170); g.bezierCurveTo(70, 40, 150, 200, 200, 84); g.stroke(); g.setLineDash([]);
      bullet(g, 204, 80, -1.0, 40, 9, '#f0b23c', '#22e5ff');
      robotHead(g, 120, 110, 0.32, '#aab3c8', '#22e5ff', 0.4);
      pow(g, 70, 46, 'LOCK', '#22e5ff', -0.2, 16, '#14172a');
    },
    rail(g, P) {
      bgSunset(g, P, 70, 116);
      robotBody(g, 214, 110, 0.9, '#9aa3bb');
      g.save(); g.globalCompositeOperation = 'lighter';
      for (const [w, a] of [[26, 0.25], [12, 0.6], [4, 1]]) { g.strokeStyle = 'rgba(120,240,255,' + a + ')'; g.lineWidth = w; g.beginPath(); g.moveTo(0, 96); g.lineTo(W, 88); g.stroke(); }
      g.restore();
      for (let k = 0; k < 6; k++) { g.strokeStyle = INK; g.lineWidth = 3.4; g.beginPath(); g.ellipse(30 + k * 46, 95 - k * 1.4, 6, 18, 0, 0, 6.283); g.stroke(); g.strokeStyle = '#22e5ff'; g.lineWidth = 1.6; g.stroke(); }
      ink(g, circ(214, 92, 10, 10, 12), '#0a0c18', { shade: false, lw: 2.4 });
      spark(g, 238, 90, 10, '#bff6ff');
      pow(g, 84, 156, 'SHNK!', '#22e5ff', -0.1, 18, '#14172a');
    },
    orbs(g, P) {
      bgBurst(g, P, 190, 96);
      for (let k = 3; k >= 1; k--) { g.globalAlpha = 0.18 + (3 - k) * 0.12; ink(g, circ(190 - k * 44, 96, 44, 44, 26), '#a46bff', { lw: 2.6, shade: false }); g.globalAlpha = 1; }
      const og = g.createRadialGradient(176, 80, 6, 190, 96, 56); og.addColorStop(0, '#f1d9ff'); og.addColorStop(0.45, '#b37bff'); og.addColorStop(1, '#4a1a9a');
      ink(g, circ(190, 96, 54, 54, 28), og, { lw: 4.4, sd: 9 }); glow(g, 190, 96, 90, '#a46bff', 0.6);
      ink(g, circ(172, 76, 12, 8, 12), 'rgba(255,255,255,0.85)', { line: false, shade: false });
      // a snail for "slow"
      ink(g, [[22, 170], [64, 170], [74, 160], [30, 158]], '#c8ff8a', { lw: 3, sd: 2 }); ink(g, circ(50, 148, 16, 15, 18), '#ff8a1f', { lw: 3 });
      g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.arc(50, 148, 8, 0, 5); g.stroke();
      pow(g, 74, 40, 'x1.5', '#ffffff', -0.15, 20, '#a46bff');
    },
    arc(g, P) {
      bgSunset(g, P, 240, 112);
      floor(g, 160);
      ink(g, box(132, 92, 34, 70, 4), '#6b6f86', { lw: 3.6 });
      g.fillStyle = INK; for (let y = 100; y < 160; y += 14) g.fillRect(134, y, 30, 2);
      g.setLineDash([8, 7]); line(g, [[54, 124], [90, 60], [150, 30], [210, 60], [244, 120]], '#fff36b', 3.4, 0.2); g.setLineDash([]);
      blaster(g, 40, 136, 0.55, '#5a6280', '#ff4fd8');
      bullet(g, 214, 70, 1.0, 32, 8, '#f0b23c', '#ff4fd8');
      for (const [r, c] of [[22, '#ff3b5c'], [13, '#f2f4fa'], [6, '#ff3b5c']]) ink(g, circ(250, 140, r, r * 0.45, 20), c, { lw: 2.8, sd: 2 });
      pow(g, 92, 30, '+40%', '#ffd23f', -0.1, 16, '#14172a');
    },
    battery(g, P) {
      bgBurst(g, P, 150, 96);
      ink(g, box(104, 30, 92, 140, 14), '#2a2f44', { lw: 4.4, sd: 9 });
      ink(g, box(130, 18, 40, 16, 4), '#6c7590', { lw: 3.2 });
      for (let k = 0; k < 4; k++) ink(g, box(116, 136 - k * 30, 68, 22, 5), k < 3 ? '#7dff5a' : 'rgba(125,255,90,0.25)', { lw: 2.6, sd: 3 });
      glow(g, 150, 110, 70, '#7dff5a', 0.4);
      // shield emblem
      ink(g, [[150, 52], [180, 62], [176, 98], [150, 118], [124, 98], [120, 62]], '#f5c542', { lw: 3.4, sd: 5 });
      bolt(g, 150, 84, 0.8, 0.1, '#ffffff');
      bolt(g, 56, 70, 0.8, -0.4); bolt(g, 248, 130, 0.8, 0.3);
      pow(g, 58, 150, 'x2', '#7dff5a', -0.15, 22, '#14172a');
    },
    mirror(g, P) {
      bgLab(g, P);
      const mg = g.createLinearGradient(90, 20, 200, 170); mg.addColorStop(0, '#f4f8ff'); mg.addColorStop(0.5, '#9fb0d0'); mg.addColorStop(1, '#e8eefc');
      ink(g, [[110, 24], [196, 40], [200, 160], [104, 172]], mg, { lw: 4.4, sd: 8 });
      g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 8; g.beginPath(); g.moveTo(124, 120); g.lineTo(170, 50); g.stroke(); g.lineWidth = 3; g.beginPath(); g.moveTo(142, 140); g.lineTo(184, 76); g.stroke();
      // incoming bullet bounced straight back
      g.setLineDash([6, 6]); line(g, [[290, 70], [204, 96]], '#ff4fd8', 3, 0.2); line(g, [[204, 96], [290, 128]], '#22e5ff', 3, 0.2); g.setLineDash([]);
      spark(g, 204, 96, 14, '#ffffff');
      bullet(g, 270, 122, 0.36, 30, 7, '#f0b23c', '#22e5ff');
      ink(g, xf([[0, -8], [14, 0], [0, 8]], 236, 82, -2.85), '#ff4fd8', { lw: 2.4, shade: false, sharp: true });
      pow(g, 52, 70, 'TING', '#ffffff', -0.2, 18, '#22e5ff');
    },
    ram(g, P) {
      bgBurst(g, P, 228, 96);
      speed(g, 110, 96, 0, 7, 100, 10);
      // a horned battering fist
      ink(g, box(60, 70, 120, 52, 16), '#8f9ab6', { lw: 4.2, sd: 8 });
      for (let k = 0; k < 3; k++) ink(g, box(150 + k * 1, 72 + k * 16, 40, 18, 8), '#c4cbe0', { lw: 3 });
      for (const s of [-1, 1]) {
        const p = []; for (let i = 0; i <= 14; i++) { const t = i / 14, a = -1.2 + t * 4.2, r = 30 - t * 18; p.push([116 + Math.cos(a) * r * 1.2, 96 + s * (30 + Math.sin(a) * r * 0.9)]); }
        for (let i = 14; i >= 0; i--) { const t = i / 14, a = -1.2 + t * 4.2, r = 30 - t * 18 - 9 * (1 - t * 0.6); p.push([116 + Math.cos(a) * r * 1.2, 96 + s * (30 + Math.sin(a) * r * 0.9)]); }
        ink(g, p, '#e8d6a8', { lw: 3.2, sd: 4 });
      }
      ink(g, star(226, 96, 40, 22, 9, 0.2), '#fff36b', { lw: 3.4, sd: 4, sharp: true });
      pow(g, 246, 34, 'BAM!', '#ff3b2f', 0.15, 22, false);
      label(g, 60, 162, 'x2', '#ffd23f', 26, -0.12);
    },
    secondwind(g, P) {
      bgSunset(g, P, 150, 104);
      // scrap pile
      for (let k = 0; k < 9; k++) ink(g, box(70 + k * 18 + jit(4), 150 + jit(6), 22 + rnd() * 10, 14 + rnd() * 8, 3).map(([x, y]) => [x, y]), ['#6c7590', '#4a5068', '#8f9ab6'][k % 3], { lw: 2.6, sd: 3 });
      ink(g, circ(110, 150, 12, 12, 10), '#5a6280', { lw: 2.6 }); ink(g, circ(206, 148, 10, 10, 10), '#5a6280', { lw: 2.6 });
      robotBody(g, 150, 118, 0.7, '#c8ccd8', 'rise');
      glow(g, 150, 40, 60, '#7dff5a', 0.8);
      heart(g, 150, 42, 1.5, '#7dff5a');
      for (const s of [-1, 1]) ink(g, [[150 + s * 22, 34], [150 + s * 52, 20], [150 + s * 60, 30], [150 + s * 48, 36], [150 + s * 56, 44], [150 + s * 28, 46]], '#ffffff', { lw: 2.6, sd: 2 });
      pow(g, 250, 60, '1UP', '#7dff5a', 0.14, 22, '#14172a');
    },
    regen(g, P) {
      bgLab(g, P);
      robotHead(g, 120, 118, 1.5, '#aab3c8', '#7dff5a');
      ink(g, xf(box(-26, -6, 52, 12, 4), 102, 76, 0.5), '#f2e6c8', { lw: 2.6, sd: 2 });
      g.strokeStyle = 'rgba(150,120,80,0.6)'; g.lineWidth = 1.2; for (let k = -2; k <= 2; k++) { g.beginPath(); g.moveTo(102 + k * 8, 70 + k * 4); g.lineTo(98 + k * 8, 80 + k * 4); g.stroke(); }
      ink(g, [[214, 28], [238, 28], [238, 58], [268, 58], [268, 82], [238, 82], [238, 112], [214, 112], [214, 82], [184, 82], [184, 58], [214, 58]], '#7dff5a', { lw: 3.8, sd: 6, sharp: true });
      glow(g, 226, 70, 70, '#7dff5a', 0.5);
      for (let k = 0; k < 8; k++) { const x = 180 + rnd() * 100, y = 126 + rnd() * 50, r = 4 + rnd() * 6; ink(g, circ(x, y, r, r, 10), 'rgba(160,255,150,0.6)', { lw: 1.8, shade: false }); }
      label(g, 226, 162, '+6/s', '#7dff5a', 20, -0.08);
    },
    glass(g, P) {
      bgBurst(g, P, 230, 90);
      boom(g, 244, 86, 34);
      // a cannon of glass
      const cg = g.createLinearGradient(0, 56, 0, 124); cg.addColorStop(0, 'rgba(220,250,255,0.9)'); cg.addColorStop(1, 'rgba(120,200,230,0.55)');
      ink(g, xf([[-80, -26], [60, -32], [70, -40], [84, -40], [84, 40], [70, 40], [60, 32], [-80, 26]], 134, 92, -0.14), cg, { lw: 4, sd: 8, shade: 'rgba(40,90,140,0.35)', sharp: true });
      crack(g, 104, 96, 46); crack(g, 160, 80, 30);
      g.strokeStyle = 'rgba(255,255,255,0.95)'; g.lineWidth = 4; g.beginPath(); g.moveTo(70, 80); g.lineTo(170, 64); g.stroke();
      ink(g, circ(60, 140, 26, 26, 18), '#6c7590', { lw: 3.6 }); ink(g, circ(60, 140, 8, 8, 10), '#2a2f44', { lw: 2.4, shade: false });
      for (let k = 0; k < 5; k++) ink(g, [[0, -6], [8, 2], [-4, 6]].map(([x, y]) => [150 + rnd() * 60 + x, 150 + rnd() * 26 + y]), 'rgba(200,245,255,0.9)', { lw: 1.8, sharp: true, shade: false });
      pow(g, 246, 160, 'x2', '#ffffff', -0.12, 24, '#ff3b5c');
    },
    knockout(g, P) {
      bgBurst(g, P, 150, 96);
      speed(g, 96, 104, 0, 7, 90, 10);
      // red boxing glove
      ink(g, box(30, 86, 44, 38, 8), '#f2f4fa', { lw: 3.4 });
      ink(g, [[66, 74], [112, 60], [150, 72], [160, 100], [150, 128], [112, 138], [72, 128], [64, 102]], '#ff3b2f', { lw: 4.2, sd: 9 });
      ink(g, [[100, 112], [126, 108], [134, 126], [104, 130]], '#d62a20', { lw: 3, sd: 3 });
      g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 4; g.beginPath(); g.moveTo(92, 72); g.lineTo(130, 70); g.stroke();
      // robot sent flying
      robotBody(g, 236, 70, 0.55, '#c8ccd8', 'fly');
      for (let k = 0; k < 3; k++) spark(g, 250 + k * 14, 34 + k * 6, 6, '#fff36b');
      pow(g, 184, 150, 'POW!', '#ff3b2f', -0.14, 26);
    },
    shrapnel(g, P) {
      bgBurst(g, P, 150, 100);
      boom(g, 150, 100, 30);
      for (const [a, c] of [[-2.3, '#ff8a1f'], [-0.6, '#ffd23f'], [1.4, '#ff3b2f']]) {
        const x = 150 + Math.cos(a) * 96, y = 100 + Math.sin(a) * 70;
        g.strokeStyle = 'rgba(255,200,120,0.55)'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(150 + Math.cos(a) * 34, 100 + Math.sin(a) * 26); g.lineTo(x, y); g.stroke();
        ink(g, xf([[-14, -8], [12, -12], [16, 6], [-6, 12]], x, y, a), c, { lw: 3, sd: 3, sharp: true });
      }
      pow(g, 58, 40, 'KA-', '#ff8a1f', -0.2, 18, false); pow(g, 246, 166, 'CHUNK', '#ffd23f', -0.1, 18, false);
      label(g, 250, 40, 'x3', '#ffffff', 24, 0.12);
    },
    jetboots(g, P) {
      bgSunset(g, P, 150, 120);
      for (let k = 0; k < 3; k++) { g.strokeStyle = INK; g.lineWidth = 3.6; g.beginPath(); g.ellipse(150, 150 - k * 14, 46 - k * 8, 7, 0, 0, 6.283); g.stroke(); g.strokeStyle = '#22e5ff'; g.lineWidth = 1.8; g.stroke(); }
      for (const s of [-1, 1]) {
        const x = 150 + s * 34;
        flame(g, x, 118, Math.PI / 2, 56, 14);
        ink(g, box(x - 20, 40, 40, 34, 6), '#c4cbe0', { lw: 3.4 });                     // shin
        ink(g, s > 0 ? [[x - 20, 70], [x + 20, 70], [x + 38, 92], [x + 34, 100], [x - 20, 100]] : [[x - 20, 70], [x + 20, 70], [x + 20, 100], [x - 34, 100], [x - 38, 92]], '#ff3b5c', { lw: 3.6, sd: 5 }); // boot
        ink(g, box(x - 14, 98, 28, 18, 4), '#4a5068', { lw: 3 });                         // nozzle
      }
      puff(g, 56, 168, 18); puff(g, 248, 168, 18);
      pow(g, 52, 50, '+2', '#22e5ff', -0.15, 28, '#14172a');
    },
  };

  const cache = new Map();
  function render(id, cat) {
    const key = id + '|' + cat;
    if (cache.has(key)) return cache.get(key);
    if (typeof document === 'undefined') return null;
    const cv = document.createElement('canvas'); cv.width = W * S; cv.height = H * S;
    const g = cv.getContext('2d'); g.scale(S, S);
    seed = 7; for (const ch of id) seed = (seed * 31 + ch.charCodeAt(0)) % 2147483647; if (seed <= 0) seed += 2147483646;
    const P = PAL[cat] || PAL.weapon;
    try { (ART[id] || ((gg) => { bgBurst(gg, P); }))(g, P); } catch (e) { console.warn('card art', id, e); }
    // paper grain + vignette so it reads as print, not vector
    for (let i = 0; i < 900; i++) { g.fillStyle = 'rgba(' + (rnd() < 0.5 ? '255,255,255' : '0,0,0') + ',' + (0.04 + rnd() * 0.05) + ')'; g.fillRect(rnd() * W, rnd() * H, 1, 1); }
    const vg = g.createRadialGradient(W / 2, H / 2, H * 0.4, W / 2, H / 2, W * 0.7); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.45)'); g.fillStyle = vg; g.fillRect(0, 0, W, H);
    cache.set(key, cv);
    return cv;
  }
  const urls = new Map();
  const url = (id, cat) => { const k = id + '|' + cat; if (!urls.has(k)) { const cv = render(id, cat); urls.set(k, cv ? cv.toDataURL('image/png') : ''); } return urls.get(k); };

  // ===================== whole-card faces =====================
  // Every card is its own die-cut sticker: its own silhouette, its own colours (art + paper + lettering),
  // a taped-on snapshot of the illustration, hand-lettered title and notebook-style notes.
  const CW = 240, CH = 340;
  const LOOK = {
    overclock: ['cut', ['#1a0a00', '#7a2400', '#ff7a1a'], '#ffe14d', '#ff3b2f', '#ffb31a', '#fff3dc', '#ff6a1a'],
    slug: ['stamp', ['#120c05', '#4d3214', '#c98a3a'], '#ffd77a', '#ff8a1f', '#ffc061', '#f3e6cc', '#c9711c'],
    scatter: ['badge', ['#1a0626', '#6a1a8a', '#ff5ad8'], '#fff36b', '#22e5ff', '#ff5ad8', '#ffe9f6', '#e63ab8'],
    ricochet: ['ticket', ['#02160c', '#0b5a35', '#38d47a'], '#f4ff8a', '#fff36b', '#7dff9a', '#eafbe9', '#14a35a'],
    boomtips: ['torn', ['#200303', '#8a1010', '#ff9a1f'], '#fff36b', '#ff3b2f', '#ffb31a', '#fff0d6', '#e8321e'],
    bigmag: ['round', ['#0d1205', '#3c4d14', '#a8c24a'], '#f4ff9a', '#ffb347', '#c8ff5a', '#eef2d8', '#6d8a1a'],
    quickhands: ['tag', ['#021619', '#0a5560', '#3fe0d0'], '#fff8a8', '#ff5ad8', '#5afff0', '#e3fbf8', '#10a896'],
    leech: ['badge', ['#14020a', '#5a0a2a', '#c4245a'], '#ffd1e0', '#ff3b5c', '#ff5a8a', '#fbe3ea', '#b0123f'],
    titan: ['cut', ['#050a14', '#1c3055', '#6a9ad4'], '#e8f4ff', '#ffb347', '#8ac8ff', '#e6eef8', '#2f5fa8'],
    feather: ['torn', ['#06201a', '#2a8a74', '#ffd2b0'], '#fff4d6', '#ff9a8a', '#9affd8', '#f4fff9', '#28a88a'],
    frost: ['stamp', ['#02101e', '#0d4a7a', '#9fe8ff'], '#ffffff', '#5ad2ff', '#bff4ff', '#eefaff', '#1a8ad4'],
    thermite: ['badge', ['#140200', '#6a1500', '#ff5a00'], '#ffe14d', '#ff3b2f', '#ff8a1f', '#fff0e0', '#e04a00'],
    seeker: ['round', ['#000a05', '#05301a', '#2cff8a'], '#d6ffe4', '#ff3b5c', '#2cff8a', '#e8ffef', '#0c9a4a'],
    rail: ['ticket', ['#07031a', '#2a0f7a', '#7a5cff'], '#e6deff', '#22e5ff', '#9a7cff', '#eeeaff', '#5a3ae0'],
    orbs: ['round', ['#0a0318', '#3a1260', '#c86bff'], '#ffe0ff', '#ff5ad8', '#d68aff', '#f6eaff', '#9a36e0'],
    arc: ['tag', ['#04122a', '#1a5ab0', '#ffd66b'], '#fff3b0', '#ff5ad8', '#7ad0ff', '#eaf3ff', '#2a6ad8'],
    battery: ['shield', ['#121200', '#4a4a05', '#e8f23a'], '#ffffd0', '#7dff5a', '#f0ff4a', '#fbfde0', '#8a9000'],
    mirror: ['shield', ['#0a0c14', '#3a4260', '#c8d2f0'], '#ffffff', '#9fe8ff', '#dfe6ff', '#f2f4fa', '#4a5a8a'],
    ram: ['cut', ['#140a02', '#5a2e0a', '#e88a3a'], '#ffe0b0', '#ff5a1f', '#ffb066', '#fbeedc', '#b85a14'],
    secondwind: ['badge', ['#021a08', '#0d6a2a', '#a8ff7a'], '#f0ffd0', '#fff36b', '#a8ff7a', '#efffe8', '#2aa83a'],
    regen: ['ticket', ['#1a0508', '#7a1a24', '#ff8a9a'], '#fff0f2', '#7dff9a', '#ff9aaa', '#fff0f2', '#d8243a'],
    glass: ['stamp', ['#120214', '#4a0a4a', '#ff7ae0'], '#ffe6fb', '#22e5ff', '#ff9ae8', '#ffeefb', '#c0249a'],
    knockout: ['torn', ['#03081a', '#14287a', '#ff4a4a'], '#ffe6e6', '#fff36b', '#ff6a6a', '#eef1ff', '#d81e2a'],
    shrapnel: ['cut', ['#0a0a0a', '#3a3530', '#ff7a2a'], '#ffe0c0', '#fff36b', '#ff9a4a', '#f4efe8', '#d85a14'],
    jetboots: ['tag', ['#020c20', '#0a4a9a', '#ffb04a'], '#fff0c8', '#ff5a1f', '#7ac8ff', '#e8f4ff', '#1a6ad8'],
    chain: ['torn', ['#020a1a', '#0a2a6a', '#5ad2ff'], '#ffffff', '#fff36b', '#9fe8ff', '#eaf6ff', '#1a7ad8'],
    ghost: ['round', ['#0a0a14', '#2a2a4a', '#b8c0ff'], '#ffffff', '#c8ffef', '#d8dcff', '#f2f3ff', '#5a62a8'],
    blink: ['badge', ['#0e0220', '#3a0a7a', '#b46bff'], '#f2e0ff', '#22e5ff', '#c88aff', '#f4eaff', '#7a2ae0'],
    split: ['ticket', ['#001414', '#045a5a', '#3affe0'], '#e0fffa', '#ff5ad8', '#7afff0', '#e8fffc', '#0aa894'],
    vortex: ['cut', ['#06100a', '#1a4a2a', '#7aff9a'], '#e8ffe0', '#fff36b', '#9affb0', '#effff2', '#1a9a4a'],
    execute: ['stamp', ['#100204', '#4a0a12', '#ff3b5c'], '#ffe0e4', '#ffffff', '#ff6a80', '#fbecee', '#c0102e'],
    recoil: ['tag', ['#1a0e02', '#6a3a0a', '#ffb347'], '#fff2d6', '#ff5a1f', '#ffc870', '#fff4e6', '#d8761a'],
    battlerifle: ['stamp', ['#121005', '#4a4214', '#c9b23a'], '#fff2b0', '#f5c542', '#ffe07a', '#f6f0d6', '#b8961c'],
    boltaction: ['ticket', ['#100204', '#3a0a12', '#c02040'], '#ffe0e4', '#ff3b5c', '#ff8a9a', '#fbecee', '#a0102e'],
    pump: ['badge', ['#1a0a02', '#6a2a0a', '#ff7a2a'], '#ffe8c8', '#ff8a1f', '#ffb070', '#fff2e6', '#d85a10'],
  };
  const hexA = (h, a) => { const n = parseInt(h.slice(1), 16); return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')'; };
  const shadeHex = (h, k) => { const n = parseInt(h.slice(1), 16); const f = (v) => Math.max(0, Math.min(255, Math.round(v * k))); return '#' + ((1 << 24) + (f(n >> 16) << 16) + (f((n >> 8) & 255) << 8) + f(n & 255)).toString(16).slice(1); };
  function lookOf(id, cat) {
    const L = LOOK[id];
    if (!L) { const P = PAL[cat] || PAL.weapon; return { shape: 'round', P, paper: '#f2efe6', title: P.glow }; }
    return { shape: L[0], P: { sky: L[1], sun: L[2], sun2: L[3], glow: L[4], grid: L[3], ray: hexA(L[3], 0.16) }, paper: L[5], title: L[6] };
  }

  // walk a rounded rectangle and hand back points with outward normals (for scallops, perforations, tears)
  function perim(x, y, w, h, r, step) {
    const out = [], segs = [];
    const add = (x0, y0, x1, y1, nx, ny) => segs.push({ x0, y0, x1, y1, nx, ny, arc: false });
    add(x + r, y, x + w - r, y, 0, -1); segs.push({ cx: x + w - r, cy: y + r, a0: -Math.PI / 2, arc: true });
    add(x + w, y + r, x + w, y + h - r, 1, 0); segs.push({ cx: x + w - r, cy: y + h - r, a0: 0, arc: true });
    add(x + w - r, y + h, x + r, y + h, 0, 1); segs.push({ cx: x + r, cy: y + h - r, a0: Math.PI / 2, arc: true });
    add(x, y + h - r, x, y + r, -1, 0); segs.push({ cx: x + r, cy: y + r, a0: Math.PI, arc: true });
    for (const s of segs) {
      if (s.arc) { const n = Math.max(2, Math.ceil((r * Math.PI / 2) / step)); for (let i = 0; i < n; i++) { const a = s.a0 + (i / n) * Math.PI / 2; out.push({ x: s.cx + Math.cos(a) * r, y: s.cy + Math.sin(a) * r, nx: Math.cos(a), ny: Math.sin(a), side: 'c' }); } }
      else { const L = Math.hypot(s.x1 - s.x0, s.y1 - s.y0), n = Math.max(1, Math.round(L / step)); for (let i = 0; i < n; i++) { const t = i / n; out.push({ x: s.x0 + (s.x1 - s.x0) * t, y: s.y0 + (s.y1 - s.y0) * t, nx: s.nx, ny: s.ny, side: s.ny < 0 ? 't' : s.ny > 0 ? 'b' : s.nx > 0 ? 'r' : 'l' }); } }
    }
    return out;
  }
  // the card's silhouette, inset by d
  function silhouette(shape, d) {
    const x = 6 + d, y = 6 + d, w = CW - 12 - d * 2, h = CH - 12 - d * 2;
    if (shape === 'cut') { const c = 30 - d * 0.5; return [[x + c, y], [x + w - c, y], [x + w, y + c], [x + w, y + h - c], [x + w - c, y + h], [x + c, y + h], [x, y + h - c], [x, y + c]]; }
    if (shape === 'tag') { const c = 34 - d * 0.6; return [[x + c, y], [x + w - c, y], [x + w, y + c], [x + w, y + h - 12], [x + w - 12, y + h], [x + 12, y + h], [x, y + h - 12], [x, y + c]]; }
    if (shape === 'shield') {
      const p = [[x + 14, y], [x + w - 14, y], [x + w, y + 14], [x + w, y + h * 0.8]];
      for (let i = 1; i < 12; i++) { const t = i / 12; p.push([x + w - (w / 2) * t, y + h * 0.8 + Math.sin(t * Math.PI / 2) * h * 0.2]); }
      p.push([x + w / 2, y + h]);
      for (let i = 1; i < 12; i++) { const t = 1 - i / 12; p.push([x + (w / 2) * t, y + h * 0.8 + Math.sin(t * Math.PI / 2) * h * 0.2]); }
      p.push([x, y + h * 0.8], [x, y + 14]); return p;
    }
    if (shape === 'ticket') {
      const p = [], R = 13 - d * 0.5, my = y + h * 0.665;
      for (const q of perim(x, y, w, h, 12, 6)) {
        const near = (q.side === 'l' || q.side === 'r') && Math.abs(q.y - my) < R;
        if (near) { const k = Math.sqrt(Math.max(0, R * R - (q.y - my) * (q.y - my))); p.push([q.x - q.nx * k, q.y]); } else p.push([q.x, q.y]);
      }
      return p;
    }
    if (shape === 'badge') return perim(x, y, w, h, 18, 3).map((q, i) => { const b = 5 * Math.abs(Math.sin(i * Math.PI / 5)); return [q.x + q.nx * b, q.y + q.ny * b]; });
    if (shape === 'stamp') return perim(x, y, w, h, 4, 2).map((q, i) => { const b = (i % 6) < 3 ? -4.4 * Math.sin(((i % 6) / 3) * Math.PI) : 0; return [q.x + q.nx * b, q.y + q.ny * b]; });
    if (shape === 'torn') return perim(x, y, w, h, 6, 5).map((q) => { const b = q.side === 't' || q.side === 'b' ? (rnd() - 0.35) * 10 : (rnd() - 0.5) * 1.5; return [q.x + q.nx * b, q.y + q.ny * b]; });
    return box(x, y, w, h, 24 - d * 0.5);
  }

  // hand lettering: each latin letter gets its own little tilt and hop; Arabic stays joined
  const FONTS = { title: 'Bangers, "Russo One", Impact, sans-serif', titleAr: 'Lalezar, Cairo, sans-serif', hand: '"Patrick Hand", "Comic Sans MS", Cairo, sans-serif', handAr: 'Cairo, Tahoma, sans-serif', marker: '"Permanent Marker", "Comic Sans MS", sans-serif' };
  function letters(g, text, cx, cy, size, col, maxW, ar) {
    const fam = ar ? FONTS.titleAr : FONTS.title;
    let s = size; g.font = s + 'px ' + fam;
    const sp = ar ? 0 : s * 0.05;
    const meas = () => g.measureText(text).width + (ar ? 0 : sp * text.length);
    while (meas() > maxW && s > 12) { s -= 1; g.font = s + 'px ' + fam; }
    if (meas() > maxW && !ar) { /* still long: two lines */ }
    g.textBaseline = 'middle'; g.lineJoin = 'round';
    const dark = shadeHex(col, 0.45);
    const draw = (pass) => {
      if (ar) {
        g.save(); g.translate(cx, cy); g.rotate(-0.035); g.textAlign = 'center'; g.direction = 'rtl';
        if (pass === 0) { g.fillStyle = dark; g.fillText(text, 3, 4); g.strokeStyle = INK; g.lineWidth = 7; g.strokeText(text, 3, 4); }
        if (pass === 1) { g.strokeStyle = INK; g.lineWidth = 6; g.strokeText(text, 0, 0); }
        if (pass === 2) { g.fillStyle = col; g.fillText(text, 0, 0); g.save(); g.clip(); g.restore(); }
        g.restore(); return;
      }
      let x = cx - meas() / 2; g.textAlign = 'left';
      for (let i = 0; i < text.length; i++) {
        const ch = text[i], cw = g.measureText(ch).width;
        const a = jitC[i % jitC.length] * 0.09 - 0.03, hop = jitC[(i + 3) % jitC.length] * 2.2;
        g.save(); g.translate(x + cw / 2, cy + hop); g.rotate(a);
        if (pass === 0) { g.strokeStyle = INK; g.lineWidth = 7; g.strokeText(ch, -cw / 2 + 3, 4); g.fillStyle = dark; g.fillText(ch, -cw / 2 + 3, 4); }
        if (pass === 1) { g.strokeStyle = INK; g.lineWidth = 6; g.strokeText(ch, -cw / 2, 0); }
        if (pass === 2) { g.fillStyle = col; g.fillText(ch, -cw / 2, 0); g.fillStyle = 'rgba(255,255,255,0.55)'; g.save(); g.beginPath(); g.rect(-cw, -s, cw * 2, s * 0.42); g.clip(); g.fillText(ch, -cw / 2, 0); g.restore(); }
        g.restore(); x += cw + sp;
      }
    };
    draw(0); draw(1); draw(2);
    return s;
  }
  let jitC = [0];
  function wrap(g, text, maxW) {
    const words = String(text).split(' '), lines = []; let cur = '';
    for (const w of words) { const t = cur ? cur + ' ' + w : w; if (g.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
    if (cur) lines.push(cur); return lines;
  }
  // tiny pencil doodles in the margins: a star, a spiral, a swoosh
  function doodle(g, x, y, kind, col) {
    g.strokeStyle = col; g.lineWidth = 1.6; g.lineCap = 'round'; g.lineJoin = 'round';
    if (kind === 0) g.stroke(mkPath(star(x, y, 7, 3, 5, -Math.PI / 2), true, 0.5, true));
    else if (kind === 1) { const p = []; for (let i = 0; i < 26; i++) { const a = i * 0.55, r = 1 + i * 0.32; p.push([x + Math.cos(a) * r, y + Math.sin(a) * r]); } g.stroke(mkPath(p, false, 0.3)); }
    else if (kind === 2) { g.stroke(mkPath([[x - 9, y + 3], [x - 3, y - 3], [x + 3, y + 3], [x + 9, y - 3]], false, 0.5)); }
    else { g.stroke(mkPath([[x - 6, y], [x + 6, y]], false, 0.3)); g.stroke(mkPath([[x, y - 6], [x, y + 6]], false, 0.3)); }
  }
  function tape(g, x, y, w, a) {
    g.save(); g.translate(x, y); g.rotate(a);
    const p = []; const h = 15;
    for (let i = 0; i <= 5; i++) p.push([-w / 2 + (i % 2 ? 2.2 : -0.8), -h / 2 + (i / 5) * h]);
    for (let i = 5; i >= 0; i--) p.push([w / 2 + (i % 2 ? -2.2 : 0.8), -h / 2 + (i / 5) * h]);
    g.fillStyle = 'rgba(246,236,200,0.78)'; g.fill(mkPath(p, true, 0.3, true));
    g.strokeStyle = 'rgba(120,100,60,0.25)'; g.lineWidth = 1; g.stroke(mkPath(p, true, 0.2, true));
    g.restore();
  }
  const CAT_WORD = { weapon: 'GUN MOD', body: 'BODY MOD', guard: 'GUARD' };
  const CAT_INK = { weapon: '#1a6ad8', body: '#1f9a3a', guard: '#c47a00' };

  const faceCache = new Map();
  function face(c, cat) {
    const lang = BR.lang || 'en', ar = lang === 'ar', key = c.id + '|' + cat + '|' + lang;
    if (faceCache.has(key)) return faceCache.get(key);
    if (typeof document === 'undefined') return null;
    const L = lookOf(c.id, cat);
    // the illustration, painted in this card's own colours
    seed = 7; for (const ch of c.id) seed = (seed * 31 + ch.charCodeAt(0)) % 2147483647; if (seed <= 0) seed += 2147483646;
    const art = document.createElement('canvas'); art.width = W * S; art.height = H * S;
    const ag = art.getContext('2d'); ag.scale(S, S);
    try { (ART[c.id] || ((gg) => bgBurst(gg, L.P)))(ag, L.P); } catch (e) { console.warn('card art', c.id, e); }
    for (let i = 0; i < 700; i++) { ag.fillStyle = 'rgba(' + (rnd() < 0.5 ? '255,255,255' : '0,0,0') + ',' + (0.04 + rnd() * 0.05) + ')'; ag.fillRect(rnd() * W, rnd() * H, 1, 1); }
    const S2 = 2, cv = document.createElement('canvas'); cv.width = CW * S2; cv.height = CH * S2;
    const g = cv.getContext('2d'); g.scale(S2, S2);
    jitC = []; for (let i = 0; i < 17; i++) jitC.push(rnd() * 2 - 1);
    // sticker: white die-cut border with a soft drop shadow, then the paper face
    const outer = mkPath(silhouette(L.shape, 0), true, 0.6, L.shape !== 'badge' && L.shape !== 'shield' && L.shape !== 'round');
    g.save(); g.shadowColor = 'rgba(0,0,0,0.55)'; g.shadowBlur = 10; g.shadowOffsetY = 5; g.fillStyle = '#fffdf6'; g.fill(outer); g.restore();
    g.lineJoin = 'round'; g.strokeStyle = INK; g.lineWidth = 3.4; g.stroke(outer);
    const innerPts = silhouette(L.shape, 7);
    const inner = mkPath(innerPts, true, 0.5, L.shape !== 'badge' && L.shape !== 'shield' && L.shape !== 'round');
    g.save(); g.clip(inner);
    g.fillStyle = L.paper; g.fillRect(0, 0, CW, CH);
    // paper tooth + a warm wash at the bottom, like a well-handled card
    for (let i = 0; i < 1400; i++) { g.fillStyle = 'rgba(' + (rnd() < 0.5 ? '255,255,255' : '60,40,20') + ',' + (0.03 + rnd() * 0.05) + ')'; g.fillRect(rnd() * CW, rnd() * CH, 1 + rnd(), 1); }
    const wash = g.createLinearGradient(0, CH * 0.5, 0, CH); wash.addColorStop(0, 'rgba(0,0,0,0)'); wash.addColorStop(1, hexA(L.title, 0.16)); g.fillStyle = wash; g.fillRect(0, 0, CW, CH);
    // notebook rules under the notes
    g.strokeStyle = hexA(L.title, 0.16); g.lineWidth = 1;
    for (let yy = 236; yy < CH - 14; yy += 17) { g.beginPath(); g.moveTo(14, yy + jit(0.6)); g.lineTo(CW - 14, yy + jit(0.6)); g.stroke(); }
    // a few hand-drawn halftone dots in the card colour, top corner
    dots(g, ar ? 30 : CW - 30, 26, 26, hexA(L.title, 0.22), 6);
    // category scribble on a scrap of tape
    const cw = CAT_WORD[cat] || 'MOD', word = BR.t ? BR.t(cw) : cw;
    const tagRight = ar; g.save(); const tx = 66; g.translate(tagRight ? CW - tx : tx, 24); g.rotate(ar ? 0.05 : -0.05);
    g.font = (ar ? '700 13px ' + FONTS.handAr : '14px ' + FONTS.marker); g.textAlign = 'center'; g.textBaseline = 'middle'; if (ar) g.direction = 'rtl';
    const ww = g.measureText(word).width + 18;
    g.fillStyle = CAT_INK[cat] || INK; g.fill(mkPath(box(-ww / 2, -10, ww, 20, 3), true, 0.8, true));
    g.fillStyle = '#fffdf6'; g.fillText(word, 0, 1); g.restore();
    g.restore();

    // the snapshot: a slightly crooked photo with a white border, held on by masking tape
    const ax = 22, ay = 42, aw = CW - 44, ah = aw * H / W, rot = (rnd() - 0.5) * 0.05;
    g.save(); g.translate(ax + aw / 2, ay + ah / 2); g.rotate(rot);
    g.save(); g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = 5; g.shadowOffsetY = 3; g.fillStyle = '#ffffff'; g.fillRect(-aw / 2 - 5, -ah / 2 - 5, aw + 10, ah + 10); g.restore();
    const ph = mkPath(box(-aw / 2, -ah / 2, aw, ah, 3), true, 0.5, true);
    g.save(); g.clip(ph); g.drawImage(art, -aw / 2, -ah / 2, aw, ah); g.restore();
    g.strokeStyle = INK; g.lineWidth = 2.6; g.stroke(ph);
    g.restore();
    if (ar) { tape(g, ax + 4, ay, 42, -0.7 + jit(0.1)); tape(g, ax + aw - 4, ay + ah, 42, -0.7 + jit(0.1)); } else { tape(g, ax + aw - 4, ay, 42, 0.7 + jit(0.1)); tape(g, ax + 4, ay + ah, 42, 0.7 + jit(0.1)); }

    // hand-lettered title
    const name = BR.t ? BR.t(c.name) : c.name;
    letters(g, name, CW / 2, ay + ah + 26, ar ? 30 : 32, L.title, CW - 36, ar);

    // the notes: + for the good stuff, a scratchy x for the price
    const items = c.pros.map((t) => [t, 1]).concat(c.cons.map((t) => [t, 0]));
    const fam = ar ? FONTS.handAr : FONTS.hand, wt = ar ? '700 ' : '';
    let fs = ar ? 19 : 23, lines;
    const top = ay + ah + 54, bottom = CH - (L.shape === 'shield' ? 46 : 18), tx0 = 40, tw = CW - 40 - 22;
    for (;;) {
      g.font = wt + fs + 'px ' + fam; lines = [];
      for (const [t, good] of items) wrap(g, BR.t ? BR.t(t) : t, tw - (L.shape === 'shield' ? 14 : 0)).forEach((ln, k) => lines.push([ln, good, k === 0]));
      if (top + lines.length * fs * (ar ? 1.34 : 1.16) <= bottom || fs <= 10) break;
      fs -= 1;
    }
    g.textBaseline = 'middle'; if (ar) { g.direction = 'rtl'; g.textAlign = 'right'; } else g.textAlign = 'left';
    let yy = top;
    for (const [ln, good, first] of lines) {
      const mx = ar ? CW - 28 : 28;
      if (first) {
        g.lineCap = 'round'; g.lineWidth = 2.6; g.strokeStyle = good ? '#1f9a3a' : '#d8243a';
        if (good) { g.stroke(mkPath([[mx - 5, yy], [mx + 5, yy]], false, 0.6)); g.stroke(mkPath([[mx, yy - 5], [mx, yy + 5]], false, 0.6)); }
        else { g.stroke(mkPath([[mx - 4, yy - 4], [mx + 4, yy + 4]], false, 0.6)); g.stroke(mkPath([[mx + 4, yy - 4], [mx - 4, yy + 4]], false, 0.6)); }
      }
      g.fillStyle = good ? '#16223a' : '#7a1626';
      g.fillText(ln, ar ? CW - tx0 : tx0, yy + 1);
      yy += fs * (ar ? 1.34 : 1.16);
    }
    // margin doodles where there is room
    const dk = Math.floor(rnd() * 4);
    if (L.shape !== 'shield') doodle(g, ar ? 24 : CW - 24, CH - 26, dk, hexA(L.title, 0.55));
    if (yy < bottom - 20) doodle(g, CW / 2 + jit(30), bottom - 8, (dk + 2) % 4, hexA(L.title, 0.4));
    if (L.shape === 'tag') { g.fillStyle = '#fffdf6'; g.beginPath(); g.arc(ar ? 52 : CW - 52, 22, 7, 0, 6.283); g.fill(); g.strokeStyle = INK; g.lineWidth = 2.4; g.stroke(); g.strokeStyle = '#b8a070'; g.lineWidth = 3; g.beginPath(); g.arc(ar ? 52 : CW - 52, 22, 10.5, 0, 6.283); g.stroke(); }
    const ready = typeof document.fonts === 'undefined' || FACE_FONTS.every((f) => document.fonts.check(f));
    const url = cv.toDataURL('image/png');
    if (ready) faceCache.set(key, url);
    return url;
  }
  const FACE_FONTS = ['32px Bangers', '17px "Patrick Hand"', '14px "Permanent Marker"', '30px Lalezar', '700 14px Cairo'];
  const fontsReady = typeof document !== 'undefined' && document.fonts ? Promise.all(FACE_FONTS.map((f) => document.fonts.load(f).catch(() => null))).then(() => true) : Promise.resolve(true);

  BR.CardArt = { render, url, has: (id) => !!ART[id], ids: () => Object.keys(ART), clear: () => { cache.clear(); urls.clear(); faceCache.clear(); }, W, H, face, fontsReady, CW, CH, looks: () => Object.keys(LOOK) };
})(globalThis.BR = globalThis.BR || {});


