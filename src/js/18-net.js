// ---------- net.js ----------
// ===== net: real online play (deterministic lockstep) =====
// Both computers run the whole game themselves at full quality. Only key presses travel:
// every simulation tick needs both players' keys, so each side sends its keys a few ticks ahead
// and both step the exact same simulation from the same random seed. The host picks the mode;
// the friend is always Player 2. Card picks ride along with the keys, so drafts stay in step too.
(function (BR) {
  const PEERJS = 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js';
  const PREFIX = 'bolts-brawl-';
  const KEYS = ['left', 'right', 'up', 'down', 'fire', 'block', 'shove', 'throw', 'emote'];
  const T = (s) => (BR.t ? BR.t(s) : s);

  // ---------- seeded randomness for the simulation only ----------
  const realRandom = Math.random;
  let simRng = null;
  const mulberry = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  let hooked = false;
  function hookRandom() {
    if (hooked) return; hooked = true;
    Math.random = () => (simRng ? simRng() : realRandom());
    // effects and sounds may differ per computer (quality, muted audio): they never touch the shared dice
    const shield = (obj) => { if (!obj) return; for (const k of Object.keys(obj)) { const f = obj[k]; if (typeof f !== 'function' || f.__net) continue; const w = function () { const s = simRng; simRng = null; try { return f.apply(this, arguments); } finally { simRng = s; } }; w.__net = true; obj[k] = w; } };
    shield(BR.Fx); shield(BR.Audio);
  }
  const simOn = () => { simRng = lock && lock.rng; };
  const simOff = () => { simRng = null; };

  const Net = (BR.Net = { role: null, connected: false, peer: null, conn: null, conns: [], myKind: null, el: null, friendLoadout: null, friendLoadouts: {}, rtt: 120 });
  let lock = null;

  // pack a raw key state into one number
  const pack = (r) => KEYS.reduce((n, k, i) => n | (r[k] ? 1 << i : 0), 0);
  const unpack = (n) => { const r = {}; KEYS.forEach((k, i) => { r[k] = !!(n & (1 << i)); }); return r; };
  let origReadRaw = null, origReadPad = null;
  function localRaw() {
    // either half of the keyboard (and pad 1) drives your robot online
    const a = origReadRaw('p1'), b = origReadRaw('p2'), p = origReadPad ? origReadPad(0) : null;
    const r = {}; for (const k of KEYS) r[k] = !!(a[k] || b[k] || (p && p[k])); if (a.space) r.up = true; return r;
  }
  function hookInput() {
    if (origReadRaw) return;
    origReadRaw = BR.readRaw; origReadPad = BR.readPad;
    BR.readRaw = (who, binds) => {
      if (lock && lock.active && /^p[1-4]$/.test(who)) return lock.cur[who] || unpack(0);
      // players 3 and 4 only exist online: after the room closes, your robot keeps your keys
      if (who === 'p3' || who === 'p4') return who === Net.localKind() ? localRaw() : unpack(0);
      return origReadRaw(who, binds);
    };
    BR.readPad = (i) => (lock && lock.active ? null : origReadPad ? origReadPad(i) : null);
  }

  Net.lockActive = () => !!(lock && lock.active);
  Net.localKind = () => (Net.role === 'host' ? 'p1' : Net.myKind || 'p2');
  Net.guestKinds = () => Net.conns.map((g) => g.kind).sort();
  Net.isLocalPart = (p) => !!p && p.kind === Net.localKind();

  // ---------- starting a match on both sides ----------
  // host: decorate the match config and send it; both: seed the dice before the match is built
  Net.prepareStart = (cfg) => {
    if (!Net.connected || !Net.conn) return cfg;
    if (Net.role === 'guest') return cfg._remote ? cfg : null; // only the host starts matches
    const save = BR.save;
    cfg = Object.assign({}, cfg); delete cfg._remote;
    // the daily challenge follows the host's date, so a friend in another time zone plays the same one
    if (cfg.mode === 'daily' && !cfg.daily && BR.dailyFor) cfg.daily = BR.dailyFor(BR.todayStr());
    if (cfg.slots) cfg.slots = cfg.slots.map((s) => (s && s.kind === 'bot' ? Object.assign({ diff: save.settings.botDiff || 'med' }, s) : s));
    const D = Math.max(6, Math.min(30, Math.ceil((Net.rtt / 2 + 40) / (1000 / 120))));
    const out = Object.assign({}, cfg, { _net: true, seed: (realRandom() * 2 ** 31) | 0, delay: D, noReplay: true, liveDraft: true,
      loadouts: { p1: save.equipped[0], p2: Net.friendLoadouts.p2 || Net.friendLoadout || save.equipped[1], p3: Net.friendLoadouts.p3 || null, p4: Net.friendLoadouts.p4 || null },
      netKinds: ['p1'].concat(Net.guestKinds().filter((k) => !cfg.slots || cfg.slots.some((s) => s && s.kind === k))) });
    send({ t: 'start', cfg: out });
    lock = null; // friends' keys for the new match wait in earlyInputs until it is built
    return out;
  };
  Net.beginMatch = (cfg) => {
    if (!cfg || !cfg._net) { lock = null; return; }
    hookRandom(); hookInput();
    const kinds = cfg.netKinds || ['p1', 'p2'];
    lock = { active: false, rng: mulberry(cfg.seed), D: cfg.delay, tick: 0, sent: 0, local: new Map(), remote: {}, kinds, others: kinds.filter((k) => k !== Net.localKind()), drops: {}, oh: new Map(), cur: {}, waitT: 0, hashes: new Map(), desync: false, match: null };
    for (const w of lock.others) lock.remote[w] = new Map();
    for (let k = 0; k < lock.D; k++) { lock.local.set(k, { r: 0 }); for (const w of lock.others) lock.remote[w].set(k, { r: 0 }); }
    lock.sent = lock.D;
    for (const m of earlyInputs.splice(0)) takeInputs(m);
    simOn();
    closeModal();
  };
  Net.matchBuilt = (match) => { simOff(); if (lock) { lock.match = match; lock.active = true; } };
  Net.realRng = (f) => function () { const s = simRng; simRng = null; try { return f.apply(this, arguments); } finally { simRng = s; } };
  Net.endLock = () => { if (lock) lock.active = false; simOff(); stallBanner(false); };
  // run sim ticks only as far as both players' keys are known
  Net.pump = (acc, STEP, update) => {
    let n = 0;
    while (acc >= STEP && n < 12) {
      const T0 = lock.tick;
      while (lock.sent <= T0 + lock.D) { const ent = { r: pack(localRaw()) }; if (pendingPick && lock.sent === T0 + lock.D) { ent.p = pendingPick; pendingPick = null; } lock.local.set(lock.sent, ent); outBuf.push([lock.sent, ent.r, ent.p || 0]); lock.sent++; }
      let ready = true;
      for (const w of lock.others) if (!(lock.drops[w] <= T0) && !lock.remote[w].get(T0)) { ready = false; break; }
      if (!ready) break; // a friend's keys for this tick have not arrived yet
      const loc = lock.local.get(T0), mine = Net.localKind(), ents = { [mine]: loc };
      lock.cur[mine] = unpack(loc.r);
      for (const w of lock.others) { const e = lock.drops[w] <= T0 ? { r: 0 } : lock.remote[w].get(T0); ents[w] = e; lock.cur[w] = unpack(e.r); }
      simOn();
      try {
        // a player who left becomes a bot on the same tick on every computer
        for (const w of lock.kinds) if (lock.drops[w] === T0 && BR.UI && BR.UI.netDropout) BR.UI.netDropout(w);
        // card picks land on the same tick on every computer, in player order
        for (const w of ['p1', 'p2', 'p3', 'p4']) { const e = ents[w]; if (e && e.p && lock.kinds.includes(w) && !(lock.drops[w] <= T0)) applyPick(w, e.p); }
        update(STEP);
      } finally { simOff(); }
      lock.local.delete(T0 - 2); for (const w of lock.others) lock.remote[w].delete(T0 - 2);
      lock.tick++; acc -= STEP; n++;
      if (lock.tick % 240 === 0) checksum();
      const m = lock.match;
      if (m && (m.finished || m.state === 'matchEnd')) { lock.active = false; break; }
    }
    flush();
    if (acc >= STEP && lock.active && n < 12) { lock.waitT += 1 / 60; if (lock.waitT > 1.2) stallBanner(true); return Math.min(acc, STEP * 4); }
    lock.waitT = 0; stallBanner(false);
    if (n >= 12) acc = 0;
    return acc;
  };
  let pendingPick = null;
  Net.queuePick = (id) => { pendingPick = id; };
  function applyPick(kind, id) {
    const m = lock && lock.match; if (!m || !m.impl) return;
    const p = m.parts.find((q) => q.kind === kind); if (!p) return;
    if (BR.UI && BR.UI.netChoose) BR.UI.netChoose(p.slot, id); else if (m.impl.choose) m.impl.choose(p.slot, id);
  }
  function checksum() {
    const m = lock.match; if (!m || !m.world) return;
    let h = lock.tick;
    for (const r of m.world.robots) { h = (h * 31 + Math.round((r.hp || 0) * 10)) | 0; for (const q of r.pts || []) h = (h * 31 + Math.round(q.x * 8) * 7 + Math.round(q.y * 8)) | 0; }
    h = (h * 31 + (m.world.projectiles ? m.world.projectiles.length : 0)) | 0;
    lock.hashes.set(lock.tick, h); lock.hashes.delete(lock.tick - 4800); send({ t: 'h', k: lock.tick, h });
    const o = lock.oh.get(lock.tick); if (o) { for (const x of o) compare(lock.tick, h, x); lock.oh.delete(lock.tick); }
  }
  Net.desynced = () => !!(lock && lock.desync);
  function compare(k, a, b) { if (a !== b && !lock.desync) { lock.desync = true; console.warn('[net] desync at tick', k); toast(T('Out of sync — finish this match and start a new one')); } }

  // ---------- transport ----------
  const outBuf = [];
  const earlyInputs = [];
  function flush() { if (outBuf.length) send({ t: 'in', w: Net.localKind(), a: outBuf.splice(0) }); }
  function sendTo(c, m) { try { if (c && c.open) c.send(m); } catch (e) { /* dropped */ } }
  function send(m, except) { if (Net.role === 'host') { for (const g of Net.conns) if (g.conn !== except) sendTo(g.conn, m); } else sendTo(Net.conn, m); }
  function takeInputs(m) { const mp = lock.remote[m.w || 'p1']; if (!mp) return; for (const [k, r, p] of m.a) mp.set(k, p ? { r, p } : { r }); }
  // host: a friend left mid-match -> everybody turns their robot into a bot on the same tick
  function hostDrop(kind) {
    if (!lock || !lock.active || !lock.kinds.includes(kind) || lock.drops[kind] !== undefined) return;
    let at = lock.tick; const mp = lock.remote[kind]; if (mp) for (const k of mp.keys()) if (k + 1 > at) at = k + 1;
    lock.drops[kind] = at; send({ t: 'drop', k: kind, at });
  }
  function onData(m, g) {
    if (!m || typeof m !== 'object') return;
    if (m.t === 'in') {
      if (g) { m.w = g.kind; send(m, g.conn); } // pass a friend's keys on to the other friends
      if (lock) takeInputs(m); else if (earlyInputs.length < 2000) earlyInputs.push(m); return;
    }
    if (m.t === 'h') { if (!lock) return; const mine = lock.hashes.get(m.k); if (mine !== undefined) compare(m.k, mine, m.h); else { const a = lock.oh.get(m.k) || []; a.push(m.h); lock.oh.set(m.k, a); } return; }
    if (m.t === 'ping') { sendTo(g ? g.conn : Net.conn, { t: 'pong', s: m.s }); return; }
    if (m.t === 'pong') { const r = performance.now() - m.s; if (g) { g.rtt = g.rtt * 0.6 + r * 0.4; Net.rtt = Math.max(...Net.conns.map((x) => x.rtt)); } else Net.rtt = Net.rtt * 0.6 + r * 0.4; return; }
    if (m.t === 'hello') { if (g) Net.friendLoadouts[g.kind] = m.lo || null; Net.friendLoadout = Net.friendLoadouts.p2 || m.lo || null; return; }
    if (m.t === 'you' && !g) { if (/^p[2-4]$/.test(m.k)) Net.myKind = m.k; badge(); return; }
    if (m.t === 'drop' && !g) { if (lock && /^p[1-4]$/.test(m.k)) lock.drops[m.k] = m.at | 0; return; }
    if (m.t === 'menu' && g && Net.conns.length > 1) { if (lock && lock.active && lock.match && !lock.match.finished) hostDrop(g.kind); toast(T('A friend went back to the menu')); return; }
    if (m.t === 'start' && Net.role === 'guest') { lock = null; earlyInputs.length = 0; closeModal(); if (BR.UI && BR.UI.netStart) BR.UI.netStart(m.cfg); return; }
    if (m.t === 'menu') { if (lock) lock.active = false; stallBanner(false); if (BR.UI && BR.UI.netMenu) BR.UI.netMenu(); if (Net.role === 'guest') setTimeout(() => guestWaiting(true), 400); else toast(T('Your friend went back to the menu')); return; }
    if (m.t === 'chat') { if ((m.i | 0) !== m.i) return; const w = g ? g.kind : /^p[1-4]$/.test(m.w) ? m.w : 'p1'; if (g) { m.w = w; send(m, g.conn); } showChat(w, m.i, false); return; }
    if (m.t === 'full') { status(T('That game already has a friend in it.'), true); }
  }
  Net.leftMatch = () => { if (lock) lock.active = false; stallBanner(false); if (Net.connected) send({ t: 'menu' }); };
  function guestGone(g) {
    const i = Net.conns.indexOf(g); if (i < 0) return;
    Net.conns.splice(i, 1); Net.conn = Net.conns.length ? Net.conns[0].conn : null; delete Net.friendLoadouts[g.kind];
    const mid = !!(lock && lock.active && lock.match && !lock.match.finished && lock.kinds.includes(g.kind));
    if (!Net.conns.length) {
      Net.connected = false; if (lock) lock.active = false; simOff(); stallBanner(false); badge();
      if (mid && BR.UI && BR.UI.netDropout && BR.UI.netDropout(g.kind)) { closeModal(); return; }
      toast(T('Your friend left the game')); return;
    }
    badge();
    if (mid) { hostDrop(g.kind); toast(T('A friend dropped out: a bot took over their robot')); } else toast(T('A friend left the game'));
  }
  function wire(conn, g) {
    let alive = true, lastIn = performance.now(); conn.on('close', () => { alive = false; });
    if (g) { conn.on('data', (m) => { lastIn = performance.now(); onData(m, g); }); conn.on('close', () => guestGone(g)); }
    else { Net.conn = conn; conn.on('data', (m) => { lastIn = performance.now(); onData(m, null); }); }
    if (!g) conn.on('close', () => { const was = Net.connected; const mid = !!(lock && lock.active && lock.match && !lock.match.finished); Net.connected = false; Net.conn = null; if (lock) lock.active = false; simOff(); stallBanner(false); badge(); if (was && mid && BR.UI && BR.UI.netDropout) { const others = (lock && lock.kinds || ['p1', 'p2']).filter((k) => k !== Net.localKind()); let ok = false; for (const k of others) ok = BR.UI.netDropout(k) || ok; if (ok) { closeModal(); return; } } if (was) toast(Net.role === 'host' ? T('Your friend left the game') : T('The host ended the game')); if (Net.role === 'guest') closeModal(); });
    // a closed tab or lost network is not always reported: silence counts as leaving (sooner mid-match)
    const pinger = setInterval(() => {
      if (!alive) { clearInterval(pinger); return; }
      if (conn.open && performance.now() - lastIn > (lock && lock.active ? 9000 : 75000)) { alive = false; clearInterval(pinger); try { conn.close(); } catch (e) { /* gone */ } if (g ? Net.conns.includes(g) : Net.conn === conn) try { conn.emit('close'); } catch (e) { /* gone */ } return; }
      sendTo(conn, { t: 'ping', s: performance.now() });
    }, 1000);
    for (let i = 0; i < 4; i++) setTimeout(() => sendTo(conn, { t: 'ping', s: performance.now() }), 150 * i);
  }

  let libP = null;
  function lib() {
    if (window.Peer) return Promise.resolve(window.Peer);
    if (!libP) libP = new Promise((ok, no) => { const s = document.createElement('script'); s.src = PEERJS; s.onload = () => (window.Peer ? ok(window.Peer) : no(new Error('no Peer'))); s.onerror = () => { libP = null; no(new Error('load')); }; document.head.appendChild(s); });
    return libP;
  }
  const code5 = () => { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < 5; i++) s += A[Math.floor(realRandom() * A.length)]; return s; };

  // ---------- UI ----------
  function panel(html, sticky) {
    closeModal();
    const el = document.createElement('div'); el.className = 'net-modal';
    el.innerHTML = '<div class="net-card">' + (sticky ? '' : '<button class="net-x" aria-label="Close">✕</button>') + '<div class="net-body"></div></div>';
    el.querySelector('.net-body').innerHTML = html;
    const x = el.querySelector('.net-x'); if (x) x.addEventListener('click', () => { closeModal(); if (!Net.connected) stop(); });
    el.addEventListener('keydown', (e) => e.stopPropagation());
    document.body.appendChild(el); Net.el = el; return el;
  }
  function closeModal() { if (Net.el) { Net.el.remove(); Net.el = null; } }
  function status(txt, bad) { const s = Net.el && Net.el.querySelector('.net-status'); if (s) { s.textContent = txt; s.classList.toggle('bad', !!bad); } }
  function stop() {
    try { if (Net.peer) Net.peer.destroy(); } catch (e) { /* gone */ }
    unlistRoom(); Net.hostCode = null; Net.conns = []; Net.myKind = null; Net.friendLoadouts = {};
    Net.peer = Net.conn = null; Net.connected = false; Net.role = null; if (lock) lock.active = false;
    badge(); stallBanner(false);
  }
  Net.stop = stop;
  function badge() {
    let b = document.querySelector('.net-badge');
    if (!Net.connected) { if (b) b.remove(); chatMenu(false); return; }
    if (!b) {
      b = document.createElement('div'); b.className = 'net-badge'; b.innerHTML = '<span class="lbl"></span><button class="chat-b" title="Quick chat">💬</button>'; document.body.appendChild(b);
      b.querySelector('.lbl').addEventListener('click', () => Net.open());
      b.querySelector('.chat-b').addEventListener('click', (e) => { e.stopPropagation(); chatMenu(!document.querySelector('.net-chat')); });
    }
    const n = Net.conns.length, lk = Net.localKind();
    b.querySelector('.lbl').textContent = '🌐 ' + (Net.role === 'host' ? (n > 1 ? T('Friends online:') + ' ' + n : T('Friend online — Player 2')) : T(lk === 'p2' ? 'Online — you are Player 2' : lk === 'p3' ? 'Online — you are Player 3' : 'Online — you are Player 4'));
  }
  function stallBanner(on) {
    let b = document.querySelector('.net-stall');
    if (!on) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('div'); b.className = 'net-stall'; b.textContent = '⏳ ' + T('Waiting for your friend…'); document.body.appendChild(b); }
  }
  // ---------- quick chat (44) ----------
  const CHAT = (BR.CHAT = ['GG!', 'Nice shot!', 'Oops!', 'Rematch?', 'Wait for me!', "Let's go!"]);
  function chatMenu(on) {
    let m = document.querySelector('.net-chat');
    if (!on) { if (m) m.remove(); return; }
    if (m) return;
    m = document.createElement('div'); m.className = 'net-chat'; m.setAttribute('data-no-i18n', '');
    CHAT.forEach((c, i) => { const b = document.createElement('button'); b.textContent = T(c); b.addEventListener('click', () => { Net.chat(i); chatMenu(false); }); m.appendChild(b); });
    document.body.appendChild(m);
  }
  let chatAt = 0;
  Net.chat = (i) => {
    if (!Net.connected || !(i >= 0 && i < CHAT.length)) return;
    const now = performance.now(); if (now - chatAt < 1200) return; chatAt = now;
    send({ t: 'chat', i, w: Net.localKind() }); showChat(Net.localKind(), i, true);
  };
  function showChat(kind, i, mine) {
    const txt = T(CHAT[i]);
    const m = lock && lock.active && lock.match;
    const p = m && m.parts && m.parts.find((q) => q.kind === kind);
    const r = p && m.world && m.world.robots.find((q) => q.slot === p.slot && q.alive);
    if (r) { r.chatTxt = txt; r.chatUntil = performance.now() + 3000; }
    if (!mine && !r) toast('💬 ' + T('Friend') + ': ' + txt);
    if (!mine && BR.Audio && BR.Audio.sfx) try { BR.Audio.sfx('ui_click'); } catch (e) { /* no audio */ }
  }

  // ---------- game server: public rooms + friends (Netlify functions, only on the website) ----------
  const API = BR.SERVER !== null && /^https?:$/.test(location.protocol) ? BR.SERVER + '/api' : null;
  const S = () => (BR.save && BR.save.settings) || {};
  const saveS = () => { try { BR.writeSave(BR.save); } catch (e) { /* storage off */ } };
  const api = async (p, opt) => { const r = await fetch(API + p, opt); if (!r.ok) throw new Error('http ' + r.status); return r.json(); };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const nick = () => (S().nick || '').trim() || 'Player';
  let pubTimer = null, pubOn = false;
  function listRoom() {
    if (!API || !pubOn || !Net.hostCode || Net.conns.length >= 3 || Net.role !== 'host') return;
    api('/rooms', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code: Net.hostCode, host: nick(), mode: 'any', players: 1 + Net.conns.length, max: 4 }) }).catch(() => {});
  }
  function unlistRoom() {
    if (pubTimer) { clearInterval(pubTimer); pubTimer = null; }
    if (API && pubOn && Net.hostCode) { try { fetch(API + '/rooms?code=' + Net.hostCode, { method: 'DELETE', keepalive: true }).catch(() => {}); } catch (e) { /* offline */ } }
    pubOn = false;
  }
  function setPublic(on) { if (!API) return; if (on) { pubOn = true; listRoom(); if (!pubTimer) pubTimer = setInterval(listRoom, 20000); } else unlistRoom(); }
  async function fillRooms(box) {
    if (!API) { box.innerHTML = '<div class="net-empty">' + esc(T('Friends and public games work in the online version of the game.')) + '</div>'; return; }
    box.innerHTML = '<div class="net-empty">' + esc(T('Loading…')) + '</div>';
    let rooms = [];
    try { rooms = (await api('/rooms')).rooms || []; } catch (e) { box.innerHTML = '<div class="net-empty">' + esc(T('Could not reach the online service. Check your internet.')) + '</div>'; return; }
    rooms = rooms.filter((r) => r.players < r.max && r.code !== Net.hostCode);
    if (!rooms.length) { box.innerHTML = '<div class="net-empty">' + esc(T('No public games right now. Host one!')) + '</div>'; return; }
    box.innerHTML = '';
    for (const r of rooms.slice(0, 12)) {
      const it = document.createElement('div'); it.className = 'net-item'; it.setAttribute('data-no-i18n', '');
      it.innerHTML = '<span class="dot on"></span><span class="nm">' + esc(r.host) + ' <small>' + esc(r.code) + '</small></span><button class="net-btn join">🎮 ' + esc(T('Join')) + '</button>';
      it.querySelector('button').addEventListener('click', () => join(r.code));
      box.appendChild(it);
    }
  }
  // presence: friends see you online (opt-in), and the room you host
  const friendCode = () => { const s = S(); if (!s.friendCode) { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let c = ''; for (let i = 0; i < 7; i++) c += A[Math.floor(realRandom() * A.length)]; s.friendCode = c; saveS(); } return s.friendCode; };
  function beat() {
    if (!API || !S().presence || document.hidden) return;
    api('/presence', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code: friendCode(), name: nick(), room: Net.role === 'host' && Net.conns.length < 3 ? Net.hostCode : null, level: (BR.save && BR.save.level) || 1 }) }).catch(() => {});
  }
  if (API) { setInterval(beat, 45000); setTimeout(beat, 4000); }
  Net.friends = () => {
    const s = S(); if (!Array.isArray(s.friends)) s.friends = [];
    const el = panel(`<h2>👥 ${T('Friends')}</h2>
      <p class="net-p">${T('Your friend code')}: <b class="net-fc" data-no-i18n>${esc(friendCode())}</b> <button class="net-btn copy fcopy">📋</button></p>
      <div class="net-row"><input class="net-name" maxlength="16" placeholder="${T('Your name')}" autocomplete="off" spellcheck="false"></div>
      <label class="net-chk"><input type="checkbox" class="net-pres"> ${T('Show me online to my friends')}</label>
      <div class="net-row"><input class="net-code fadd" maxlength="8" placeholder="${T('FRIEND CODE')}" autocomplete="off" spellcheck="false"><button class="net-btn join add">➕ ${T('Add')}</button></div>
      <div class="net-list flist"></div>
      <div class="net-status"></div>
      <div class="net-row"><button class="net-btn fback">↩ ${T('Back')}</button></div>`);
    const nm = el.querySelector('.net-name'); nm.value = s.nick || '';
    nm.addEventListener('change', () => { s.nick = nm.value.replace(/[<>]/g, '').trim().slice(0, 16); saveS(); beat(); });
    const pr = el.querySelector('.net-pres'); pr.checked = !!s.presence;
    pr.addEventListener('change', () => { s.presence = pr.checked; saveS(); beat(); });
    el.querySelector('.fcopy').addEventListener('click', () => { try { navigator.clipboard.writeText(friendCode()).then(() => status(T('Copied!'))); } catch (e) { /* no clipboard */ } });
    const inp = el.querySelector('.fadd');
    inp.addEventListener('input', () => { inp.value = inp.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); });
    const addF = () => { const c = inp.value.trim(); if (!/^[A-Z0-9]{6,8}$/.test(c) || c === friendCode()) { status(T('That friend code is not valid'), true); return; } if (!s.friends.includes(c)) s.friends.push(c); s.friends = s.friends.slice(-50); saveS(); inp.value = ''; status(T('Friend added')); refresh(); };
    el.querySelector('.add').addEventListener('click', addF);
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') addF(); });
    el.querySelector('.fback').addEventListener('click', () => Net.open());
    const box = el.querySelector('.flist');
    async function refresh() {
      if (!el.isConnected) return;
      if (!API) { box.innerHTML = '<div class="net-empty">' + esc(T('Friends and public games work in the online version of the game.')) + '</div>'; return; }
      if (!s.friends.length) { box.innerHTML = '<div class="net-empty">' + esc(T('No friends yet. Share your code and add theirs.')) + '</div>'; return; }
      let info = {};
      try { info = (await api('/presence?codes=' + s.friends.join(','))).friends || {}; } catch (e) { status(T('Could not reach the online service. Check your internet.'), true); }
      if (!el.isConnected) return;
      box.innerHTML = '';
      const list = s.friends.slice().sort((a, b) => (info[b] && info[b].online ? 1 : 0) - (info[a] && info[a].online ? 1 : 0));
      for (const c of list) {
        const f = info[c], on = !!(f && f.online);
        const it = document.createElement('div'); it.className = 'net-item'; it.setAttribute('data-no-i18n', '');
        it.innerHTML = '<span class="dot' + (on ? ' on' : '') + '"></span><span class="nm">' + esc(f ? f.name : c) + ' <small>' + esc(c) + (f && f.level ? ' · ' + esc(T('Level')) + ' ' + (f.level | 0) : '') + ' · ' + esc(T(on ? (f.room ? 'Hosting a room' : 'Online now') : 'Offline')) + '</small></span>' +
          (on && f.room ? '<button class="net-btn join">🎮 ' + esc(T('Join')) + '</button>' : '') + '<button class="rm" title="' + esc(T('Remove')) + '">✕</button>';
        const jb = it.querySelector('.join'); if (jb) jb.addEventListener('click', () => join(f.room));
        it.querySelector('.rm').addEventListener('click', () => { s.friends = s.friends.filter((x) => x !== c); saveS(); refresh(); });
        box.appendChild(it);
      }
    }
    refresh();
    const iv = setInterval(() => { if (!el.isConnected) clearInterval(iv); else refresh(); }, 15000);
  };

  function toast(msg) { const t = document.createElement('div'); t.className = 'net-toast'; t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 4500); }

  Net.open = () => {
    if (Net.connected) {
      const el = panel(`<h2>🌐 ${T('Online')}</h2><p class="net-p">${Net.role === 'host' ? (Net.conns.length > 1 ? T('Friends online:') + ' ' + Net.conns.length + ' / 3' : T('Your friend is connected as Player 2.')) : T('You are connected. The host picks the mode.')}</p><button class="net-btn end">${T('End online game')}</button>`);
      el.querySelector('.end').addEventListener('click', () => { stop(); closeModal(); });
      return;
    }
    const el = panel(`<h2>${T('Play online')}</h2>
      <p class="net-p">${T('Each of you plays the game on your own device at full quality. One hosts and picks the mode, the other joins with the code.')}</p>
      <div class="net-row"><button class="net-btn host">🖥️ ${T('Host a game')}</button></div>
      <div class="net-or">${T('or')}</div>
      <div class="net-row"><input class="net-code" maxlength="5" placeholder="${T('CODE')}" autocomplete="off" spellcheck="false"><button class="net-btn join">🎮 ${T('Join')}</button></div>
      <div class="net-status"></div>
      <div class="net-row"><button class="net-btn copy friends">👥 ${T('Friends')}</button></div>
      <div class="net-pub"><b>${T('Public games')} <button class="net-x rf" style="position:static;width:auto;height:auto;font-size:14px;padding:0 6px">↻</button></b><div class="net-list rooms"></div></div>`);
    el.querySelector('.friends').addEventListener('click', () => Net.friends());
    const rbox = el.querySelector('.rooms'); fillRooms(rbox); el.querySelector('.rf').addEventListener('click', () => fillRooms(rbox));
    const riv = setInterval(() => { if (!el.isConnected) clearInterval(riv); else fillRooms(rbox); }, 12000);
    const inp = el.querySelector('.net-code');
    inp.addEventListener('input', () => { inp.value = inp.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); });
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') join(inp.value); });
    el.querySelector('.host').addEventListener('click', host);
    el.querySelector('.join').addEventListener('click', () => join(inp.value));
    setTimeout(() => inp.focus(), 50);
  };

  async function host() {
    status(T('Connecting…'));
    let Peer; try { Peer = await lib(); } catch (e) { status(T('Could not reach the online service. Check your internet.'), true); return; }
    const code = code5(); Net.hostCode = code;
    const peer = new Peer(PREFIX + code, { debug: 0 }); Net.peer = peer; Net.role = 'host';
    peer.on('open', () => {
      const el = panel(`<h2>${T('Your room code')}</h2><div class="net-big">${code}</div>
        <p class="net-p">${T('Send this code to your friend. They open the game, press Play online, type the code and press Join.')}</p>
        <div class="net-row"><button class="net-btn link">🔗 ${T('Copy invite link')}</button><button class="net-btn copy">📋 ${T('Copy code')}</button></div>${API ? `<label class="net-chk"><input type="checkbox" class="pub"> ${T('List my room in public games')}</label>` : ''}<div class="net-status">${T('Waiting for your friend…')}</div>`);
      const pc = el.querySelector('.pub'); if (pc) { pc.checked = pubOn; pc.addEventListener('change', () => setPublic(pc.checked)); }
      beat();
      el.querySelector('.copy').addEventListener('click', () => { try { navigator.clipboard.writeText(code).then(() => status(T('Copied!'))); } catch (e) { /* no clipboard */ } });
      const url = location.origin + location.pathname + '?join=' + code;
      el.querySelector('.link').addEventListener('click', () => { try { if (navigator.share && /Mobi|Android/i.test(navigator.userAgent)) navigator.share({ title: 'BOLTS', url }).catch(() => {}); else navigator.clipboard.writeText(url).then(() => status(T('Link copied! Send it to your friend.'))); } catch (e) { /* no clipboard */ } });
    });
    peer.on('error', (e) => { if (e && e.type === 'unavailable-id') { stop(); host(); } else status(T('Connection problem: ') + (e && e.type || 'error'), true); });
    peer.on('connection', (conn) => {
      const used = Net.conns.map((x) => x.kind), kind = ['p2', 'p3', 'p4'].find((k) => !used.includes(k));
      if (!kind) { conn.on('open', () => { conn.send({ t: 'full' }); setTimeout(() => conn.close(), 300); }); return; }
      const g = { conn, kind, rtt: 120 };
      wire(conn, g);
      conn.on('open', () => {
        if (Net.conns.some((x) => x.kind === kind)) { conn.send({ t: 'full' }); setTimeout(() => conn.close(), 300); return; }
        Net.conns.push(g); Net.conn = Net.conns[0].conn; Net.connected = true; sendTo(conn, { t: 'you', k: kind }); badge();
        if (pubOn && Net.conns.length >= 3) { const keep = Net.hostCode; unlistRoom(); Net.hostCode = keep; }
        if (lock && lock.active) { toast('✅ ' + T('A friend joined: they play from the next match')); return; }
        const el = panel(`<h2>✅ ${T(Net.conns.length > 1 ? 'Another friend is in!' : 'Your friend is in!')}</h2>
          <p class="net-p">${T(Net.conns.length > 1 ? 'Press PLAY and pick a mode: every friend gets a robot in the roster. Up to 3 friends can join this room.' : 'Press PLAY and pick a mode: your friend is Player 2 in the roster and the match starts on both screens. You play with W A S D + F G H (or the arrows).')}</p>
          <button class="net-btn ok">${T("Let's go")}</button>`);
        el.querySelector('.ok').addEventListener('click', closeModal);
      });
    });
  }

  async function join(code) {
    code = String(code || '').toUpperCase().trim();
    if (code.length !== 5) { status(T('Type the 5-letter code from your friend.'), true); return; }
    status(T('Connecting…'));
    let Peer; try { Peer = await lib(); } catch (e) { status(T('Could not reach the online service. Check your internet.'), true); return; }
    const peer = new Peer({ debug: 0 }); Net.peer = peer; Net.role = 'guest';
    let opened = false;
    const fail = setTimeout(() => { if (!opened) { status(T('No game found with that code. Check it and try again.'), true); stop(); } }, 12000);
    peer.on('error', (e) => { clearTimeout(fail); status(e && e.type === 'peer-unavailable' ? T('No game found with that code. Check it and try again.') : T('Connection problem: ') + (e && e.type || 'error'), true); stop(); });
    peer.on('open', () => {
      const conn = peer.connect(PREFIX + code, { reliable: true, serialization: 'json' });
      wire(conn);
      conn.on('open', () => {
        opened = true; clearTimeout(fail); Net.connected = true; badge();
        send({ t: 'hello', lo: BR.save && BR.save.equipped[0] });
        guestWaiting(true);
      });
    });
  }
  function guestWaiting(on) {
    if (!on) { closeModal(); return; }
    const el = panel(`<h2>✅ ${T('Connected!')}</h2><div class="net-spin"></div><p class="net-p">${T('Your friend is picking the mode. The match starts on its own. Controls: W A S D + F G H (or the arrows).')}</p><button class="net-btn end">${T('Leave')}</button>`, true);
    el.querySelector('.end').addEventListener('click', () => { stop(); closeModal(); });
  }
  Net.guestWaiting = () => { if (Net.connected && Net.role === 'guest') guestWaiting(true); };
  // invite link: opening the game with ?join=CODE joins that room straight away
  Net.autoJoin = () => {
    let c = null; try { c = new URLSearchParams(location.search).get('join'); } catch (e) { /* no url */ }
    if (!c || !/^[A-Z0-9]{5}$/i.test(c)) return false;
    try { history.replaceState(null, '', location.pathname); } catch (e) { /* file url */ }
    Net.open(); const inp = Net.el && Net.el.querySelector('.net-code'); if (inp) inp.value = c.toUpperCase();
    join(c); return true;
  };
})(globalThis.BR = globalThis.BR || {});


