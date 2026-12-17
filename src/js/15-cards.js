// ---------- cards.js ----------
// ===== cards: "Arsenal" mode — draft 1 of 5 upgrade cards each round, one evolving weapon =====
(function (BR) {
  // every stat a card can touch; robots and their Core Blaster are built from this
  BR.baseLoadoutStats = () => ({
    dmg: 20, rate: 3.2, speed: 2100, spread: 0.03, pellets: 1, ammo: 6, reload: 1.3, bounces: 0, explode: 0, pierce: 0,
    homing: 0, size: 1, gravity: 0, kick: 300, freeze: 0, burn: 0, lifesteal: 0, shrapnel: 0,
    maxHp: 120, speedMul: 1, extraJumps: 0, jumpMul: 1, scale: 1, blockDur: 1, blockCd: 1, mirror: false,
    shove: 1, shoveCd: 1, secondWind: 0, regen: 0,
    chain: 0, ghost: false, blink: 0, split: 0, vortex: 0, execute: 0, recoil: 1,
  });

  const C = (id, icon, name, pros, cons, apply, max) => ({ id, icon, name, pros, cons, apply, max: max || 9 });
  BR.CARDS = [
    C('overclock', '⚡', 'Overclock', ['+60% fire rate'], ['-20% damage'], (s) => { s.rate *= 1.6; s.dmg *= 0.8; }),
    C('slug', '🔨', 'Heavy Slug', ['+80% damage'], ['-35% fire rate', 'Slower bullets'], (s) => { s.dmg *= 1.8; s.rate *= 0.65; s.speed *= 0.85; }),
    C('scatter', '🌟', 'Scatter Shot', ['+2 bullets per shot'], ['-35% damage', 'Wider spread'], (s) => { s.pellets += 2; s.spread += 0.16; s.dmg *= 0.65; }),
    C('ricochet', '🎱', 'Ricochet Rounds', ['Bullets bounce off walls twice'], ['-10% damage'], (s) => { s.bounces += 2; s.dmg *= 0.9; }),
    C('boomtips', '💥', 'Boom Tips', ['Bullets explode on impact'], ['+0.4s reload'], (s) => { s.explode += 45; s.reload += 0.4; }),
    C('bigmag', '📦', 'Big Magazine', ['+4 bullets per magazine'], ['+0.3s reload'], (s) => { s.ammo += 4; s.reload += 0.3; }),
    C('quickhands', '🤲', 'Quick Hands', ['Reload twice as fast'], [], (s) => { s.reload *= 0.5; }),
    C('leech', '🧛', 'Leech Core', ['Heal 35% of damage dealt'], ['-15% max health'], (s) => { s.lifesteal += 0.35; s.maxHp *= 0.85; }),
    C('titan', '🛡️', 'Titan Frame', ['+60 max health'], ['Bigger body', '-10% speed'], (s) => { s.maxHp += 60; s.scale *= 1.25; s.speedMul *= 0.9; }),
    C('feather', '🪶', 'Featherweight', ['+25% speed', '+1 air jump'], ['-20 max health'], (s) => { s.speedMul *= 1.25; s.extraJumps += 1; s.maxHp -= 20; }),
    C('frost', '❄️', 'Frost Coating', ['Hits freeze for 0.5s'], ['-15% damage'], (s) => { s.freeze += 0.5; s.dmg *= 0.85; }),
    C('thermite', '🔥', 'Thermite', ['Hits set robots on fire'], ['-10% fire rate'], (s) => { s.burn += 5; s.rate *= 0.9; }),
    C('seeker', '🎯', 'Seeker Chip', ['Bullets curve toward enemies'], ['-20% bullet speed'], (s) => { s.homing += 1; s.speed *= 0.8; }),
    C('rail', '➰', 'Rail Velocity', ['+80% bullet speed', 'Bullets pierce one robot'], ['+0.2s reload'], (s) => { s.speed *= 1.8; s.pierce += 1; s.reload += 0.2; }),
    C('orbs', '🔮', 'Slow Orbs', ['Huge bullets', '+50% damage'], ['-50% bullet speed'], (s) => { s.size *= 2.5; s.dmg *= 1.5; s.speed *= 0.5; }),
    C('arc', '🌈', 'Arc Shot', ['+40% damage'], ['Bullets fall with gravity'], (s) => { s.gravity += 900; s.dmg *= 1.4; }),
    C('battery', '🔋', 'Shield Battery', ['Blocks last twice as long', 'Faster block cooldown'], [], (s) => { s.blockDur *= 2; s.blockCd *= 0.6; }),
    C('mirror', '🪞', 'Mirror Plate', ['Every block reflects bullets'], ['Slower block cooldown'], (s) => { s.mirror = true; s.blockCd *= 1.3; }, 1),
    C('ram', '🐏', 'Battering Ram', ['Shove twice as hard', 'Shove twice as often'], [], (s) => { s.shove *= 2; s.shoveCd *= 0.5; }),
    C('secondwind', '💚', 'Second Wind', ['Come back once per round at 40% health'], ['-15 max health'], (s) => { s.secondWind += 1; s.maxHp -= 15; }, 2),
    C('regen', '➕', 'Regenerator', ['Heal 6 health per second out of combat'], ['-10 max health'], (s) => { s.regen += 6; s.maxHp -= 10; }),
    C('glass', '🍷', 'Glass Cannon', ['Double damage'], ['Half max health'], (s) => { s.dmg *= 2; s.maxHp *= 0.5; }),
    C('knockout', '🥊', 'Knockout Rounds', ['Hits knock robots 2.5x further'], ['-15% fire rate'], (s) => { s.kick *= 2.5; s.rate *= 0.85; }),
    C('shrapnel', '🧨', 'Shrapnel', ['Hits burst into 3 fragments'], ['-1 bullet per magazine'], (s) => { s.shrapnel += 3; s.ammo -= 1; }),
    C('jetboots', '🚀', 'Jet Boots', ['+2 air jumps'], ['-15% jump height'], (s) => { s.extraJumps += 2; s.jumpMul *= 0.85; }),
    C('chain', '🌩️', 'Chain Lightning', ['Hits zap the nearest other enemy'], ['-15% damage'], (s) => { s.chain += 1; s.dmg *= 0.85; }, 3),
    C('ghost', '👻', 'Ghost Rounds', ['Bullets fly through walls'], ['-25% damage'], (s) => { s.ghost = true; s.dmg *= 0.75; }, 1),
    C('blink', '🌀', 'Blink Shield', ['Blocking teleports you where you aim'], ['Slower block cooldown'], (s) => { s.blink += 150; s.blockCd *= 1.25; }, 2),
    C('split', '🔱', 'Splitter', ['Bullets split when they bounce', '+1 bounce'], ['-15% damage'], (s) => { s.split += 1; s.bounces += 1; s.dmg *= 0.85; }, 2),
    C('vortex', '🌪️', 'Vortex Rounds', ['Hits suck nearby robots in'], ['-10% fire rate'], (s) => { s.vortex += 1; s.rate *= 0.9; }, 2),
    C('execute', '☠️', 'Executioner', ['Triple damage to robots under 30% health'], ['-10% damage'], (s) => { s.execute += 1; s.dmg *= 0.9; }, 1),
    C('recoil', '🦘', 'Rocket Recoil', ['Shots blast you backwards: fly by shooting down'], ['-1 bullet per magazine'], (s) => { s.recoil *= 3.2; s.ammo -= 1; }, 2),
    C('battlerifle', '🎖️', 'Battle Rifle', ['+40% damage', '+25% bullet speed'], ['-25% fire rate'], (s) => { s.dmg *= 1.4; s.speed *= 1.25; s.rate *= 0.75; }),
    C('boltaction', '🔭', 'Bolt Action', ['+120% damage', 'Bullets pierce one robot'], ['-55% fire rate', '-2 bullets per magazine'], (s) => { s.dmg *= 2.2; s.pierce += 1; s.rate *= 0.45; s.ammo -= 2; }, 2),
    C('pump', '🦆', 'Pump Action', ['+4 bullets per shot'], ['-50% damage', 'Wider spread', '+0.3s reload'], (s) => { s.pellets += 4; s.dmg *= 0.5; s.spread += 0.2; s.reload += 0.3; }, 2),
  ];
  BR.CARD_BY_ID = {};
  for (const c of BR.CARDS) BR.CARD_BY_ID[c.id] = c;

  BR.statsFromCards = (ids) => {
    const s = BR.baseLoadoutStats();
    for (const id of ids) if (BR.CARD_BY_ID[id]) BR.CARD_BY_ID[id].apply(s);
    s.maxHp = Math.max(20, s.maxHp);
    s.ammo = Math.max(1, Math.round(s.ammo));
    s.reload = Math.max(0.25, s.reload);
    s.rate = Math.min(14, s.rate);
    return s;
  };

  BR.drawOffer = (owned, rng = Math.random, n = 5) => {
    const count = (id) => owned.filter((x) => x === id).length;
    const pool = BR.shuffle(BR.CARDS.filter((c) => count(c.id) < c.max), rng);
    return pool.slice(0, n);
  };

  // How strong a build is, the way a player would size it up: damage you actually land per second,
  // times how long you stay alive, plus the extras (knockback matters: most deaths are ring-outs).
  // Everything multiplies, so a card that fixes your weak side beats one that piles onto a strong side.
  BR.buildPower = (s, style) => {
    style = style || {};
    const cycle = s.ammo / Math.max(0.5, s.rate) + s.reload;           // seconds per magazine
    const shots = s.ammo / cycle;                                        // sustained shots per second
    let acc = 1 / (1 + s.spread * 3 * (s.pellets > 1 ? 0.5 : 1));      // tight spread lands more
    if (s.speed < 1300) acc *= 0.75 + 0.25 * (s.speed / 1300);           // slow bullets get dodged
    if (s.gravity) acc *= 0.82;                                          // arcs are harder to aim
    acc *= 1 + Math.min(1, s.homing) * 0.3 + Math.min(2, s.size - 1) * 0.08;
    if (s.ghost) acc *= 1.15;
    const perHit = (s.dmg * s.pellets * acc) * (1 + s.chain * 0.35 + s.execute * 0.25) + s.explode * 0.45 + s.burn * 3 + s.shrapnel * 5 + s.pierce * 4 + s.bounces * 2.5 + s.split * 6;
    const dps = shots * perHit * (1 + s.freeze * 0.6);
    const push = 1 + Math.min(2, (s.kick / 300 - 1) * 0.22) + (s.shove - 1) * 0.12 + (1 / s.shoveCd - 1) * 0.06 + s.vortex * 0.12;
    let hp = s.maxHp * (1 + s.secondWind * 0.4) + s.regen * 6 + Math.min(s.lifesteal * dps * 4, s.maxHp * 0.8);
    hp *= 1 / Math.pow(s.scale, 0.6);                                    // a bigger body is easier to hit
    const move = 1 + (s.speedMul - 1) * 0.8 + s.extraJumps * 0.09 + (s.jumpMul - 1) * 0.3 + (s.blink ? 0.1 : 0) + (s.recoil > 1 ? 0.06 : 0);
    const guard = 1 + (s.blockDur - 1) * 0.12 + (1 / s.blockCd - 1) * 0.1 + (s.mirror ? 0.15 : 0);
    const off = dps * push * (style.offense || 1), def = hp * move * guard * (style.defense || 1);
    return Math.pow(off, 0.55) * Math.pow(def, 0.45) * (1 + (style.mobility || 0) * (move - 1));
  };
  // what each bot personality leans towards when two cards are close
  BR.CARD_STYLE = {
    rusher: { offense: 1, defense: 1.05, mobility: 0.6, like: { ram: 0.12, titan: 0.06, feather: 0.06, scatter: 0.06, knockout: 0.05, vortex: 0.08, blink: 0.06 } },
    sniper: { offense: 1.05, defense: 1, mobility: 0.2, like: { rail: 0.12, slug: 0.08, seeker: 0.04, glass: 0.05, ghost: 0.08, execute: 0.07 } },
    showoff: { offense: 1.05, defense: 0.95, mobility: 0.4, like: { orbs: 0.1, ricochet: 0.08, boomtips: 0.08, jetboots: 0.06, mirror: 0.06, split: 0.1, recoil: 0.1, chain: 0.06 } },
    tactician: { offense: 1, defense: 1, mobility: 0.3, like: {} },
  };

  // ---------- the Core Blaster: a single weapon shaped by the cards ----------
  const coreDraw = (ctx, w) => {
    const s = w && w.def && w.def.cardStats ? w.def.cardStats : null;
    const big = s ? Math.min(1.6, 1 + (s.size - 1) * 0.15 + s.pellets * 0.06) : 1;
    ctx.save(); ctx.scale(big, big);
    ctx.fillStyle = '#0a0d14'; BR.roundRect(ctx, -3, -4.5, 22, 9, 2.5); ctx.fill();
    const g = ctx.createLinearGradient(0, -4, 0, 4); g.addColorStop(0, '#8be9ff'); g.addColorStop(0.5, '#2b3f63'); g.addColorStop(1, '#0a0d14');
    ctx.fillStyle = g; BR.roundRect(ctx, -2, -3.5, 20, 7, 2); ctx.fill();
    ctx.fillStyle = '#0a0d14'; ctx.fillRect(18, -2.2, 9, 3.4);
    ctx.fillStyle = '#9fb0c8'; ctx.fillRect(18, -1.6, 8, 2.2);
    ctx.fillStyle = '#0a0d14'; ctx.fillRect(-1, 2, 5, 7); ctx.fillStyle = '#3a4357'; ctx.fillRect(0, 2, 3, 6);
    const reloading = w && w.reloadT > 0;
    const col = reloading ? '#ff8a1f' : '#22e5ff';
    const gl = BR.Fx && BR.Fx.glowSprite(col, 12);
    if (gl) { ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(gl, 4, -6, 12, 12); ctx.globalCompositeOperation = 'source-over'; }
    ctx.fillStyle = col; ctx.fillRect(3, -1.2, 10 * (reloading ? 1 - w.reloadT / w.def.reload : (w ? w.ammo / w.def.ammo : 1)), 2.4);
    ctx.restore();
  };

  function coreFire(r, world, w) {
    const def = w.def, s = def.cardStats;
    const m = r.muzzle();
    const n = s.pellets;
    for (let i = 0; i < n; i++) {
      const a = r.aim + (n > 1 ? (i / (n - 1) - 0.5) * s.spread * 2 : 0) + (Math.random() - 0.5) * s.spread * (n > 1 ? 0.4 : 1);
      const p = BR.spawnProj(world, 'bullet', m.x, m.y, Math.cos(a) * s.speed, Math.sin(a) * s.speed, { owner: r, dmg: s.dmg, kick: s.kick, def, bounces: s.bounces + (world.mods.bounceBullets ? 3 : 0) });
      p.card = s;
      p.r = 3 * s.size;
      if (s.gravity) p.g = s.gravity;
      if (s.pierce) p.pierceLeft = s.pierce;
      if (s.homing) p.seek = s.homing;
      p.life = 1.6 / Math.max(0.4, s.speed / 2100);
    }
    const F = BR.Fx;
    if (F) { F.emit('flash', m.x, m.y, { size: 18 + s.size * 6, life: 0.06, color: '#bff8ff' }); F.emit('spark', m.x, m.y, { n: 2 + n, angle: r.aim, spread: 0.35, speed: 0.8, color: '#9fe8ff' }); F.shake(0.04 + s.dmg / 900); }
    const k = (40 + s.dmg * 1.5) * (world.mods.recoilMul || 1) * (s.recoil || 1);
    for (const p of r.pts) BR.P.impulse(p, -Math.cos(r.aim) * k * 0.8, -Math.sin(r.aim) * k * 0.8);
    if (BR.Audio) BR.Audio.sfx(s.dmg > 35 ? 'shot_heavy' : 'shot_pistol', { x: m.x, pitch: s.size > 1.5 ? 0.7 : 1 });
  }

  BR.makeCoreDef = (s) => ({
    id: 'core', name: 'Core Blaster', cls: 'pistol', ammo: s.ammo, rate: s.rate, auto: false, dmg: s.dmg, speed: s.speed, spread: s.spread,
    pellets: s.pellets, recoil: 0, kick: s.kick, len: 26, twoHand: false, proj: 'bullet', sfx: 'shot_pistol', shell: true,
    reload: s.reload, noThrow: true, cardStats: s, draw: coreDraw, fire: coreFire, weight: 0,
  });

  BR.applyCardStats = (r, s) => {
    r.cardStats = s;
    r.maxHp = Math.round(s.maxHp); r.hp = r.maxHp;
    if (Math.abs(s.scale - 1) > 0.001) { r.baseScale = s.scale; r.setScale(s.scale); }
    r.speedMul = s.speedMul; r.extraJumps = s.extraJumps; r.jumpMul = s.jumpMul;
    r.blockDurMul = s.blockDur; r.blockCdMul = s.blockCd; r.mirror = s.mirror;
    r.shoveMul = s.shove; r.shoveCdMul = s.shoveCd; r.secondWind = s.secondWind; r.regen = s.regen; r.blink = s.blink;
    const def = BR.makeCoreDef(s);
    r.weapon = { def, ammo: def.ammo, cd: 0.2, heat: 0, spin: 0, spinA: 0, charge: 0, kickT: 0, burst: 0, burstT: 0, alt: 0, over: false, reloadT: 0 };
  };

  // ---------- the mode ----------
  BR.Modes = BR.Modes || {};
  // Scoring: +2 per kill, +5 for the round win, +1 per 10 s alive. First to (rounds x 10) points wins.
  // Draft: everyone picks from ONE shared set of cards — a card someone takes is gone for everybody after.
  // Round 1: a random picking order. Later rounds: the top scorer takes nothing; the rest pick from the
  // lowest score up, so the player just behind the leader picks last.
  BR.ARSENAL_POINTS = { kill: 2, win: 5, aliveSec: 10 };
  BR.Modes.cards = class {
    constructor(m) {
      this.m = m;
      this.offers = {};
      this.pool = []; this.board = []; this.takenBy = {};
      this.queue = []; this.order = [];
      this.aliveT = {};
      this.botTurn = null; this.wait = 0;
      // with a human watching, bot picks play out one at a time on the draft screen
      this.live = !!(m.cfg && m.cfg.liveDraft) && m.parts.some((p) => p.human);
      this.winPoints = BR.ARSENAL_POINTS.win;
      m.winsTarget = (m.cfg && m.cfg.winsTarget || 5) * 10;
      for (const p of m.parts) p.cards = [];
    }
    key(p) { return this.m.teams ? p.team : p.slot; }
    // who sits this draft out: the single highest scorer (on a tie for top, the one who won the last round)
    leaderKey() {
      const m = this.m;
      if (m.round <= 1) return null;
      const keys = [...new Set(m.parts.map((p) => this.key(p)))];
      const sc = (k) => m.scores[k] || 0;
      const top = Math.max(...keys.map(sc));
      const tops = keys.filter((k) => sc(k) === top);
      if (tops.length === 1 && tops.length < keys.length) return tops[0];
      return tops.includes(m.lastWinner) && tops.length < keys.length ? m.lastWinner : null;
    }
    setupRound(world) {
      world.noCrates = true; world.crates = [];
      this.offers = {}; this.aliveT = {}; this.botTurn = null; this.wait = 0;
      const m = this.m, lead = this.leaderKey();
      const drafters = m.parts.filter((p) => lead === null || this.key(p) !== lead);
      const tie = new Map(drafters.map((p) => [p, Math.random()]));
      drafters.sort((x, y) => (m.scores[this.key(x)] || 0) - (m.scores[this.key(y)] || 0) || tie.get(x) - tie.get(y));
      this.queue = drafters;
      this.order = drafters.slice();
      this.sitOut = lead;
      this.pool = BR.drawOffer([], Math.random, Math.min(BR.CARDS.length, drafters.length + 4));
      this.board = this.pool.slice(); this.takenBy = {};
      for (const r of world.robots) if (r.part) BR.applyCardStats(r, BR.statsFromCards(r.part.cards));
      this.advance();
    }
    allowedFor(p) { return this.pool.filter((c) => p.cards.filter((x) => x === c.id).length < c.max); }
    // run picks until it is a human's turn, a bot's turn on the live screen, or nobody is left
    advance() {
      while (this.queue.length) {
        const p = this.queue[0];
        const allowed = this.allowedFor(p);
        if (!allowed.length) { this.queue.shift(); continue; }
        if (p.human) {
          this.offers = { [p.slot]: allowed };
          this.m.state = 'draft';
          this.m.emit('draft', { slots: [p.slot], order: this.queue.map((q) => q.slot) });
          return;
        }
        if (this.live) {
          // a person reads the cards first: 2.2-4.5 s, and the choice is made up front so the screen can lean towards it
          this.offers = {}; this.botTurn = p; this.botChoice = this.botPick(allowed, p).id; this.wait = this.skip ? 0.15 : 1.0 + Math.random() * 0.9; this.waitMax = this.wait;
          this.m.state = 'draft';
          this.m.emit('draft', { slots: [], bot: p.slot, order: this.queue.map((q) => q.slot) });
          return;
        }
        this.take(p, this.botPick(allowed, p).id);
      }
      this.offers = {}; this.botTurn = null; this.skip = false;
      if (this.m.state === 'draft') { this.m.state = 'countdown'; this.m.timer = 2.6; this.m.emit('draftDone', {}); }
    }
    take(p, id) {
      p.cards.push(id);
      this.pool = this.pool.filter((c) => c.id !== id);
      this.takenBy[id] = p.slot;
      this.queue.shift();
      const r = this.m.world.robots.find((q) => q.part === p);
      if (r) BR.applyCardStats(r, BR.statsFromCards(p.cards));
      this.m.emit('drafted', { slot: p.slot, id });
    }
    // the bot weighs each card against what it already has and takes the one that helps it most
    botPick(offer, p) {
      if (!p) { let best = offer[0], bs = -1; for (const c of offer) { const sc = Math.random() + (c.cons.length ? 0 : 0.35); if (sc > bs) { bs = sc; best = c; } } return best; }
      const r = this.m.world && this.m.world.robots.find((q) => q.part === p);
      const pers = (r && r.brain && r.brain.pers) || 'tactician';
      const style = BR.CARD_STYLE[pers] || BR.CARD_STYLE.tactician;
      const diff = p.diff === 'easy' ? 0.25 : p.diff === 'hard' ? 0.03 : 0.1; // easier bots misjudge more
      const now = BR.buildPower(BR.statsFromCards(p.cards), style);
      let best = offer[0], bs = -1e9;
      for (const c of offer) {
        const gain = BR.buildPower(BR.statsFromCards(p.cards.concat(c.id)), style) / now - 1;
        const sc = gain + (style.like[c.id] || 0) + (Math.random() - 0.5) * diff;
        if (sc > bs) { bs = sc; best = c; }
      }
      return best;
    }
    // offline only: the player is done picking and wants the bots to hurry
    skipBots() { this.skip = true; if (this.botTurn && this.wait > 0.15) this.wait = 0.15; else if (!this.botTurn && this.wait > 0.1) this.wait = 0.1; }
    choose(slot, id) {
      const offer = this.offers[slot];
      if (!offer || !offer.some((c) => c.id === id) || !this.queue.length || this.queue[0].slot !== slot) return false;
      if (!this.pool.some((c) => c.id === id)) this.pool.push(offer.find((c) => c.id === id)); // tests may inject a card
      this.offers = {};
      this.take(this.queue[0], id);
      if (this.live) { this.botTurn = null; this.wait = this.skip ? 0.1 : 0.45; } else this.advance();
      return true;
    }
    step(dt, world) {
      if (this.m.state === 'draft' && this.wait > 0) {
        this.wait -= dt;
        if (this.wait <= 0) {
          this.wait = 0;
          if (this.botTurn) { const p = this.botTurn, al = this.allowedFor(p); this.botTurn = null; const id = al.some((c) => c.id === this.botChoice) ? this.botChoice : this.botPick(al, p).id; this.botChoice = null; this.take(p, id); this.wait = this.skip ? 0.1 : 0.45; }
          else this.advance();
        }
        return;
      }
      if (this.m.state !== 'fight') return;
      for (const r of world.robots) if (r.alive && r.part) { const k = this.key(r.part); this.aliveT[k] = (this.aliveT[k] || 0) + dt; }
    }
    onDeath(rb, killer) {
      if (!killer || killer === rb || !killer.part || (this.m.teams && killer.team === rb.team)) return;
      const k = this.key(killer.part);
      this.m.scores[k] = (this.m.scores[k] || 0) + BR.ARSENAL_POINTS.kill;
    }
    // called by the match when a round is scored, before checking for a champion
    onRoundEnd() {
      for (const k in this.aliveT) this.m.scores[k] = (this.m.scores[k] || 0) + Math.floor(this.aliveT[k] / BR.ARSENAL_POINTS.aliveSec + 1e-6);
      this.aliveT = {};
    }
  };
})(globalThis.BR = globalThis.BR || {});


