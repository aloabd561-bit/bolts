// ---------- cosmetics.js ----------
// ===== cosmetics: catalog, economy, achievements, drawing of outfits, trails, dances =====
(function (BR) {
  const I = (id, cat, name, rarity, price, o) => Object.assign({ id, cat, name, rarity, price }, o || {});
  BR.CATALOG = [
    // heads (12)
    I('head_antennas', 'head', 'Twin Antennas', 'common', 80),
    I('head_hardhat', 'head', 'Hard Hat', 'common', 90),
    I('head_propeller', 'head', 'Propeller Cap', 'common', 100),
    I('head_tophat', 'head', 'Top Hat', 'common', 110),
    I('head_smile', 'head', 'Smiley Screen', 'common', 120),
    I('head_cyclops', 'head', 'Cyclops Eye', 'rare', 220),
    I('head_dish', 'head', 'Radar Dish', 'rare', 240),
    I('head_knight', 'head', 'Knight Helm', 'rare', 260),
    I('head_mohawk', 'head', 'Flame Mohawk', 'rare', 280),
    I('head_horns', 'head', 'Bull Horns', 'rare', 300),
    I('head_samurai', 'head', 'Samurai Helm', 'legend', 0, { ach: 'boss1' }),
    I('head_crown', 'head', 'Champion Crown', 'legend', 0, { ach: 'win50' }),
    // bodies (10)
    I('body_tie', 'body', 'Necktie', 'common', 70),
    I('body_scarf', 'body', 'Speed Scarf', 'common', 80),
    I('body_pauldrons', 'body', 'Pauldrons', 'common', 90),
    I('body_vest', 'body', 'Tactical Vest', 'common', 110),
    I('body_spikes', 'body', 'Steel Spikes', 'rare', 240),
    I('body_heavy', 'body', 'Heavy Plates', 'rare', 260),
    I('body_cape', 'body', 'Metal Cape', 'rare', 300),
    I('body_core', 'body', 'Glowing Reactor', 'rare', 320),
    I('body_jetpack', 'body', 'Jetpack', 'legend', 700),
    I('body_wings', 'body', 'Metal Wings', 'legend', 0, { ach: 'wave10' }),
    // paints (10)
    I('paint_steel', 'paint', 'Steel', 'common', 0),
    I('paint_navy', 'paint', 'Navy', 'common', 80),
    I('paint_rust', 'paint', 'Rust', 'common', 90),
    I('paint_camo', 'paint', 'Camo', 'common', 120),
    I('paint_carbon', 'paint', 'Carbon', 'rare', 220),
    I('paint_chrome', 'paint', 'Chrome', 'rare', 250),
    I('paint_pulse', 'paint', 'Neon Pulse', 'rare', 350),
    I('paint_gold', 'paint', 'Pure Gold', 'legend', 700),
    I('paint_lava', 'paint', 'Lava', 'legend', 0, { ach: 'triple' }),
    I('paint_rainbow', 'paint', 'Rainbow', 'legend', 0, { ach: 'allweapons' }),
    // eyes (8)
    I('eye_cyan', 'eye', 'Cyan', 'common', 0),
    I('eye_amber', 'eye', 'Amber', 'common', 0),
    I('eye_red', 'eye', 'Red', 'common', 60),
    I('eye_green', 'eye', 'Green', 'common', 60),
    I('eye_white', 'eye', 'White', 'common', 60),
    I('eye_violet', 'eye', 'Violet', 'common', 70),
    I('eye_gold', 'eye', 'Gold', 'rare', 0, { ach: 'parry10' }),
    I('eye_rgb', 'eye', 'Shifting RGB', 'rare', 300),
    // trails (6)
    I('trail_smoke', 'trail', 'Smoke', 'common', 100),
    I('trail_spark', 'trail', 'Sparks', 'common', 120),
    I('trail_neon', 'trail', 'Neon Line', 'rare', 280),
    I('trail_stars', 'trail', 'Stars', 'rare', 250),
    I('trail_fire', 'trail', 'Fire', 'rare', 300),
    I('trail_bolts', 'trail', 'Flying Bolts', 'legend', 0, { ach: 'shove30' }),
    // dances (6)
    I('dance_wave', 'dance', 'Salute', 'common', 0),
    I('dance_disco', 'dance', 'Disco', 'common', 120),
    I('dance_robot', 'dance', 'The Robot', 'common', 150),
    I('dance_flex', 'dance', 'Flex', 'rare', 250),
    I('dance_spin', 'dance', 'Spinner', 'rare', 280),
    I('dance_flip', 'dance', 'Backflip', 'legend', 0, { ach: 'chaos20' }),
  ];
  BR.ITEM = {};
  for (const it of BR.CATALOG) BR.ITEM[it.id] = it;
  BR.CATEGORIES = [
    { id: 'head', name: 'Heads' }, { id: 'body', name: 'Bodies' }, { id: 'paint', name: 'Paint' },
    { id: 'eye', name: 'Eyes' }, { id: 'trail', name: 'Trails' }, { id: 'dance', name: 'Victory Dances' },
  ];
  BR.RARITY = { common: { name: 'COMMON', color: '#9fb0c8' }, rare: { name: 'RARE', color: '#22e5ff' }, legend: { name: 'LEGENDARY', color: '#f5c542' } };

  BR.ACHIEVEMENTS = [
    { id: 'win50', name: 'Arena Champion', desc: 'Win 50 rounds', test: (s, st) => st.roundWins >= 50, prog: (s, st) => [st.roundWins, 50] },
    { id: 'triple', name: 'Triple Threat', desc: 'Destroy 3 robots with one explosion', test: (s, st) => (st.triples || 0) > 0, prog: (s, st) => [st.triples || 0, 1] },
    { id: 'parry10', name: 'Mirror', desc: 'Reflect 10 bullets with a perfect block', test: (s, st) => st.parries >= 10, prog: (s, st) => [st.parries, 10] },
    { id: 'wave10', name: 'Unbreakable', desc: 'Reach wave 10 in Survival', test: (s) => s.best.survival >= 10, prog: (s) => [s.best.survival, 10] },
    { id: 'chaos20', name: 'Child of Chaos', desc: 'Play 20 Chaos rounds', test: (s, st) => st.chaosRounds >= 20, prog: (s, st) => [st.chaosRounds, 20] },
    { id: 'boss1', name: 'Boss Breaker', desc: 'Defeat a boss in Survival', test: (s, st) => st.bosses >= 1, prog: (s, st) => [st.bosses, 1] },
    { id: 'shove30', name: 'The Shover', desc: 'Shove enemies 30 times', test: (s, st) => st.shoves >= 30, prog: (s, st) => [st.shoves, 30] },
    { id: 'allweapons', name: 'Weapon Master', desc: 'Try every weapon', test: (s, st) => (st.weaponsUsed || []).length >= (BR.WEAPONS ? BR.WEAPONS.length : 31), prog: (s, st) => [(st.weaponsUsed || []).length, BR.WEAPONS ? BR.WEAPONS.length : 31] },
  ];

  BR.buy = (save, id) => {
    const it = BR.ITEM[id];
    if (!it) return { ok: false, reason: 'missing' };
    if (save.owned.includes(id)) return { ok: false, reason: 'owned' };
    if (it.ach) return { ok: false, reason: 'locked' };
    if (save.coins < it.price) return { ok: false, reason: 'coins' };
    save.coins -= it.price;
    save.owned.push(id);
    return { ok: true };
  };
  BR.equip = (save, p, id) => {
    const it = BR.ITEM[id];
    if (!it || !save.owned.includes(id)) return false;
    save.equipped[p][it.cat] = id;
    return true;
  };
  BR.unequip = (save, p, cat) => { if (cat === 'head' || cat === 'body' || cat === 'trail') save.equipped[p][cat] = null; };
  BR.checkAchievements = (save, stats) => {
    const out = [];
    for (const a of BR.ACHIEVEMENTS) {
      if (save.ach.includes(a.id)) continue;
      if (a.test(save, stats)) {
        save.ach.push(a.id);
        out.push(a.id);
        const reward = BR.CATALOG.find((i) => i.ach === a.id);
        if (reward && !save.owned.includes(reward.id)) save.owned.push(reward.id);
      }
    }
    return out;
  };
  BR.randomLoadout = () => {
    const pick = (cat, chance) => (Math.random() < chance ? BR.pick(BR.CATALOG.filter((i) => i.cat === cat)).id : null);
    return {
      head: pick('head', 0.55), body: pick('body', 0.45), paint: pick('paint', 1) || 'paint_steel',
      eye: BR.pick(['eye_cyan', 'eye_amber', 'eye_green', 'eye_white', 'eye_violet', 'eye_gold']), trail: pick('trail', 0.25), dance: pick('dance', 1),
    };
  };

  // ---------- colours ----------
  const now = () => (BR.Game && BR.Game.world ? BR.Game.world.time : (typeof performance !== 'undefined' ? performance.now() / 1000 : 0));
  const hsl = (h, s, l) => `hsl(${h % 360},${s}%,${l}%)`;
  const PAINTS = {
    paint_steel: { base: '#8e99ad', dark: '#4a5263', light: '#d5deec' },
    paint_navy: { base: '#3e5a8c', dark: '#1f2d4a', light: '#8fb0e6' },
    paint_rust: { base: '#9a5a3a', dark: '#4f2a1a', light: '#d9966a' },
    paint_camo: { base: '#5d6b45', dark: '#2f3822', light: '#a3b37c' },
    paint_carbon: { base: '#33363d', dark: '#16181c', light: '#6f7480' },
    paint_chrome: { base: '#c9d3e3', dark: '#6b7689', light: '#ffffff' },
    paint_gold: { base: '#d9a92e', dark: '#7a5a10', light: '#ffe9a0' },
  };
  BR.paintFor = (id, robot) => {
    if (robot && robot.isEnemy && !robot.isBoss) return { base: '#7a4048', dark: '#3a1c22', light: '#c77a84' };
    if (robot && robot.isBoss) return { base: '#5a2a32', dark: '#260e12', light: '#ff7a8a' };
    const t = now();
    if (id === 'paint_rainbow') { const h = (t * 90 + (robot ? robot.id * 40 : 0)) % 360; return { base: hsl(h, 70, 55), dark: hsl(h, 60, 28), light: hsl(h, 90, 80) }; }
    if (id === 'paint_lava') { const k = (Math.sin(t * 3) + 1) / 2; return { base: `rgb(${180 + k * 60 | 0},${60 + k * 40 | 0},20)`, dark: '#3a0c06', light: '#ffd27a' }; }
    if (id === 'paint_pulse') { const k = (Math.sin(t * 4) + 1) / 2; return { base: `rgb(${30 + k * 20 | 0},${120 + k * 100 | 0},${140 + k * 100 | 0})`, dark: '#0a2a33', light: '#bff8ff' }; }
    return PAINTS[id] || PAINTS.paint_steel;
  };
  const EYES = { eye_cyan: '#22e5ff', eye_amber: '#ff8a1f', eye_red: '#ff3b5c', eye_green: '#7dff5a', eye_white: '#f2f6ff', eye_violet: '#a46bff', eye_gold: '#f5c542' };
  BR.eyeFor = (id) => (id === 'eye_rgb' ? hsl(now() * 120, 100, 60) : EYES[id] || '#22e5ff');

  // ---------- drawing helpers ----------
  const DK = '#06080e';
  function headFrame(ctx, robot, q) {
    const n = q[1], h = q[0];
    const ang = Math.atan2(h.y - n.y, h.x - n.x) + Math.PI / 2;
    ctx.translate(h.x, h.y); ctx.rotate(ang);
    const s = robot.scale * (robot.headScale || 1);
    ctx.scale(robot.facing * s, s);
  }
  function torsoFrame(ctx, robot, q) {
    const c = q[2], p = q[3], n = q[1];
    const ang = Math.atan2(p.y - c.y, p.x - c.x) - Math.PI / 2;
    ctx.translate(n.x, n.y); ctx.rotate(ang);
    ctx.scale(robot.facing * robot.scale, robot.scale);
  }
  function poly(ctx, pts, fill, stroke) {
    ctx.beginPath(); ctx.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    ctx.closePath();
    if (stroke) { ctx.lineWidth = 3; ctx.strokeStyle = DK; ctx.stroke(); }
    ctx.fillStyle = fill; ctx.fill();
  }
  function glow(ctx, color, x, y, r, a = 0.6) {
    const g = BR.Fx && BR.Fx.glowSprite(color, 24);
    if (!g) return;
    ctx.globalCompositeOperation = 'lighter'; const old = ctx.globalAlpha; ctx.globalAlpha = old * a;
    ctx.drawImage(g, x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = old; ctx.globalCompositeOperation = 'source-over';
  }

  const HEADS = {
    head_antennas(ctx, r, m, t) { ctx.strokeStyle = DK; ctx.lineWidth = 2.4; for (const sx of [-6, 6]) { const sw = Math.sin(t * 7 + sx) * 2; ctx.beginPath(); ctx.moveTo(sx, -9); ctx.lineTo(sx * 1.4 + sw, -22); ctx.stroke(); ctx.fillStyle = r.color; ctx.beginPath(); ctx.arc(sx * 1.4 + sw, -22, 2.6, 0, 6.283); ctx.fill(); } },
    head_hardhat(ctx) { poly(ctx, [-13, -8, -12, -14, -6, -19, 6, -19, 12, -14, 13, -8, 16, -8, 16, -5, -16, -5, -16, -8], '#f5c542', true); ctx.fillStyle = '#c99a1a'; ctx.fillRect(-2, -19, 4, 11); },
    head_propeller(ctx, r, m, t) { ctx.fillStyle = DK; ctx.beginPath(); ctx.arc(0, -9, 12.5, Math.PI, 0); ctx.fill(); const cols = ['#ff3b5c', '#22e5ff', '#f5c542', '#7dff5a']; for (let i = 0; i < 4; i++) { ctx.fillStyle = cols[i]; ctx.beginPath(); ctx.moveTo(0, -9); ctx.arc(0, -9, 11, Math.PI + i * Math.PI / 4, Math.PI + (i + 1) * Math.PI / 4); ctx.fill(); } ctx.fillStyle = DK; ctx.fillRect(-1, -24, 2, 5); const k = Math.cos(t * 30); ctx.fillStyle = '#d5deec'; ctx.fillRect(-12 * k, -25, 24 * k, 2.4); },
    head_tophat(ctx) { ctx.fillStyle = DK; ctx.fillRect(-15, -12, 30, 5); ctx.fillRect(-10, -32, 20, 22); ctx.fillStyle = '#1c1f28'; ctx.fillRect(-14, -11, 28, 3); ctx.fillRect(-9, -31, 18, 20); ctx.fillStyle = '#ff3b5c'; ctx.fillRect(-9, -16, 18, 3.5); },
    head_smile(ctx, r) { ctx.fillStyle = DK; BR.roundRect(ctx, -9, -5, 18, 10, 3); ctx.fill(); ctx.strokeStyle = BR.eyeFor(r.loadout.eye); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(0, -1, 5, 0.3, Math.PI - 0.3); ctx.stroke(); ctx.fillStyle = ctx.strokeStyle; ctx.fillRect(-5, -3.5, 2.2, 2.2); ctx.fillRect(3, -3.5, 2.2, 2.2); },
    head_cyclops(ctx, r) { ctx.fillStyle = DK; ctx.beginPath(); ctx.arc(2, -1, 7.5, 0, 6.283); ctx.fill(); ctx.fillStyle = '#e8eefc'; ctx.beginPath(); ctx.arc(2, -1, 6, 0, 6.283); ctx.fill(); ctx.fillStyle = BR.eyeFor(r.loadout.eye); ctx.beginPath(); ctx.arc(4, -1, 3, 0, 6.283); ctx.fill(); ctx.fillStyle = DK; ctx.beginPath(); ctx.arc(4.5, -1, 1.4, 0, 6.283); ctx.fill(); },
    head_dish(ctx, r, m, t) { ctx.save(); ctx.translate(-4, -13); ctx.rotate(Math.sin(t * 1.5) * 0.4 - 0.4); ctx.fillStyle = DK; ctx.fillRect(-1.5, -6, 3, 8); ctx.beginPath(); ctx.ellipse(0, -9, 11, 4.5, 0, 0, 6.283); ctx.fill(); ctx.fillStyle = m.light; ctx.beginPath(); ctx.ellipse(0, -9, 9.5, 3.2, 0, 0, 6.283); ctx.fill(); ctx.fillStyle = '#ff3b5c'; ctx.beginPath(); ctx.arc(0, -15, 1.8, 0, 6.283); ctx.fill(); ctx.restore(); },
    head_knight(ctx, r, m) { poly(ctx, [-13, 10, -13, -9, -8, -15, 8, -15, 13, -9, 13, 10, 9, 10, 9, -2, -9, -2, -9, 10], m.light, true); ctx.fillStyle = DK; for (let i = -6; i <= 6; i += 4) ctx.fillRect(i, -1, 1.8, 6); ctx.fillStyle = '#ff3b5c'; ctx.beginPath(); ctx.moveTo(-2, -15); ctx.quadraticCurveTo(-14, -30, -24, -16); ctx.quadraticCurveTo(-12, -22, 2, -14); ctx.fill(); },
    head_mohawk(ctx, r, m, t) { for (let i = 0; i < 6; i++) { const x = -9 + i * 3.6, h = 10 + Math.sin(t * 12 + i) * 2.5 + (i === 2 || i === 3 ? 4 : 0); ctx.fillStyle = i % 2 ? '#ff8a1f' : '#ff3b5c'; ctx.beginPath(); ctx.moveTo(x - 2.4, -9); ctx.lineTo(x, -9 - h); ctx.lineTo(x + 2.4, -9); ctx.fill(); } glow(ctx, '#ff8a1f', 0, -16, 16, 0.4); },
    head_horns(ctx) { for (const sx of [-1, 1]) { ctx.fillStyle = DK; ctx.beginPath(); ctx.moveTo(sx * 9, -7); ctx.quadraticCurveTo(sx * 22, -10, sx * 20, -24); ctx.quadraticCurveTo(sx * 15, -14, sx * 7, -11); ctx.fill(); ctx.fillStyle = '#e8dcc0'; ctx.beginPath(); ctx.moveTo(sx * 9, -8); ctx.quadraticCurveTo(sx * 20, -11, sx * 19, -21); ctx.quadraticCurveTo(sx * 14, -14, sx * 8, -11); ctx.fill(); } },
    head_samurai(ctx, r, m) { poly(ctx, [-16, -6, -12, -14, 12, -14, 16, -6, 18, 2, 12, -4, -12, -4, -18, 2], '#3a2030', true); ctx.fillStyle = '#f5c542'; ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(-10, -30); ctx.lineTo(-2, -16); ctx.lineTo(2, -16); ctx.lineTo(10, -30); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#ff3b5c'; ctx.beginPath(); ctx.arc(0, -15, 2.5, 0, 6.283); ctx.fill(); },
    head_crown(ctx, r, m, t) { glow(ctx, '#f5c542', 0, -16, 22, 0.5); poly(ctx, [-12, -8, -13, -20, -6, -13, 0, -23, 6, -13, 13, -20, 12, -8], '#f5c542', true); ctx.fillStyle = '#ff3b5c'; ctx.beginPath(); ctx.arc(0, -12, 2, 0, 6.283); ctx.fill(); ctx.fillStyle = '#22e5ff'; ctx.beginPath(); ctx.arc(-7, -11, 1.5, 0, 6.283); ctx.arc(7, -11, 1.5, 0, 6.283); ctx.fill(); },
  };
  const BODIES = {
    body_tie: { layer: 'body', draw(ctx) { poly(ctx, [-2.5, 3, 2.5, 3, 1.5, 6, 4, 18, 0, 22, -4, 18, -1.5, 6], '#ff3b5c', true); } },
    body_scarf: { layer: 'body', draw(ctx, r, m, t) { ctx.fillStyle = '#ff3b5c'; ctx.fillRect(-11, 0, 22, 5); const v = BR.P.vel(r.pts[2]).x * r.facing; const fl = BR.clamp(-v / 30, -6, 14); ctx.beginPath(); ctx.moveTo(-10, 1); ctx.quadraticCurveTo(-18 - fl, 4 + Math.sin(t * 14) * 3, -26 - fl, 8 + Math.sin(t * 12) * 4); ctx.lineTo(-24 - fl, 13); ctx.quadraticCurveTo(-16, 8, -10, 5); ctx.fill(); } },
    body_pauldrons: { layer: 'body', draw(ctx, r, m) { for (const sx of [-1, 1]) { ctx.fillStyle = DK; ctx.beginPath(); ctx.ellipse(sx * 12, 3, 8, 6, 0, Math.PI, 0); ctx.fill(); ctx.fillStyle = m.light; ctx.beginPath(); ctx.ellipse(sx * 12, 3, 6.5, 4.6, 0, Math.PI, 0); ctx.fill(); } } },
    body_vest: { layer: 'body', draw(ctx) { ctx.fillStyle = DK; BR.roundRect(ctx, -12, 4, 24, 20, 3); ctx.fill(); ctx.fillStyle = '#3f4a2e'; BR.roundRect(ctx, -10.5, 5.5, 21, 17, 2); ctx.fill(); ctx.fillStyle = '#2b3320'; ctx.fillRect(-8, 9, 6, 5); ctx.fillRect(2, 9, 6, 5); ctx.fillRect(-8, 16, 6, 5); ctx.fillRect(2, 16, 6, 5); } },
    body_spikes: { layer: 'body', draw(ctx) { for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) poly(ctx, [sx * (8 + i * 3), 1 + i * 2, sx * (10 + i * 3), -6 + i * 2, sx * (12 + i * 3), 2 + i * 2], '#c9d3e3', true); } },
    body_heavy: { layer: 'body', draw(ctx, r, m) { ctx.fillStyle = DK; BR.roundRect(ctx, -14, 1, 28, 16, 4); ctx.fill(); ctx.fillStyle = m.dark; BR.roundRect(ctx, -12.5, 2.5, 25, 13, 3); ctx.fill(); ctx.fillStyle = m.light; for (const x of [-9, 9]) { ctx.beginPath(); ctx.arc(x, 6, 1.4, 0, 6.283); ctx.fill(); } ctx.fillStyle = r.color; ctx.fillRect(-6, 9, 12, 2.5); } },
    body_cape: { layer: 'back', draw(ctx, r, m, t) { const v = BR.P.vel(r.pts[2]).x * r.facing; const fl = BR.clamp(-v / 25, -5, 22); ctx.fillStyle = DK; ctx.beginPath(); ctx.moveTo(-10, 2); ctx.lineTo(10, 2); ctx.quadraticCurveTo(4 - fl * 0.5, 22, -6 - fl + Math.sin(t * 8) * 2, 44); ctx.lineTo(-20 - fl + Math.sin(t * 9) * 3, 40); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#7a1f2e'; ctx.beginPath(); ctx.moveTo(-8, 3); ctx.lineTo(8, 3); ctx.quadraticCurveTo(2 - fl * 0.5, 22, -7 - fl + Math.sin(t * 8) * 2, 42); ctx.lineTo(-18 - fl + Math.sin(t * 9) * 3, 38); ctx.closePath(); ctx.fill(); } },
    body_core: { layer: 'body', draw(ctx, r, m, t) { glow(ctx, '#22e5ff', 0, 8, 16, 0.7 + Math.sin(t * 6) * 0.2); ctx.fillStyle = DK; ctx.beginPath(); ctx.arc(0, 8, 6.5, 0, 6.283); ctx.fill(); ctx.fillStyle = '#bff8ff'; ctx.beginPath(); ctx.arc(0, 8, 4, 0, 6.283); ctx.fill(); ctx.strokeStyle = '#22e5ff'; ctx.lineWidth = 1.2; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(0, 8, 5.5, t * 4 + i * 2.1, t * 4 + i * 2.1 + 1); ctx.stroke(); } } },
    body_jetpack: { layer: 'back', draw(ctx, r, m, t) { ctx.fillStyle = DK; BR.roundRect(ctx, -19, 2, 11, 22, 3); ctx.fill(); ctx.fillStyle = '#5a6278'; BR.roundRect(ctx, -17.5, 3.5, 8, 19, 2); ctx.fill(); ctx.fillStyle = '#ff3b5c'; ctx.fillRect(-17.5, 8, 8, 2.5); if (!r.grounded && r.alive) { const h = 10 + Math.random() * 8; glow(ctx, '#ff8a1f', -13.5, 30, 14, 0.9); ctx.fillStyle = '#ffd27a'; ctx.beginPath(); ctx.moveTo(-17, 24); ctx.lineTo(-13.5, 24 + h); ctx.lineTo(-10, 24); ctx.fill(); } } },
    body_wings: { layer: 'back', draw(ctx, r, m, t) { const flap = Math.sin(t * (r.grounded ? 2 : 14)) * 0.25; for (const sx of [-1, 0.6]) { ctx.save(); ctx.translate(-4, 6); ctx.rotate((sx < 0 ? -0.5 : -0.2) + flap); ctx.fillStyle = DK; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-30 * Math.abs(sx), -14); ctx.lineTo(-26 * Math.abs(sx), -4); ctx.lineTo(-30 * Math.abs(sx), 2); ctx.lineTo(-22 * Math.abs(sx), 8); ctx.closePath(); ctx.fill(); ctx.fillStyle = sx < 0 ? '#d5deec' : '#9fb0c8'; ctx.beginPath(); ctx.moveTo(-2, 0); ctx.lineTo(-28 * Math.abs(sx), -12); ctx.lineTo(-24 * Math.abs(sx), -3); ctx.lineTo(-27 * Math.abs(sx), 2); ctx.lineTo(-20 * Math.abs(sx), 6); ctx.closePath(); ctx.fill(); ctx.restore(); } glow(ctx, '#bff8ff', -14, 0, 18, 0.25); } },
  };

  BR.drawCosmetics = (ctx, robot, layer, q) => {
    const L = robot.loadout;
    if (!L) return;
    const m = BR.paintFor(L.paint, robot);
    const t = now() + robot.id;
    if (layer === 'head' && L.head && HEADS[L.head] && !robot.headOff) {
      ctx.save(); headFrame(ctx, robot, q); HEADS[L.head](ctx, robot, m, t); ctx.restore();
    }
    if (L.body && BODIES[L.body]) {
      const b = BODIES[L.body];
      if ((layer === 'back' && b.layer === 'back') || (layer === 'body' && b.layer === 'body')) { ctx.save(); torsoFrame(ctx, robot, q); b.draw(ctx, robot, m, t); ctx.restore(); }
    }
  };

  BR.drawTrail = (ctx, robot) => {
    const id = robot.loadout && robot.loadout.trail;
    if (!id || robot.trail.length < 3) return;
    const tr = robot.trail;
    const t = now();
    if (id === 'trail_neon') {
      ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      for (let i = 1; i < tr.length; i++) { ctx.globalAlpha = (1 - i / tr.length) * 0.7; ctx.strokeStyle = robot.color; ctx.lineWidth = 6 * (1 - i / tr.length) + 1; ctx.beginPath(); ctx.moveTo(tr[i - 1].x, tr[i - 1].y); ctx.lineTo(tr[i].x, tr[i].y); ctx.stroke(); }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      return;
    }
    // emit particles from the trail head while moving fast enough
    const v = BR.P.vel(robot.pts[2]);
    if (Math.hypot(v.x, v.y) < 120 || !BR.Fx || Math.random() > 0.5) return;
    const c = tr[0];
    if (id === 'trail_smoke') BR.Fx.emit('smoke', c.x, c.y + 10, { n: 1, scale: 0.5 });
    else if (id === 'trail_spark') BR.Fx.emit('spark', c.x, c.y, { n: 1, speed: 0.4 });
    else if (id === 'trail_fire') BR.Fx.emit('fire', c.x, c.y + 6, { n: 1, scale: 0.35, speed: 0.2 });
    else if (id === 'trail_stars') BR.Fx.spawn({ kind: 'spark', x: c.x + BR.rand(-8, 8), y: c.y + BR.rand(-8, 8), vx: 0, vy: -20, life: 0.6, size: 2.5, color: BR.pick(['#f5c542', '#ffffff', '#22e5ff']), add: true });
    else if (id === 'trail_bolts' && Math.random() < 0.3) BR.Fx.emit('bolt', c.x, c.y, { n: 1, speed: 0.3 });
  };

  // ---------- dances (override arm/leg targets) ----------
  // signature: (robot, T, t, ax, ay, s, up)
  const set = (T, i, x, y) => { T[i].x = x; T[i].y = y; };
  BR.DANCES = {
    dance_wave(r, T, t, ax, ay, s, up) { const c = T[2]; set(T, 7, c.x + 14 * s * r.facing, c.y - 24 * s + Math.sin(t * 10) * 4); set(T, 6, c.x + 12 * s * r.facing, c.y - 8 * s); set(T, 5, c.x - 4 * s * r.facing, c.y + 18 * s); },
    dance_disco(r, T, t, ax, ay, s) { const c = T[2]; const k = Math.sin(t * 8) > 0 ? 1 : -1; set(T, 7, c.x + 18 * s * k, c.y - 22 * s * (k > 0 ? 1 : -0.6)); set(T, 5, c.x - 14 * s * k, c.y + 16 * s); set(T, 6, c.x + 9 * s * k, c.y - 8 * s); T[0].x += k * 3 * s; T[2].x += k * 2 * s; },
    dance_robot(r, T, t, ax, ay, s) { const c = T[2]; const ph = Math.floor(t * 4) % 4; const ys = [-14, 0, 10, 0][ph]; set(T, 6, c.x + 12 * s, c.y); set(T, 7, c.x + 12 * s, c.y + ys * s); set(T, 4, c.x - 12 * s, c.y); set(T, 5, c.x - 12 * s, c.y - ys * s); T[0].x += (ph % 2 ? 2 : -2) * s; },
    dance_flex(r, T, t, ax, ay, s) { const c = T[2]; const pump = Math.sin(t * 6) * 3 * s; set(T, 6, c.x + 14 * s, c.y - 2 * s); set(T, 7, c.x + 12 * s, c.y - 18 * s - pump); set(T, 4, c.x - 14 * s, c.y - 2 * s); set(T, 5, c.x - 12 * s, c.y - 18 * s - pump); },
    dance_spin(r, T, t, ax, ay, s) { const c = T[2]; const a = t * 9; set(T, 7, c.x + Math.cos(a) * 20 * s, c.y - 6 * s + Math.sin(a) * 6 * s); set(T, 5, c.x - Math.cos(a) * 20 * s, c.y - 6 * s - Math.sin(a) * 6 * s); T[0].x += Math.cos(a) * 3 * s; },
    dance_flip(r, T, t, ax, ay, s) { const c = T[2]; const k = (t * 1.2) % 1; set(T, 7, c.x + 10 * s, c.y - 26 * s); set(T, 5, c.x - 10 * s, c.y - 26 * s); if (k < 0.05 && r.grounded && !r.flipCd) { r.flipCd = true; for (const p of r.pts) BR.P.impulse(p, 0, -700); BR.P.impulse(r.pts[0], 260 * r.facing, 300); BR.P.impulse(r.pts[9], -260 * r.facing, -300); BR.P.impulse(r.pts[11], -260 * r.facing, -300); } if (k > 0.5) r.flipCd = false; },
  };
})(globalThis.BR = globalThis.BR || {});


