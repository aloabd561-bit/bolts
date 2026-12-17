// ---------- physics.js ----------
// ===== physics: Verlet points, links, rect collision, raycasts =====
(function (BR) {
  const P = (BR.P = {});
  P.STEP = 1 / 120;

  P.point = (x, y, r = 4, m = 1) => ({ x, y, px: x, py: y, ax: 0, ay: 0, r, m, inv: 1 / m, ground: null, drop: false, gs: 1, fr: 0.25 });

  // velocity helpers (units per second)
  P.vel = (p) => ({ x: (p.x - p.px) / P.STEP, y: (p.y - p.py) / P.STEP });
  P.impulse = (p, vx, vy) => { p.px -= vx * P.STEP; p.py -= vy * P.STEP; };
  P.setVel = (p, vx, vy) => { p.px = p.x - vx * P.STEP; p.py = p.y - vy * P.STEP; };

  P.integrate = (pts, dt, gx, gy, damp = 0.995) => {
    const dt2 = dt * dt;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      if (p.pinned) { p.px = p.x; p.py = p.y; p.ax = p.ay = 0; continue; }
      const vx = (p.x - p.px) * damp, vy = (p.y - p.py) * damp;
      p.px = p.x; p.py = p.y;
      p.x += vx + (gx * p.gs + p.ax) * dt2;
      p.y += vy + (gy * p.gs + p.ay) * dt2;
      p.ax = 0; p.ay = 0;
      p.ground = null; p.ceil = null; p.wall = 0;
    }
  };

  P.link = (a, b, len, stiff = 1) => ({ a, b, len: len === undefined ? Math.hypot(b.x - a.x, b.y - a.y) : len, stiff });

  P.solveLinks = (links, iters) => {
    for (let k = 0; k < iters; k++) {
      for (let i = 0; i < links.length; i++) {
        const l = links[i], a = l.a, b = l.b;
        const dx = b.x - a.x, dy = b.y - a.y;
        const d = Math.sqrt(dx * dx + dy * dy) || 1e-6;
        const diff = ((d - l.len) / d) * l.stiff;
        const wa = a.pinned ? 0 : a.inv, wb = b.pinned ? 0 : b.inv;
        const ws = wa + wb;
        if (ws === 0) continue;
        const ox = dx * diff, oy = dy * diff;
        a.x += ox * (wa / ws); a.y += oy * (wa / ws);
        b.x -= ox * (wb / ws); b.y -= oy * (wb / ws);
      }
    }
  };

  // resolve a circle-ish point against axis-aligned rects
  P.collideRects = (p, rects) => {
    const r = p.r;
    for (let i = 0; i < rects.length; i++) {
      const R = rects[i];
      if (R.off) continue;
      const left = R.x - r, right = R.x + R.w + r, top = R.y - r, bottom = R.y + R.h + r;
      if (p.x <= left || p.x >= right || p.y <= top || p.y >= bottom) continue;
      if (R.oneWay) {
        // only from above, while falling and not dropping through
        if (p.drop || p.y < p.py - 2 || p.py > top + 6) continue; // only real upward motion (a jump) passes through // small tolerance: a planted foot rests slightly inside the top
        resolve(p, R, 0, top - p.y);
        continue;
      }
      const dl = p.x - left, dr = right - p.x, dt = p.y - top, db = bottom - p.y;
      // push out through the side the point came in from (relative to where the rect was last step),
      // so a moving or thin platform never pops a limb through to its far side
      // (only for rects that moved this step: static geometry keeps plain minimum-penetration)
      const rdx = R.dx || 0, rdy = R.dy || 0;
      let m = Math.min(dl, dr, dt, db);
      if (rdx || rdy) {
        const ox = p.ox !== undefined ? p.ox : p.px, oy = p.oy !== undefined ? p.oy : p.py;
        const inL = ox <= left - rdx, inR = ox >= right - rdx, inT = oy <= top - rdy, inB = oy >= bottom - rdy;
        if (inL || inR || inT || inB) m = Math.min(inL ? dl : Infinity, inR ? dr : Infinity, inT ? dt : Infinity, inB ? db : Infinity);
      }
      if (m === dt) resolve(p, R, 0, -dt);
      else if (m === db) resolve(p, R, 0, db);
      else if (m === dl) resolve(p, R, -dl, 0);
      else resolve(p, R, dr, 0);
    }
  };

  function resolve(p, R, ox, oy) {
    p.x += ox; p.y += oy;
    let vx = p.x - p.px, vy = p.y - p.py;
    const bounce = R.bounce || 0;
    const fr = R.friction !== undefined ? R.friction : p.fr;
    if (oy !== 0) {
      if ((oy < 0 && vy > 0) || (oy > 0 && vy < 0)) vy = -vy * bounce;
      vx *= 1 - fr;
      if (oy > 0) p.ceil = R;
      if (oy < 0) {
        p.ground = R;
        if (R.conveyor) p.x += R.conveyor * P.STEP;
      }
    } else {
      if ((ox < 0 && vx > 0) || (ox > 0 && vx < 0)) vx = -vx * bounce;
      vy *= 1 - fr * 0.3;
      p.wall = ox < 0 ? 1 : -1;
      p.wallRect = R;
    }
    p.px = p.x - vx; p.py = p.y - vy;
  }

  // slab raycast against rects; returns nearest hit
  P.raycast = (x0, y0, x1, y1, rects, opts) => {
    const dx = x1 - x0, dy = y1 - y0;
    let best = null;
    for (let i = 0; i < rects.length; i++) {
      const R = rects[i];
      if (R.off || (R.oneWay && !(opts && opts.oneWay)) || R.noBullet) continue;
      let tmin = -Infinity, tmax = Infinity, nx = 0, ny = 0;
      if (Math.abs(dx) < 1e-9) { if (x0 < R.x || x0 > R.x + R.w) continue; }
      else {
        let t1 = (R.x - x0) / dx, t2 = (R.x + R.w - x0) / dx, n = -1;
        if (t1 > t2) { const t = t1; t1 = t2; t2 = t; n = 1; }
        if (t1 > tmin) { tmin = t1; nx = n; ny = 0; }
        tmax = Math.min(tmax, t2);
      }
      if (Math.abs(dy) < 1e-9) { if (y0 < R.y || y0 > R.y + R.h) continue; }
      else {
        let t1 = (R.y - y0) / dy, t2 = (R.y + R.h - y0) / dy, n = -1;
        if (t1 > t2) { const t = t1; t1 = t2; t2 = t; n = 1; }
        if (t1 > tmin) { tmin = t1; nx = 0; ny = n; }
        tmax = Math.min(tmax, t2);
      }
      if (tmax < tmin || tmin < 0 || tmin > 1) continue;
      if (!best || tmin < best.t) best = { t: tmin, x: x0 + dx * tmin, y: y0 + dy * tmin, nx, ny, rect: R };
    }
    return best;
  };

  P.segPointDist = (ax, ay, bx, by, px, py) => {
    const dx = bx - ax, dy = by - ay;
    const l2 = dx * dx + dy * dy;
    let t = l2 ? ((px - ax) * dx + (py - ay) * dy) / l2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const cx = ax + dx * t - px, cy = ay + dy * t - py;
    return Math.sqrt(cx * cx + cy * cy);
  };

  // closest distance between segments AB and CD; returns {d, t} (t along AB)
  P.segSegDist = (ax, ay, bx, by, cx, cy, dx, dy) => {
    // check intersection first
    const rx = bx - ax, ry = by - ay, sx = dx - cx, sy = dy - cy;
    const den = rx * sy - ry * sx;
    if (Math.abs(den) > 1e-9) {
      const t = ((cx - ax) * sy - (cy - ay) * sx) / den;
      const u = ((cx - ax) * ry - (cy - ay) * rx) / den;
      if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return { d: 0, t };
    }
    const l2 = rx * rx + ry * ry || 1e-9;
    const tc = BR.clamp(((cx - ax) * rx + (cy - ay) * ry) / l2, 0, 1);
    const td = BR.clamp(((dx - ax) * rx + (dy - ay) * ry) / l2, 0, 1);
    const c1 = P.segPointDist(cx, cy, dx, dy, ax, ay);
    const c2 = P.segPointDist(cx, cy, dx, dy, bx, by);
    const c3 = P.segPointDist(ax, ay, bx, by, cx, cy);
    const c4 = P.segPointDist(ax, ay, bx, by, dx, dy);
    let d = c1, t = 0;
    if (c2 < d) { d = c2; t = 1; }
    if (c3 < d) { d = c3; t = tc; }
    if (c4 < d) { d = c4; t = td; }
    return { d, t };
  };

  P.pointInRect = (x, y, R, pad = 0) => x > R.x - pad && x < R.x + R.w + pad && y > R.y - pad && y < R.y + R.h + pad;
})(globalThis.BR = globalThis.BR || {});


