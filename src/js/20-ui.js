// ---------- ui.js ----------
// ===== ui: premium Arabic menus, lobby, settings slam, garage/shop, HUD, flow =====
(function (BR) {
  const UI = (BR.UI = BR.UI || {});
  UI.fitViewport = (w, h) => {
    const s = Math.max(0.05, Math.min(w / 1280, h / 720));
    return { scale: s, offX: (w - 1280 * s) / 2, offY: (h - 720 * s) / 2 };
  };
  if (typeof document === 'undefined') return;

  const F = (n) => BR.fmt(n);
  const sfx = (n, o) => BR.Audio && BR.Audio.sfx(n, o || {});
  function h(tag, cls, html, attrs) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html !== undefined && html !== null) e.innerHTML = html;
    if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  }
  const rivets = (e) => { for (const [t, l] of [['12px', '12px'], ['12px', 'calc(100% - 18px)'], ['calc(100% - 18px)', '12px']]) { const r = h('i', 'rivet'); r.style.top = t; r.style.left = l; e.appendChild(r); } return e; };
  const coinHtml = (n) => `<span class="coin-ico"></span><span>${F(n)}</span>`;

  let G, root, save;
  let current = null;
  let attract = null;

  // ---------- buttons with sound ----------
  function btn(label, icon, cls, onClick, sub) {
    const b = h('button', 'btn cut ' + (cls || ''), `<span class="ico">${icon || ''}</span><span>${label}</span>${sub ? `<span class="sub">${sub}</span>` : ''}`);
    b.addEventListener('mouseenter', () => sfx('ui_hover', { vol: 0.6 }));
    b.addEventListener('click', (e) => { e.stopPropagation(); sfx('ui_click'); onClick && onClick(); });
    return b;
  }

  // ---------- owner credits ----------
  const OWNER = { ar: 'عبد الملك خالد السعيد', en: 'Abdulmalik Khalid Alsaeed', year: 2026 };
  function ownerCopy() { return BR.lang === 'ar' ? '© ' + F(OWNER.year) + ' ' + OWNER.ar + '. جميع الحقوق محفوظة.' : '© ' + OWNER.year + ' ' + OWNER.en + '. All rights reserved.'; }
  function openCredits() {
    const ar = BR.lang === 'ar';
    const layer = h('div', 'screen');
    layer.style.zIndex = 10;
    layer.appendChild(h('div', 'screen-bg'));
    const p = rivets(h('div', 'credits-panel cut'));
    p.setAttribute('data-no-i18n', '');
    p.appendChild(h('div', 'tag', 'BOLTS // CREDITS'));
    p.appendChild(h('h1', '', ar ? 'الحقوق' : 'Credits'));
    p.appendChild(h('div', 'role', ar ? 'فكرة وتصميم وتطوير اللعبة' : 'Game idea, design & development'));
    const who = h('div', 'who'); who.textContent = ar ? OWNER.ar : OWNER.en; p.appendChild(who);
    const cp = h('div', 'copy'); cp.textContent = ownerCopy(); p.appendChild(cp);
    p.appendChild(h('div', 'note', ar ? 'لا يجوز نسخ اللعبة أو إعادة نشرها أو بيعها بدون إذن من صاحبها.' : 'This game may not be copied, republished or sold without the owner’s permission.'));
    const close = btn(ar ? 'تم' : 'Done', '✓', 'small close-c', () => { p.classList.add('out'); sfx('whoosh'); setTimeout(() => layer.remove(), 330); });
    p.appendChild(close);
    layer.appendChild(p);
    layer.addEventListener('click', (e) => { if (e.target === layer.firstChild) close.click(); });
    document.getElementById('ui').appendChild(layer);
    sfx('ui_open');
  }
  UI.openCredits = openCredits;

  // ---------- player account: username + password, progress kept on the game server ----------
  const ACC_KEY = 'baraghi.account.v1';
  const ACC_API = BR.SERVER !== null && /^https?:$/.test(location.protocol) ? BR.SERVER + '/api/account/' : null;
  const USER_RE = /^[A-Za-z0-9_ء-ي٠-٩]{3,16}$/;
  let acct = null;
  try { const a = JSON.parse(localStorage.getItem(ACC_KEY) || 'null'); if (a && a.user && /^[a-f0-9]{64}$/.test(a.token)) acct = a; } catch (e) { /* storage off */ }
  const setAcct = (a) => { acct = a; try { if (a) localStorage.setItem(ACC_KEY, JSON.stringify(a)); else localStorage.removeItem(ACC_KEY); } catch (e) { /* storage off */ } };
  // The password never leaves this device: the server gets a key made from it with scrypt (N 16384, r 8, p 1, 64 bytes).
  // These numbers must stay as they are, or nobody can log in to an account made before the change.
  BR.passwordKey = async (pass, saltHex) => {
    const N = 16384, R = 32 * 8; // R = 32-bit words in one block
    const pk = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveBits']);
    const stretch = (salt, bytes) => crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 1 }, pk, bytes * 8);
    let X = new Uint32Array(await stretch(new TextEncoder().encode(saltHex), R * 4)), Y = new Uint32Array(R);
    const V = new Uint32Array(N * R), s = new Uint32Array(16), x = new Uint32Array(16);
    const q = (a, b, c, d) => { let t = x[a] + x[d]; x[b] ^= (t << 7) | (t >>> 25); t = x[b] + x[a]; x[c] ^= (t << 9) | (t >>> 23); t = x[c] + x[b]; x[d] ^= (t << 13) | (t >>> 19); t = x[d] + x[c]; x[a] ^= (t << 18) | (t >>> 14); };
    const mix = () => {
      s.set(X.subarray(R - 16));
      for (let i = 0; i < R / 16; i++) {
        for (let j = 0; j < 16; j++) s[j] ^= X[i * 16 + j];
        x.set(s);
        for (let n = 0; n < 4; n++) { q(0, 4, 8, 12); q(5, 9, 13, 1); q(10, 14, 2, 6); q(15, 3, 7, 11); q(0, 1, 2, 3); q(5, 6, 7, 4); q(10, 11, 8, 9); q(15, 12, 13, 14); }
        for (let j = 0; j < 16; j++) s[j] += x[j];
        Y.set(s, ((i >> 1) + (i & 1) * (R / 32)) * 16);
      }
      const t = X; X = Y; Y = t;
    };
    for (let i = 0; i < N; i++) { V.set(X, i * R); mix(); }
    for (let i = 0; i < N; i++) { const o = (X[R - 16] & (N - 1)) * R; for (let j = 0; j < R; j++) X[j] ^= V[o + j]; mix(); }
    return Array.from(new Uint8Array(await stretch(X, 64)), (b) => b.toString(16).padStart(2, '0')).join('');
  };
  const accPost = (path, data) => fetch(ACC_API + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) });
  const accFetch = (path, opt) => fetch(ACC_API + path, Object.assign({}, opt, { headers: Object.assign({ 'content-type': 'application/json' }, acct ? { authorization: 'Bearer ' + acct.token } : {}, (opt && opt.headers) || {}) }));
  const rawWrite = BR.writeSave;
  let syncT = null, dirty = false;
  // every save on this device also goes to the account (a few seconds later)
  BR.writeSave = (sv, st) => {
    if (st === undefined && acct && sv && typeof sv === 'object') { sv._t = Date.now(); dirty = true; if (syncT) clearTimeout(syncT); syncT = setTimeout(pushSave, 3000); }
    return rawWrite(sv, st);
  };
  async function pushSave(keepalive) {
    if (syncT) { clearTimeout(syncT); syncT = null; }
    if (!acct || !ACC_API || !BR.save) return true;
    const body = JSON.stringify(BR.save);
    try {
      const r = await accFetch('save', { method: 'PUT', body, keepalive: !!keepalive && body.length < 60000 });
      if (r.status === 401) { setAcct(null); UI.toast(BR.lang === 'ar' ? 'انتهت جلستك، سجّل دخولك من جديد' : 'Session ended, please log in again'); return false; }
      if (r.ok) dirty = false;
      return r.ok;
    } catch (e) { return false; }
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden && dirty) pushSave(true); });
  // replace this device's progress with the account's, then restart the game
  function loadAccountSave(data) {
    const fresh = BR.loadSave({ getItem: () => JSON.stringify(data) });
    fresh.settings.nick = acct.user;
    rawWrite(fresh);
    setTimeout(() => location.reload(), 700);
  }
  // on start: if the account has newer progress (played on another device), take it
  async function accountOnStart() {
    if (!acct || !ACC_API) return;
    try {
      const r = await accFetch('save');
      if (r.status === 401) { setAcct(null); if (current && currentBuild === titleScreen && !match) show(titleScreen); return; }
      if (!r.ok) return;
      const j = await r.json();
      if (j.save && Array.isArray(j.save.owned) && (j.save._t || 0) > (save._t || 0)) { UI.toast(BR.lang === 'ar' ? 'جبت تقدمك من حسابك' : 'Loaded your account progress'); loadAccountSave(j.save); }
      else if (!j.save || (save._t || 0) > (j.save._t || 0)) pushSave();
    } catch (e) { /* offline: keep playing on this device */ }
  }
  function openAccount() {
    const ar = BR.lang === 'ar';
    const L = (a, e) => (ar ? a : e);
    const layer = h('div', 'screen');
    layer.style.zIndex = 10;
    layer.appendChild(h('div', 'screen-bg'));
    const p = rivets(h('div', 'acc-panel cut'));
    p.setAttribute('data-no-i18n', '');
    p.appendChild(h('div', 'tag', 'BOLTS // ACCOUNT'));
    const closeP = () => { p.classList.add('out'); sfx('whoosh'); setTimeout(() => { layer.remove(); if (currentBuild === titleScreen && !match) show(titleScreen); }, 330); };
    const msg = h('div', 'acc-msg');
    const say = (t, bad) => { msg.textContent = t; msg.classList.toggle('bad', !!bad); };
    if (!ACC_API) {
      p.appendChild(h('h1', '', L('الحساب', 'Account')));
      p.appendChild(h('div', 'acc-p', BR.SERVER === null ? L('تسجيل الدخول موقّف مؤقتاً في هذا الموقع. تقدمك وفلوسك ينحفظون على هذا الجهاز.', 'Login is off on this site for now. Your progress and coins are saved on this device.') : L('الحسابات تشتغل في نسخة اللعبة اللي على الموقع.', 'Accounts work in the website version of the game.')));
    } else if (acct) {
      p.appendChild(h('h1', '', L('حسابك', 'Your account')));
      const who = h('div', 'acc-who'); who.textContent = '👤 ' + acct.user; p.appendChild(who);
      p.appendChild(h('div', 'acc-coins', L('فلوسك: ', 'Coins: ') + F(save.coins || 0) + ' • ' + L('المستوى ', 'Level ') + F(save.level || 1)));
      p.appendChild(h('div', 'acc-p', L('تقدمك وفلوسك تنحفظ في حسابك تلقائي. ادخل بنفس الاسم وكلمة المرور من أي جهاز وتلقى كل شي.', 'Your progress and coins save to your account automatically. Log in with the same name and password on any device.')));
      const row = h('div', 'acc-row');
      row.appendChild(btn(L('احفظ الحين', 'Save now'), '☁️', 'small', async () => { say(L('جاري الحفظ…', 'Saving…')); say((await pushSave()) ? L('انحفظ في حسابك ✓', 'Saved to your account ✓') : L('ما قدرت أحفظ، تأكد من النت', 'Could not save, check your internet'), !acct); }));
      row.appendChild(btn(L('تسجيل خروج', 'Log out'), '🚪', 'small danger', async () => {
        say(L('جاري الحفظ قبل الخروج…', 'Saving before logging out…'));
        if (!(await pushSave())) { say(L('ما قدرت أحفظ، تأكد من النت قبل لا تطلع', 'Could not save, check your internet first'), true); return; }
        try { await accFetch('logout', { method: 'POST' }); } catch (e) { /* offline */ }
        setAcct(null);
        rawWrite(BR.defaultSave());
        location.reload();
      }));
      p.appendChild(row);
    } else {
      p.appendChild(h('h1', '', L('تسجيل الدخول', 'Log in')));
      p.appendChild(h('div', 'acc-p', L('بس اسم مستخدم وكلمة مرور. اسم المستخدم ما يتكرر، وتقدمك وفلوسك تنحفظ فيه.', 'Just a username and password. Usernames are unique, and your progress and coins are saved to it.')));
      const lu = h('label', '', L('اسم المستخدم', 'Username')); p.appendChild(lu);
      const iu = document.createElement('input'); iu.maxLength = 16; iu.autocomplete = 'username'; iu.spellcheck = false; p.appendChild(iu);
      const lp = h('label', '', L('كلمة المرور', 'Password')); p.appendChild(lp);
      const ip = document.createElement('input'); ip.type = 'password'; ip.maxLength = 64; ip.autocomplete = 'current-password'; p.appendChild(ip);
      for (const i of [iu, ip]) { i.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') doLogin(); }); i.addEventListener('keyup', (e) => e.stopPropagation()); }
      let busy = false;
      const check = () => {
        const u = iu.value.trim(), pw = ip.value;
        if (!USER_RE.test(u)) { say(L('اسم المستخدم من ٣ إلى ١٦ حرف أو رقم أو _ بدون مسافات', 'Username: 3 to 16 letters, numbers or _ with no spaces'), true); return null; }
        if (pw.length < 4) { say(L('كلمة المرور لازم ٤ خانات أو أكثر', 'Password must be at least 4 characters'), true); return null; }
        return { user: u, pass: pw };
      };
      async function doLogin() {
        const c = check(); if (!c || busy) return; busy = true; say(L('جاري الدخول…', 'Logging in…'));
        try {
          let r = await accPost('salt', { user: c.user });
          let j = await r.json().catch(() => ({}));
          if (r.ok) { r = await accPost('login', { user: c.user, key: await BR.passwordKey(c.pass, j.salt) }); j = await r.json().catch(() => ({})); }
          if (j.error === 'slow down') say(L('طلبات كثيرة، انتظر دقيقة وجرب', 'Too many requests, wait a minute and try again'), true);
          else if (r.status === 429) say(L('محاولات كثيرة غلط، جرب بعد ربع ساعة', 'Too many wrong tries, wait 15 minutes'), true);
          else if (r.status === 401) say(L('اسم المستخدم أو كلمة المرور غلط', 'Wrong username or password'), true);
          else if (!r.ok) say(L('السيرفر فيه مشكلة، جرب بعد شوي', 'The server has a problem, try again soon'), true);
          else {
            setAcct({ user: j.user, token: j.token });
            if (j.save && Array.isArray(j.save.owned)) { say(L('هلا ' + j.user + '! جاري تحميل تقدمك…', 'Hi ' + j.user + '! Loading your progress…')); loadAccountSave(j.save); return; }
            save.settings.nick = j.user; BR.writeSave(save); await pushSave();
            say(L('هلا ' + j.user + '! دخلت ✓', 'Hi ' + j.user + '! You are in ✓')); setTimeout(closeP, 900);
          }
        } catch (e) { say(L('ما قدرت أوصل للسيرفر، تأكد من النت', 'Could not reach the server, check your internet'), true); }
        busy = false;
      }
      async function doRegister() {
        const c = check(); if (!c || busy) return; busy = true; say(L('جاري إنشاء الحساب…', 'Creating your account…'));
        try {
          save.settings.nick = c.user; save._t = Date.now(); rawWrite(save);
          const salt = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
          const r = await accPost('register', { user: c.user, salt, key: await BR.passwordKey(c.pass, salt), save });
          const j = await r.json().catch(() => ({}));
          if (j.error === 'slow down') say(L('طلبات كثيرة، انتظر دقيقة وجرب', 'Too many requests, wait a minute and try again'), true);
          else if (r.status === 409) say(L('اسم المستخدم هذا مأخوذ، اختر اسم ثاني', 'That username is taken, pick another'), true);
          else if (!r.ok) say(L('ما قدرت أسوي الحساب، جرب مرة ثانية', 'Could not create the account, try again'), true);
          else { setAcct({ user: j.user, token: j.token }); say(L('تم! حسابك ' + j.user + ' جاهز ✓', 'Done! Your account ' + j.user + ' is ready ✓')); setTimeout(closeP, 1100); }
        } catch (e) { say(L('ما قدرت أوصل للسيرفر، تأكد من النت', 'Could not reach the server, check your internet'), true); }
        busy = false;
      }
      const row = h('div', 'acc-row');
      row.appendChild(btn(L('دخول', 'Log in'), '🔑', 'small primary', doLogin));
      row.appendChild(btn(L('حساب جديد', 'New account'), '✨', 'small', doRegister));
      p.appendChild(row);
      p.appendChild(h('div', 'acc-p', L('احفظ كلمة المرور زين، ما فيه طريقة لاسترجاعها.', 'Keep your password safe, it cannot be recovered.')));
      setTimeout(() => iu.focus(), 650);
    }
    p.appendChild(msg);
    const close = btn(L('رجوع', 'Back'), '↩', 'small', closeP);
    const crow = h('div', 'acc-row'); crow.appendChild(close); p.appendChild(crow);
    layer.appendChild(p);
    layer.addEventListener('click', (e) => { if (e.target === layer.firstChild) closeP(); });
    document.getElementById('ui').appendChild(layer);
    sfx('ui_open');
  }
  UI.openAccount = openAccount;

  // ---------- screen management ----------
  function show(build, opts = {}) {
    const go = () => {
      if (current && current.cleanup) current.cleanup();
      root.innerHTML = '';
      currentBuild = build;
      current = build();
      if (current.el) root.appendChild(current.el);
      if (opts.coins !== false && current.coins !== false) root.appendChild(coinsPill());
    };
    if (opts.wipe) { wipe(); later(go); } else { later(null); go(); }
  }
  UI.show = (name, p) => { const m = { title: titleScreen, modes: modesScreen, garage: garageScreen }; if (m[name]) show(m[name], p); };
  // one pending screen change at a time: a newer click cancels the older one
  let pendingT = null;
  function later(fn) { if (pendingT) clearTimeout(pendingT); pendingT = fn ? setTimeout(() => { pendingT = null; fn(); }, 330) : null; }
  let currentBuild = null;
  const rtl = () => document.documentElement.dir === 'rtl';
  // switch language: direction, digits, then rebuild what is on screen
  UI.applyLang = (l) => {
    save.settings.lang = BR.setLang(l);
    BR.writeSave(save);
    document.documentElement.lang = BR.lang;
    document.documentElement.dir = BR.lang === 'ar' ? 'rtl' : 'ltr';
    document.title = BR.t('BOLTS');
    if (currentBuild && !match) show(currentBuild);
    else if (BR.lang === 'ar') translateTree(root);
    else restoreTree(root); // mid-match switch back to English (review2#13)
  };
  // translate every text node that appears in the UI (source text is English)
  const origText = new WeakMap(); // translated node -> its English source
  function translateNode(n) {
    if (BR.lang !== 'ar' || !n.nodeValue || !n.nodeValue.trim()) return;
    if (n.parentElement && n.parentElement.closest('[data-no-i18n]')) return;
    const v = BR.t(n.nodeValue);
    if (v !== n.nodeValue) { origText.set(n, n.nodeValue); n.nodeValue = v; }
  }
  function restoreTree(node) {
    const w = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    let n; while ((n = w.nextNode())) { const o = origText.get(n); if (o !== undefined) { origText.delete(n); n.nodeValue = o; } }
  }
  function translateTree(node) {
    if (node.nodeType === 3) return translateNode(node);
    const w = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    let n; while ((n = w.nextNode())) translateNode(n);
  }
  function wipe() {
    const w = document.getElementById('wipe');
    w.classList.remove('run'); void w.offsetWidth; w.classList.add('run');
    sfx('whoosh', { vol: 0.8 });
  }
  function coinsPill() {
    const c = h('div', 'coins cut', coinHtml(save.coins));
    c.id = 'coins';
    return c;
  }
  function refreshCoins(bump) {
    const c = document.getElementById('coins');
    if (!c) return;
    c.innerHTML = coinHtml(save.coins);
    if (bump) { c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump'); }
  }
  const Clip = (BR.Clip = {
    rec: null, chunks: [], badge: null,
    supported() { return typeof MediaRecorder !== 'undefined' && G.canvas && !!G.canvas.captureStream; },
    toggle() { if (this.rec) this.stop(); else this.start(); },
    start() {
      if (!this.supported()) { UI.toast(BR.t('Clip recording is not supported in this browser')); return; }
      const mt = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'].find((t) => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t));
      const vs = G.canvas.captureStream(60); const as = BR.Audio && BR.Audio.stream ? BR.Audio.stream() : null; if (as) for (const tr of as.getAudioTracks()) vs.addTrack(tr);
      let r; try { r = new MediaRecorder(vs, mt ? { mimeType: mt, videoBitsPerSecond: 6000000 } : undefined); } catch (e) { UI.toast(BR.t('Clip recording is not supported in this browser')); return; }
      this.chunks = []; r.ondataavailable = (e) => { if (e.data && e.data.size) this.chunks.push(e.data); };
      r.onstop = () => { const type = r.mimeType || 'video/webm'; const b = new Blob(this.chunks, { type }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'bolts-clip-' + Date.now() + (/mp4/.test(type) ? '.mp4' : '.webm'); document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 3000); UI.toast(BR.t('Clip saved')); };
      r.start(250); this.rec = r; this.t0 = performance.now();
      const bd = (this.badge = h('div', 'rec-badge', '')); bd.setAttribute('data-no-i18n', ''); document.body.appendChild(bd);
      const tick = () => { if (!this.rec) return; const s = Math.floor((performance.now() - this.t0) / 1000); bd.textContent = '● REC ' + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') + '  (F8)'; if (s >= 90) { this.stop(); return; } setTimeout(tick, 250); }; tick();
      UI.toast(BR.t('Recording… press F8 again to save the clip'));
    },
    stop() { if (!this.rec) return; const r = this.rec; this.rec = null; try { r.stop(); } catch (e) { /* */ } if (this.badge) { this.badge.remove(); this.badge = null; } },
  });
  if (typeof window !== 'undefined') window.addEventListener('keydown', (e) => { if (e.code === 'F8') { e.preventDefault(); Clip.toggle(); } });
  UI.toast = (text) => { const t = h('div', 'toast cut', text); document.getElementById('stage').appendChild(t); setTimeout(() => t.remove(), 2700); };

  // =====================================================================
  // ATTRACT MODE (live bot brawl behind menus)
  // =====================================================================
  function startAttract() {
    const world = BR.makeWorld([]);
    BR.Arena.load(BR.pick(BR.ARENAS.filter((a) => a.id !== 'press')), world);
    BR.Fx.world = world; BR.Fx.clear(); BR.Crates.reset(world);
    world.crateRate = 0.6;
    const spawn = (i) => {
      const sp = world.spawns[i % world.spawns.length];
      const r = new BR.Robot({ id: world.nextId++, slot: i, team: i, x: sp.x, y: sp.y, isBot: true, loadout: BR.randomLoadout() });
      r.brain = new BR.Bot(r, BR.pick(['med', 'hard']));
      return r;
    };
    for (let i = 0; i < 4; i++) world.robots.push(spawn(i));
    G.world = world;
    BR.Camera.reset(640, 360, 1); BR.Camera.focus = null; BR.Camera.locked = false;
    attract = { world, t: 0 };
    G.setScene({
      live: false,
      update(dt) {
        BR.Arena.update(dt, world);
        for (const r of world.robots) r.update(dt, r.brain.think(dt, world), world);
        BR.Combat.step(dt, world);
        world.time += dt;
        attract.t += dt;
        for (let i = 0; i < world.robots.length; i++) { const r = world.robots[i]; if (!r.alive && r.deathT > 2.2) world.robots[i] = spawn(i); BR.sanitizePoints(world.robots[i]); }
        if (attract.t > 50) { attract.t = 0; startAttract(); }
      },
    });
  }

  // =====================================================================
  // TITLE
  // =====================================================================
  function titleScreen() {
    const el = h('div', 'screen');
    el.appendChild(h('div', 'title-shade'));
    const wrap = h('div', 'title-wrap');
    wrap.innerHTML = `<div class="logo">BOLTS<span class="sheen">BOLTS</span><span class="g1">BOLTS</span><span class="g2">BOLTS</span></div>
      <div class="tagline">Robot brawls. <b>No mercy.</b> Pure chaos.</div>`;
    el.appendChild(wrap);
    { const lv = save.level || 1, b = h('div', 'lvbadge'); b.setAttribute('data-no-i18n', ''); b.innerHTML = '<b></b><div class="bar"><i></i></div>'; b.firstChild.textContent = BR.t('Level') + ' ' + F(lv); b.querySelector('i').style.width = Math.min(100, (save.xp || 0) / BR.xpNeed(lv) * 100) + '%'; el.appendChild(b); }
    const list = h('div', 'menu-list');
    list.appendChild(btn('PLAY', '⚔️', 'primary', () => show(modesScreen, { wipe: true }), 'Classic • Chaos • Arsenal • Survival'));
    if (BR.Net) list.appendChild(btn('Play online', '🌐', '', () => BR.Net.open(), 'With a friend on another device'));
    list.appendChild(btn('Garage & Shop', '🛠️', '', () => show(garageScreen, { wipe: true })));
    list.appendChild(btn('Settings', '⚙️', '', () => openSettings()));
    { const tb = btn('Training', '🎯', '', () => startTraining()); if (!save.trained && (save.stats.matches || 0) < 3) { tb.classList.add('newbie'); const s = h('span', 'start-here', 'Start here!'); tb.appendChild(s); } list.appendChild(tb); }
    list.appendChild(btn('Practice range', '🔫', '', () => startPractice(), 'Try every weapon on a dummy'));
    list.appendChild(btn('Achievements', '🏆', '', () => show(() => garageScreen('ach'), { wipe: true })));
    { const cb = btn(BR.lang === 'ar' ? 'الحقوق' : 'Credits', '©️', '', () => openCredits()); cb.setAttribute('data-no-i18n', ''); list.appendChild(cb); }
    el.appendChild(list);
    { const ol = h('div', 'owner-line'); ol.setAttribute('data-no-i18n', ''); ol.textContent = ownerCopy(); el.appendChild(ol); }
    // today's challenge card
    const d = BR.dailyFor(BR.todayStr());
    const mod = BR.CHAOS_MODS.find((x) => x.id === d.mod);
    const done = save.dailyDone === d.date;
    const dc = rivets(h('div', 'daily cut'));
    dc.innerHTML += '<div class="tag">' + d.date + '</div><h3>DAILY CHALLENGE</h3><div class="dm"><span class="di"></span><div><b></b><small></small></div></div><div class="da"></div><div class="dr"></div>';
    dc.querySelector('.di').textContent = mod.icon;
    dc.querySelector('b').textContent = mod.name;
    dc.querySelector('small').textContent = mod.desc;
    dc.querySelector('.da').textContent = BR.ARENA_BY_ID[d.arena].name + ' • 3 hard bots • first to 3';
    dc.querySelector('.dr').textContent = done ? '✓ Done today' : '+' + F(BR.DAILY_REWARD) + ' bolts';
    if (done) dc.classList.add('done');
    const go = btn('Accept', '⚔️', 'small', () => {
      // the title screen may have been open since yesterday: show today's challenge instead
      if (BR.todayStr() !== d.date) { show(titleScreen); UI.toast('A new daily challenge is up!'); return; }
      startMatch({ mode: 'daily', daily: d, slots: [{ kind: 'p1' }, { kind: 'bot', diff: 'hard' }, { kind: 'bot', diff: 'hard' }, { kind: 'bot', diff: 'hard' }], teams: false, winsTarget: 3 });
    });
    dc.appendChild(go);
    if (BR.weekly) { const wq = BR.weekly(save), W = BR.WEEKLY[wq.i]; const wd = h('div', 'weekly'); wd.setAttribute('data-no-i18n', ''); wd.textContent = '📅 ' + BR.t('WEEKLY') + ': ' + BR.t(W.text).replace('{n}', F(W.n)) + '  —  ' + (wq.done ? '✓' : F(wq.prog) + ' / ' + F(W.n) + '  (+' + F(BR.WEEKLY_REWARD) + ' 🔩)'); dc.appendChild(wd); }
    el.appendChild(dc);
    const lb = btn(BR.lang === 'ar' ? BR.LANG_NAMES.en : BR.LANG_NAMES.ar, '🌐', 'small langbtn', () => { UI.applyLang(BR.lang === 'ar' ? 'en' : 'ar'); });
    lb.setAttribute('data-no-i18n', '');
    el.appendChild(lb);
    { const ab = btn(acct ? acct.user : (BR.lang === 'ar' ? 'تسجيل الدخول' : 'Log in'), '👤', 'small accbtn' + (acct ? ' in' : ''), () => openAccount()); ab.setAttribute('data-no-i18n', ''); el.appendChild(ab); }
    el.appendChild(h('div', 'corner-info', (BR.Touch && BR.Touch.on ? '' : 'Press <b>Esc</b> mid-fight to pause • ') + 'Best survival wave: ' + F(save.best.survival)));
    return { el };
  }

  // =====================================================================
  // MODE SELECT
  // =====================================================================
  function modesScreen() {
    const el = h('div', 'screen');
    el.appendChild(h('div', 'screen-bg'));
    const hd = h('div', 'hdr', '<h1>Choose Mode</h1><span class="crumb">STEP 1 OF 2</span>');
    el.appendChild(hd);
    const row = h('div', 'mode-row');
    const cards = [
      { id: 'classic', name: 'Classic', desc: 'Last robot standing wins the round. Weapons drop from the sky and the arena changes every round.', pill: '1–4 players • bots' },
      { id: 'chaos', name: 'Chaos', desc: 'Every round has a new rule: moon gravity, giant heads, pitch black… or a crazy minigame.', pill: '20 rules • 6 minigames' },
      { id: 'cards', name: 'Arsenal', desc: 'Before every round, pick 1 of 5 upgrade cards. One weapon that evolves with every card.', pill: '25 cards • one weapon' },
      { id: 'koth', name: 'King of the Hill', desc: 'Hold the glowing zone for 10 seconds to win the round. Weapons still drop: knock the king off!', pill: '1–4 players • bots' },
      { id: 'survival', name: 'Survival', desc: 'Waves of red robots that grow every time, and a huge boss every 5 waves. Earns the most golden bolts.', pill: '1 or 2 players co-op' },
    ];
    for (const c of cards) {
      const card = h('div', 'mcard cut ' + c.id);
      const art = h('div', 'art');
      const cv = h('canvas'); cv.width = 380; cv.height = 190; art.appendChild(cv);
      card.appendChild(art);
      card.appendChild(h('h2', '', c.name));
      card.appendChild(h('p', '', c.desc));
      card.appendChild(h('div', 'pill', c.pill));
      card.addEventListener('mouseenter', () => sfx('ui_hover'));
      card.addEventListener('click', () => { sfx('ui_click'); show(() => lobbyScreen(c.id), { wipe: true }); });
      row.appendChild(card);
      drawModeArt(cv, c.id);
    }
    el.appendChild(row);
    const back = btn('Back', '↩', 'small', () => show(titleScreen, { wipe: true }));
    back.classList.add('back'); el.appendChild(back);
    return { el };
  }
  function drawModeArt(cv, id) {
    const ctx = cv.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 190);
    const pal = { classic: ['#0b1a2e', '#123056'], chaos: ['#2a0a24', '#3a1060'], survival: ['#2a0e08', '#5a1a0a'], cards: ['#0a1e1a', '#12443a'], koth: ['#1e1606', '#4a380a'] }[id];
    g.addColorStop(0, pal[0]); g.addColorStop(1, pal[1]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, 380, 190);
    // sun / glow
    const glow = BR.Fx.glowSprite(id === 'classic' ? '#22e5ff' : id === 'chaos' ? '#ff4fd8' : '#ff8a1f', 64);
    ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(glow, 120, 10, 200, 200); ctx.globalCompositeOperation = 'source-over';
    // ground
    ctx.fillStyle = '#05070c'; ctx.fillRect(0, 160, 380, 30);
    ctx.fillStyle = id === 'classic' ? '#22e5ff' : id === 'chaos' ? '#ff3b5c' : '#ff8a1f'; ctx.fillRect(0, 160, 380, 2);
    const mk = (x, y, color, lo, s = 1.25, aimAt) => previewRobot(lo || BR.randomLoadout(), { x, y, color, scale: s, aim: aimAt }).robot;
    const robots = [];
    if (id === 'classic') {
      const a = mk(110, 140, '#22e5ff', null, 1.25, 0); BR.giveWeapon(a, 'fang');
      const b = mk(270, 140, '#ff8a1f', null, 1.25, Math.PI); BR.giveWeapon(b, 'hammer');
      robots.push(a, b);
    } else if (id === 'chaos') {
      const a = mk(120, 150, '#ff4fd8', { ...BR.randomLoadout(), head: 'head_propeller' }, 0.9); a.headScale = 2.1;
      const b = mk(250, 140, '#7dff5a', { ...BR.randomLoadout(), head: null }, 1.6); b.status.dance = 5; b.danceId = 'dance_disco';
      settle(b, 40);
      robots.push(a, b);
    } else if (id === 'koth') {
      ctx.globalCompositeOperation = 'lighter'; const zg = ctx.createLinearGradient(0, 50, 0, 160); zg.addColorStop(0, 'rgba(0,0,0,0)'); zg.addColorStop(1, 'rgba(245,197,66,0.45)'); ctx.fillStyle = zg; ctx.fillRect(120, 50, 130, 110); ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = '#f5c542'; ctx.lineWidth = 2; ctx.setLineDash([8, 6]); ctx.strokeRect(120, 50, 130, 110); ctx.setLineDash([]);
      ctx.fillStyle = '#f5c542'; ctx.beginPath(); ctx.moveTo(171, 40); ctx.lineTo(171, 26); ctx.lineTo(178, 33); ctx.lineTo(185, 22); ctx.lineTo(192, 33); ctx.lineTo(199, 26); ctx.lineTo(199, 40); ctx.fill();
      const a = mk(185, 140, '#f5c542', null, 1.25, 0); BR.giveWeapon(a, 'katana');
      const b = mk(320, 140, '#22e5ff', null, 1.1, Math.PI); BR.giveWeapon(b, 'scar');
      const c2 = mk(60, 140, '#ff4fd8', null, 1.1, 0); BR.giveWeapon(c2, 'deagle');
      robots.push(a, b, c2);
    } else if (id === 'cards') {
      // a fan of upgrade cards
      const picks = ['overclock', 'frost', 'secondwind', 'rail', 'glass'];
      picks.forEach((cid, i) => {
        const c = BR.CARD_BY_ID[cid];
        ctx.save(); ctx.translate(190 + (i - 2) * 56, 175); ctx.rotate((i - 2) * 0.16);
        ctx.fillStyle = '#05070c'; ctx.fillRect(-34, -112, 68, 96);
        const g = ctx.createLinearGradient(0, -112, 0, -16); g.addColorStop(0, i === 2 ? '#3a3010' : '#13303a'); g.addColorStop(1, '#0a121a');
        ctx.fillStyle = g; ctx.fillRect(-32, -110, 64, 92);
        ctx.strokeStyle = i === 2 ? '#f5c542' : '#22e5ff'; ctx.lineWidth = 2; ctx.strokeRect(-32, -110, 64, 92);
        ctx.font = '30px serif'; ctx.textAlign = 'center'; ctx.fillText(c.icon, 0, -56);
        ctx.fillStyle = '#7dff5a'; ctx.fillRect(-22, -38, 44, 3); ctx.fillStyle = '#ff3b5c'; ctx.fillRect(-22, -30, 30, 3);
        ctx.restore();
      });
    } else {
      const a = mk(80, 140, '#22e5ff', null, 1.2, -0.2); BR.giveWeapon(a, 'cyclone');
      const boss = mk(290, 150, '#ff3b5c', BR.randomLoadout(), 2.1, Math.PI); boss.isEnemy = true; boss.isBoss = true; boss.loadout.eye = 'eye_red';
      const e1 = mk(210, 140, '#ff3b5c', BR.randomLoadout(), 1.1, Math.PI); e1.isEnemy = true; e1.loadout.eye = 'eye_red';
      robots.push(a, boss, e1);
    }
    for (const r of robots) r.draw(ctx, 1);
    if (id === 'classic') { ctx.strokeStyle = '#ffe7a0'; ctx.lineWidth = 2.4; ctx.globalCompositeOperation = 'lighter'; ctx.beginPath(); ctx.moveTo(150, 118); ctx.lineTo(205, 118); ctx.stroke(); ctx.globalCompositeOperation = 'source-over'; }
    if (id === 'chaos') { ctx.font = '40px serif'; ctx.fillText('🌙', 300, 50); ctx.fillText('💣', 30, 60); }
  }

  // ---------- preview robots ----------
  function previewRobot(loadout, o = {}) {
    const world = BR.makeWorld([{ x: -500, y: (o.y || 100) + 30 * (o.scale || 1) + 4.5 * (o.scale || 1), w: 2000, h: 50 }]);
    const r = new BR.Robot({ id: 99, slot: 0, x: o.x || 60, y: (o.y || 100) - 10, loadout, color: o.color || '#22e5ff', scale: o.scale || 1 });
    const aim = o.aim || 0;
    r.aim = r.aimVis = aim;
    r.facing = Math.cos(aim) >= 0 ? 1 : -1;
    world.robots.push(r);
    settle(r, 70, world);
    r.aim = r.aimVis = aim;
    return { world, robot: r };
  }
  function settle(r, n, world) {
    world = world || r._pw;
    if (!world) { world = BR.makeWorld([{ x: -500, y: r.pts[11].y + 2, w: 2000, h: 50 }]); }
    r._pw = world;
    const it = BR.emptyIntent();
    for (let i = 0; i < n; i++) { r.update(1 / 120, it, world); world.time += 1 / 120; }
    for (const p of r.pts) { p.ox = p.x; p.oy = p.y; }
  }

  // =====================================================================
  // LOBBY
  // =====================================================================
  const lobbyState = {
    classic: { slots: [{ kind: 'p1' }, { kind: 'bot', diff: 'med' }, { kind: 'bot', diff: 'med' }, { kind: 'empty' }], teams: false, wins: 5 },
    chaos: { slots: [{ kind: 'p1' }, { kind: 'bot', diff: 'med' }, { kind: 'bot', diff: 'med' }, { kind: 'bot', diff: 'easy' }], teams: false, wins: 5 },
    survival: { slots: [{ kind: 'p1' }, { kind: 'empty' }, { kind: 'empty' }, { kind: 'empty' }], teams: false, wins: 1 },
    cards: { slots: [{ kind: 'p1' }, { kind: 'bot', diff: 'med' }, { kind: 'bot', diff: 'med' }, { kind: 'empty' }], teams: false, wins: 5 },
    koth: { slots: [{ kind: 'p1' }, { kind: 'bot', diff: 'med' }, { kind: 'bot', diff: 'med' }, { kind: 'empty' }], teams: false, wins: 5 },
  };
  const KIND_CYCLE = ['p1', 'p2', 'p3', 'p4', 'bot:easy', 'bot:med', 'bot:hard', 'empty'];
  const KIND_NAME = { p1: 'Player 1', p2: 'Player 2', p3: 'Player 3', p4: 'Player 4', bot: 'Bot', empty: 'Empty' };
  const DIFF_NAME = { easy: 'Easy', med: 'Medium', hard: 'Hard' };
  function lobbyScreen(mode) {
    const st = lobbyState[mode];
    // an online friend always plays as Player 2: make sure the roster has them
    if (BR.Net && BR.Net.connected && BR.Net.role === 'host') {
      // every online friend gets a robot; players 3 and 4 only exist while they are connected
      const gk = BR.Net.guestKinds ? BR.Net.guestKinds() : ['p2'];
      st.slots = st.slots.map((s) => ((s.kind === 'p3' || s.kind === 'p4') && !gk.includes(s.kind) ? { kind: 'empty' } : s));
      for (const k of gk) if (!st.slots.some((s) => s.kind === k)) { const i = st.slots.findIndex((s, j) => j > 0 && !/^p\d$/.test(s.kind)); if (i > 0) st.slots[i] = { kind: k }; }
    } else st.slots = st.slots.map((s) => (s.kind === 'p3' || s.kind === 'p4' ? { kind: 'empty' } : s));
    const el = h('div', 'screen');
    el.appendChild(h('div', 'screen-bg'));
    const names = { classic: 'Classic', chaos: 'Chaos', survival: 'Survival', cards: 'Arsenal', koth: 'King of the Hill' };
    el.appendChild(h('div', 'hdr', `<h1>${names[mode]}</h1><span class="crumb">STEP 2 OF 2 — SET UP THE ROSTER</span>`));
    const slotsEl = h('div', 'slots');
    el.appendChild(slotsEl);
    const optsEl = h('div', 'lobby-opts');
    el.appendChild(optsEl);
    const renderSlots = () => {
      slotsEl.innerHTML = '';
      st.slots.forEach((s, i) => {
        const survivalLock = mode === 'survival' && i > 1;
        const col = st.teams && mode !== 'survival' ? (i < 2 ? '#22e5ff' : '#ff8a1f') : BR.TEAM_COLORS[i];
        const card = h('div', 'slot cut ' + (s.kind === 'empty' ? 'empty' : ''));
        card.style.setProperty('--edge', s.kind === 'empty' ? '#2a3350' : col);
        card.appendChild(h('div', 'num', F(i + 1)));
        const cv = h('canvas'); cv.width = 300; cv.height = 300;
        card.appendChild(cv);
        const label = s.kind === 'bot' ? `Bot — ${DIFF_NAME[s.diff]}` : /^p[2-4]$/.test(s.kind) && BR.Net && BR.Net.connected ? '🌐 ' + BR.t('Online friend') + (s.kind === 'p2' ? '' : ' ' + s.kind.slice(1)) : KIND_NAME[s.kind];
        card.appendChild(h('div', 'who', survivalLock ? 'Locked' : label));
        card.appendChild(h('div', 'kind', survivalLock ? 'Survival is players only' : s.kind === 'empty' ? 'Click to add' : 'Click to change'));
        const nameKey = s.kind === 'p1' && !(BR.Net && BR.Net.connected && BR.Net.role !== 'host') ? 'nick' : s.kind === 'p2' && !(BR.Net && BR.Net.connected) ? 'nick2' : null;
        if (nameKey && !survivalLock) {
          const inp = document.createElement('input');
          inp.className = 'pname'; inp.maxLength = 16; inp.autocomplete = 'off'; inp.spellcheck = false; inp.setAttribute('data-no-i18n', '');
          inp.placeholder = BR.t(nameKey === 'nick' ? 'Your name' : 'Player 2 name');
          inp.value = save.settings[nameKey] || '';
          const keep = () => { save.settings[nameKey] = inp.value.replace(/[<>]/g, '').trim().slice(0, 16); BR.writeSave(save); };
          inp.addEventListener('input', keep); inp.addEventListener('change', keep);
          for (const ev of ['click', 'mousedown', 'pointerdown']) inp.addEventListener(ev, (e) => e.stopPropagation());
          inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter' || e.key === 'Escape') inp.blur(); });
          card.appendChild(inp);
        }
        if (!survivalLock) card.addEventListener('click', () => { cycle(i); sfx('ui_click'); });
        card.addEventListener('mouseenter', () => sfx('ui_hover'));
        slotsEl.appendChild(card);
        if (s.kind !== 'empty' && !survivalLock) {
          const lo = s.kind === 'p1' ? save.equipped[0] : s.kind === 'p2' ? (BR.Net && BR.Net.connected && BR.Net.friendLoadouts.p2) || save.equipped[1] : (s.kind === 'p3' || s.kind === 'p4') && BR.Net && BR.Net.friendLoadouts[s.kind] ? BR.Net.friendLoadouts[s.kind] : (s.lo || (s.lo = BR.randomLoadout()));
          const pr = previewRobot(lo, { x: 150, y: 200, color: col, scale: 2.6 });
          const ctx = cv.getContext('2d');
          const gl = BR.Fx.glowSprite(col, 64);
          ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5; ctx.drawImage(gl, 50, 120, 200, 160); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
          pr.robot.draw(ctx, 1);
        } else if (s.kind === 'empty') {
          const ctx = cv.getContext('2d'); ctx.fillStyle = '#2a3350'; ctx.font = "110px 'Russo One'"; ctx.textAlign = 'center'; ctx.fillText('+', 150, 190);
        }
      });
      renderOpts();
    };
    const cycle = (i) => {
      const s = st.slots[i];
      const cur = s.kind === 'bot' ? 'bot:' + s.diff : s.kind;
      let idx = KIND_CYCLE.indexOf(cur);
      for (let n = 0; n < KIND_CYCLE.length; n++) {
        idx = (idx + 1) % KIND_CYCLE.length;
        const k = KIND_CYCLE[idx];
        if (mode === 'survival' && k.startsWith('bot')) continue;
        if (/^p\d$/.test(k) && st.slots.some((o, j) => j !== i && o.kind === k)) continue;
        if ((k === 'p3' || k === 'p4') && !(BR.Net && BR.Net.connected && BR.Net.role === 'host' && BR.Net.guestKinds().includes(k))) continue;
        if (k === 'empty' && st.slots.filter((o, j) => j !== i && o.kind !== 'empty').length < (mode === 'survival' ? 1 : 2)) continue;
        const [kind, diff] = k.split(':');
        st.slots[i] = { kind, diff };
        break;
      }
      renderSlots();
    };
    const renderOpts = () => {
      optsEl.innerHTML = '';
      if (mode !== 'survival') {
        const o1 = h('div', 'opt cut', '<label>FORMAT</label>');
        const seg1 = h('div', 'seg');
        [['Free for all', false], ['Two teams', true]].forEach(([n, v]) => { const b = h('button', st.teams === v ? 'on' : '', n); b.onclick = () => { st.teams = v; sfx('ui_click'); renderSlots(); }; seg1.appendChild(b); });
        o1.appendChild(seg1); optsEl.appendChild(o1);
        const o2 = h('div', 'opt cut', '<label>WIN AFTER</label>');
        const seg2 = h('div', 'seg');
        [3, 5, 7].forEach((v) => { const b = h('button', st.wins === v ? 'on' : '', F(v) + ' rounds'); b.onclick = () => { st.wins = v; sfx('ui_click'); renderOpts(); }; seg2.appendChild(b); });
        o2.appendChild(seg2); optsEl.appendChild(o2);
        if (mode === 'classic' || mode === 'cards') {
          const o3 = h('div', 'opt cut', '<label>ARENA</label>');
          const sel = document.createElement('select'); sel.className = 'arena-sel';
          const add = (v, n) => { const op = document.createElement('option'); op.value = v; op.textContent = BR.t(n); if ((st.arena || '') === v) op.selected = true; sel.appendChild(op); };
          add('', 'Random every round'); for (const a of BR.ARENAS) add(a.id, a.name);
          const thumb = h('div', 'arena-thumb');
          const paint = () => { thumb.innerHTML = ''; const c = st.arena && BR.arenaThumb ? BR.arenaThumb(st.arena, 192, 108) : null; if (c) thumb.appendChild(c); else thumb.textContent = '🎲'; };
          sel.onchange = () => { st.arena = sel.value; sfx('ui_click'); paint(); };
          o3.appendChild(sel); o3.appendChild(thumb); paint(); optsEl.appendChild(o3);
        }
      }
      optsEl.appendChild(keysHint(st.slots));
    };
    renderSlots();
    const back = btn('Back', '↩', 'small', () => show(modesScreen, { wipe: true }));
    back.classList.add('back'); back.style.left = '60px'; back.style.bottom = '30px';
    el.appendChild(back);
    const go = btn('FIGHT!', '⚡', 'primary', () => {
      const humans = st.slots.filter((s) => /^p\d$/.test(s.kind)).length;
      const total = st.slots.filter((s) => s.kind !== 'empty').length;
      if (mode !== 'survival' && total < 2) { UI.toast('You need at least two robots'); return; }
      if (humans === 0 && mode === 'survival') { UI.toast('Add at least one player'); return; }
      if (st.teams && mode !== 'survival') {
        const t0 = st.slots.slice(0, 2).some((s) => s.kind !== 'empty'), t1 = st.slots.slice(2).some((s) => s.kind !== 'empty');
        if (!t0 || !t1) { UI.toast('Each team needs at least one robot'); return; }
      }
      startMatch({ mode, slots: st.slots.map((s) => ({ kind: s.kind, diff: s.diff })), teams: st.teams, winsTarget: mode === 'survival' ? 99 : st.wins, arenas: st.arena && (mode === 'classic' || mode === 'cards') ? [st.arena] : undefined });
    });
    go.classList.add('go-btn');
    el.appendChild(go);
    return { el };
  }
  function keysHint(slots) {
    const B = save.settings.binds || BR.DEFAULT_BINDS;
    const k = (c) => `<span class="k">${BR.keyLabel(c)}</span>`;
    const humans = slots.filter((s) => /^p\d$/.test(s.kind)).length;
    const d = h('div', 'keys-hint cut');
    if (humans <= 1) {
      d.innerHTML = `<b>SOLO:</b> ${k(B.p1.left)}${k(B.p1.right)} move • ${k('Space')} jump (twice in the air) • ${k(B.p1.down)} drop<br>` +
        `<b>MOUSE:</b> left click fire • right click block • ${k('ShiftLeft')} shove • ${k('KeyQ')} throw weapon`;
    } else {
      d.innerHTML = `<b>PLAYER 1:</b> ${k(B.p1.left)}${k(B.p1.up)}${k(B.p1.right)}${k(B.p1.down)} • jump ${k('Space')} • fire ${k(B.p1.fire)} • block ${k(B.p1.block)} • shove ${k(B.p1.shove)} • throw ${k(B.p1.throw)}<br>` +
        `<b>PLAYER 2:</b> ${k(B.p2.left)}${k(B.p2.up)}${k(B.p2.right)}${k(B.p2.down)} • fire ${k(B.p2.fire)} • block ${k(B.p2.block)} • shove ${k(B.p2.shove)} • throw ${k(B.p2.throw)}<br>` +
        `<span style="color:#8a97b4">Hold fire + up/down to tilt your aim</span>`;
    }
    return d;
  }

  // =====================================================================
  // SETTINGS (slams down from the top)
  // =====================================================================
  function openSettings(onClose) {
    const layer = h('div', 'screen');
    layer.style.zIndex = 10;
    layer.appendChild(h('div', 'screen-bg'));
    const p = h('div', 'settings-panel cut');
    rivets(p);
    for (const x of ['120px', 'calc(100% - 128px)']) { const c = h('div', 'chains'); c.style.left = x; p.appendChild(c); }
    p.appendChild(h('div', 'tag', 'SYSTEM // CONFIG'));
    p.appendChild(h('h1', '', 'Settings'));
    const tabs = h('div', 'tabs');
    const rows = h('div', 'rows');
    p.appendChild(tabs); p.appendChild(rows);
    const S = save.settings;
    let binds = JSON.parse(JSON.stringify(S.binds || BR.DEFAULT_BINDS));
    const commit = () => { BR.writeSave(save); };
    const slider = (label, key, min, max, fmt, apply) => {
      const row = h('div', 'row');
      row.appendChild(h('div', 'lbl', label));
      const sl = h('div', 'slider', '<div class="trk"></div><div class="fill"></div><div class="knob"></div>');
      const val = h('div', 'val');
      const upd = () => { const k = (S[key] - min) / (max - min); sl.querySelector('.fill').style.width = k * 100 + '%'; const kn = sl.querySelector('.knob'); if (rtl()) { kn.style.right = k * 100 + '%'; kn.style.left = ''; } else { kn.style.left = k * 100 + '%'; kn.style.right = ''; } val.textContent = fmt(S[key]); };
      const set = (e) => { const r = sl.getBoundingClientRect(); const k = BR.clamp((rtl() ? r.right - e.clientX : e.clientX - r.left) / r.width, 0, 1); S[key] = Math.round((min + k * (max - min)) * 100) / 100; upd(); apply && apply(); };
      sl.addEventListener('pointerdown', (e) => { set(e); sl.setPointerCapture(e.pointerId); const mv = (ev) => set(ev); const up = () => { sl.removeEventListener('pointermove', mv); sl.removeEventListener('pointerup', up); commit(); sfx('ui_click'); }; sl.addEventListener('pointermove', mv); sl.addEventListener('pointerup', up); });
      row.appendChild(sl); row.appendChild(val); upd();
      return row;
    };
    const toggle = (label, key, apply) => {
      const row = h('div', 'row'); row.appendChild(h('div', 'lbl', label));
      const t = h('div', 'toggle' + (S[key] ? ' on' : ''), '<i></i>');
      t.onclick = () => { S[key] = !S[key]; t.classList.toggle('on', S[key]); sfx('ui_click'); apply && apply(); commit(); };
      row.appendChild(t); return row;
    };
    const seg = (label, key, opts, apply) => {
      const row = h('div', 'row'); row.appendChild(h('div', 'lbl', label));
      const s = h('div', 'seg');
      for (const [v, n] of opts) { const b = h('button', S[key] === v ? 'on' : '', n); b.onclick = () => { S[key] = v; [...s.children].forEach((c) => c.classList.remove('on')); b.classList.add('on'); sfx('ui_click'); apply && apply(); commit(); }; s.appendChild(b); }
      row.appendChild(s); return row;
    };
    const pct = (v) => F(Math.round(v * 100));
    const vol = () => BR.Audio && BR.Audio.setVolumes(S);
    const TABS = {
      'Audio': () => [slider('Master volume', 'master', 0, 1, pct, vol), slider('Sound effects', 'sfx', 0, 1, pct, vol)],
      'Save': () => {
        const wrap = h('div', 'savecode');
        wrap.appendChild(h('div', 'kind', 'Move your progress to another device: copy this code there and paste it in the same place.'));
        const code = () => { try { return btoa(unescape(encodeURIComponent(JSON.stringify(save)))); } catch (e) { return ''; } };
        const ta = document.createElement('textarea'); ta.className = 'save-ta'; ta.setAttribute('data-no-i18n', ''); ta.value = code(); ta.readOnly = true; wrap.appendChild(ta);
        const row = h('div', 'save-row');
        row.appendChild(btn('Copy code', '📋', 'small', () => { ta.select(); try { navigator.clipboard.writeText(ta.value); } catch (e) { document.execCommand && document.execCommand('copy'); } UI.toast(BR.t('Copied')); }));
        row.appendChild(btn('Paste a code', '📥', 'small', () => { ta.readOnly = false; ta.value = ''; ta.focus(); ld.style.display = ''; }));
        const ld = btn('Load this code', '✔', 'small', () => {
          let data = null; try { data = JSON.parse(decodeURIComponent(escape(atob(ta.value.trim())))); } catch (e) { data = null; }
          if (!data || typeof data !== 'object' || !Array.isArray(data.owned)) { UI.toast(BR.t('That code is not valid')); return; }
          const fresh = BR.loadSave({ getItem: () => JSON.stringify(data) });
          for (const k of Object.keys(save)) delete save[k]; Object.assign(save, fresh); BR.writeSave(save);
          UI.toast(BR.t('Progress loaded')); setTimeout(() => location.reload(), 900);
        });
        ld.style.display = 'none'; row.appendChild(ld); wrap.appendChild(row);
        if (BR.SERVER !== null && /^https?:$/.test(location.protocol)) {
          const cw = h('div', 'cloud');
          cw.appendChild(h('div', 'kind', 'Cloud save: keep your progress on the game server. Type the same cloud key on another device to get it there.'));
          if (!S.cloudKey) { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'; const b = new Uint32Array(24); crypto.getRandomValues(b); S.cloudKey = Array.from(b, (v) => A[v % A.length]).join(''); commit(); }
          const ki = document.createElement('input'); ki.className = 'cloud-key'; ki.setAttribute('data-no-i18n', ''); ki.spellcheck = false; ki.maxLength = 40; ki.value = S.cloudKey;
          ki.addEventListener('keydown', (e) => e.stopPropagation());
          cw.appendChild(ki);
          const keyOk = () => { const k = ki.value.trim(); if (!/^[A-Za-z0-9_-]{20,40}$/.test(k)) { UI.toast(BR.t('That cloud key is not valid')); return null; } return k; };
          const br = h('div', 'save-row');
          br.appendChild(btn('Upload to cloud', '☁️', 'small', async () => {
            const k = keyOk(); if (!k) return; S.cloudKey = k; commit();
            try { const r = await fetch(BR.SERVER + '/api/save/' + k, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(save) }); UI.toast(BR.t(r.ok ? 'Saved to the cloud' : 'Cloud save failed')); } catch (e) { UI.toast(BR.t('Cloud save failed')); }
          }));
          br.appendChild(btn('Download from cloud', '⬇️', 'small', async () => {
            const k = keyOk(); if (!k) return;
            try {
              const r = await fetch(BR.SERVER + '/api/save/' + k); if (!r.ok) { UI.toast(BR.t(r.status === 404 ? 'Nothing saved under this key yet' : 'Cloud save failed')); return; }
              const j = await r.json(), data = j && j.save;
              if (!data || typeof data !== 'object' || !Array.isArray(data.owned)) { UI.toast(BR.t('Cloud save failed')); return; }
              const fresh = BR.loadSave({ getItem: () => JSON.stringify(data) }); fresh.settings.cloudKey = k;
              for (const q of Object.keys(save)) delete save[q]; Object.assign(save, fresh); BR.writeSave(save);
              UI.toast(BR.t('Progress loaded')); setTimeout(() => location.reload(), 900);
            } catch (e) { UI.toast(BR.t('Cloud save failed')); }
          }));
          br.appendChild(btn('Copy key', '📋', 'small', () => { try { navigator.clipboard.writeText(ki.value.trim()); UI.toast(BR.t('Copied')); } catch (e) { /* no clipboard */ } }));
          cw.appendChild(br); wrap.appendChild(cw);
        }
        return [wrap];
      },
      'Graphics': () => [
        seg('Effects quality', 'quality', [['low', 'Low'], ['med', 'Medium'], ['high', 'High']], () => { BR.Fx.setQuality(S.quality); G.setResolution(); G.gov = null; }),
        slider('Screen shake', 'shake', 0, 1, pct),
        toggle('Cinematic slow-mo', 'slowmo'),
        toggle('Show FPS', 'showFps'),
        seg('HUD size', 'hudSize', [[0.85, 'S'], [1, 'M'], [1.25, 'L'], [1.5, 'XL']], () => document.documentElement.style.setProperty('--hudz', S.hudSize)),
        toggle('Colorblind symbols', 'colorblind'),
        seg('Default bot difficulty', 'botDiff', [['easy', 'Easy'], ['med', 'Medium'], ['hard', 'Hard']]),
        seg('Language', 'lang', [['en', BR.LANG_NAMES.en], ['ar', BR.LANG_NAMES.ar]], () => { UI.applyLang(S.lang); layer.remove(); openSettings(onClose); }),
      ],
      'Controls': () => {
        const wrap = h('div');
        const grid = h('div', 'bind-grid');
        const warn = h('div', 'warn');
        grid.appendChild(h('div', 'h', '')); grid.appendChild(h('div', 'h', 'Player 1')); grid.appendChild(h('div', 'h', 'Player 2'));
        const draw = () => {
          [...grid.querySelectorAll('.bind, .a')].forEach((e) => e.remove());
          const conflicts = BR.findBindingConflicts(binds);
          for (const act of ['left', 'right', 'up', 'down', 'fire', 'block', 'shove', 'throw']) {
            grid.appendChild(h('div', 'a', BR.ACTION_NAMES[act]));
            for (const pl of ['p1', 'p2']) {
              const code = binds[pl][act];
              const b = h('button', 'bind' + (conflicts.includes(code) ? ' conflict' : ''), BR.keyLabel(code));
              b.onclick = () => {
                b.classList.add('wait'); b.textContent = 'Press a key…'; sfx('ui_click');
                BR.Input.captureNext((c) => {
                  if (c !== 'Escape') binds[pl][act] = c;
                  const cf = BR.findBindingConflicts(binds);
                  if (cf.length) { warn.textContent = 'Conflict: both players use the same key — change it before it can be saved'; sfx('ui_back'); }
                  else { warn.textContent = ''; S.binds = JSON.parse(JSON.stringify(binds)); commit(); }
                  draw();
                });
              };
              grid.appendChild(b);
            }
          }
        };
        draw();
        wrap.appendChild(grid); wrap.appendChild(warn);
        const reset = btn('Reset to defaults', '↺', 'small', () => { binds = JSON.parse(JSON.stringify(BR.DEFAULT_BINDS)); S.binds = null; commit(); warn.textContent = ''; draw(); });
        reset.style.marginTop = '12px'; wrap.appendChild(reset);
        wrap.appendChild(h('div', 'kind', '<br>Solo play: Space jumps, left click fires, right click blocks; the robot faces the way it walks. Player 1 can also jump with Space and use the mouse buttons.'));
        wrap.appendChild(h('div', 'kind', 'Bot personalities: 🔥 rusher • 🎯 sniper • 😎 show-off • 🧠 tactician'));
        wrap.appendChild(h('div', 'kind', 'Emote wheel: hold T, move the mouse to an emote, let go'));
        wrap.appendChild(h('div', 'kind', 'Emotes: T (Player 1) • \' (Player 2) • Back/Select on a gamepad'));
        wrap.appendChild(h('div', 'kind', 'Gamepad: left stick moves • A jumps • RT or RB fires • LT or LB blocks • B or X shoves • Y throws • right stick aims • Start pauses'));
        return [wrap];
      },
    };
    let curTab = 'Audio';
    const render = () => {
      tabs.innerHTML = '';
      for (const name of Object.keys(TABS)) { const b = h('button', name === curTab ? 'on' : '', name); b.onclick = () => { curTab = name; sfx('ui_click'); render(); }; tabs.appendChild(b); }
      rows.innerHTML = '';
      for (const r of TABS[curTab]()) rows.appendChild(r);
    };
    render();
    const close = btn('Done', '✓', 'small', () => {
      BR.Input.captureNext(null);
      if (BR.findBindingConflicts(binds).length) { binds = JSON.parse(JSON.stringify(S.binds || BR.DEFAULT_BINDS)); }
      p.classList.add('out'); sfx('whoosh');
      setTimeout(() => { layer.remove(); onClose && onClose(); }, 330);
    });
    close.style.position = 'absolute'; close.style.left = '40px'; close.style.bottom = '30px';
    p.appendChild(close);
    layer.appendChild(p);
    layer.addEventListener('click', (e) => { if (e.target === layer.firstChild) close.click(); });
    document.getElementById('ui').appendChild(layer);
    sfx('ui_open');
    // impact moment
    setTimeout(() => {
      sfx('ui_slam');
      BR.Fx.shake(0.45);
      const stage = document.getElementById('stage');
      stage.classList.remove('shake'); void stage.offsetWidth; stage.classList.add('shake');
      for (let i = 0; i < 14; i++) {
        const sx = 210 + Math.random() * 860, sy = 630;
        const w = BR.Camera.toWorld(sx, sy);
        BR.Fx.emit('spark', w.x, w.y, { n: 3, angle: -Math.PI / 2, spread: 1.2, speed: 1.2 });
      }
      const w = BR.Camera.toWorld(640, 630); BR.Fx.emit('dust', w.x, w.y, { n: 12 });
    }, 380);
  }

  // =====================================================================
  // GARAGE + SHOP + ACHIEVEMENTS
  // =====================================================================
  let garagePv = null;
  function garageScreen(startTab) {
    const el = h('div', 'screen');
    el.appendChild(h('div', 'screen-bg'));
    el.appendChild(h('div', 'hdr', startTab === 'ach' ? '<h1>Achievements</h1><span class="crumb">PLAY TO UNLOCK REWARDS</span>' : '<h1>Garage</h1><span class="crumb">CUSTOMIZE YOUR ROBOT • BUY NEW PARTS</span>'));
    let who = 0, cat = startTab === 'ach' ? 'ach' : 'head';
    // left: live preview
    const left = rivets(h('div', 'garage-left cut'));
    const cv = h('canvas'); cv.width = 792; cv.height = 1032;
    left.appendChild(cv);
    const wt = h('div', 'who-tabs');
    const nameEl = h('div', 'pv-name');
    left.appendChild(wt); left.appendChild(nameEl);
    left.appendChild(h('div', 'pv-hint', 'Click the robot to shove it 😄'));
    el.appendChild(left);
    const right = h('div', 'shop-right');
    const cats = h('div', 'cats');
    const grid = h('div', 'grid');
    right.appendChild(cats); right.appendChild(grid);
    el.appendChild(right);

    const makePv = () => {
      const world = BR.makeWorld([{ x: -200, y: 450, w: 800, h: 60 }, { x: -60, y: 0, w: 60, h: 520 }, { x: 396, y: 0, w: 60, h: 520 }]);
      const r = new BR.Robot({ id: 7, slot: who, x: 198, y: 380, loadout: save.equipped[who], color: BR.TEAM_COLORS[who], scale: 2.4 });
      world.robots.push(r);
      garagePv = { world, robot: r, t: 0 };
    };
    makePv();
    cv.addEventListener('pointerdown', (e) => {
      const rc = cv.getBoundingClientRect();
      const x = (e.clientX - rc.left) / rc.width * 396, y = (e.clientY - rc.top) / rc.height * 516;
      const c = garagePv.robot.center();
      const dx = c.x - x, dy = c.y - y, d = Math.hypot(dx, dy) || 1;
      if (d < 160) { garagePv.robot.applyImpulse(dx / d * 900, -500, BR.PART.CHEST); sfx('shove'); BR.Fx && sfx('clank'); }
    });
    const renderWho = () => {
      wt.innerHTML = '';
      [['Player 1', 0], ['Player 2', 1]].forEach(([n, i]) => { const b = h('button', '', n); b.className = 'btn small cut'; b.style.setProperty('--edge', BR.TEAM_COLORS[i]); if (i !== who) b.style.opacity = 0.5; b.onclick = () => { who = i; makePv(); sfx('ui_click'); renderWho(); renderGrid(); }; wt.appendChild(b); });
      nameEl.textContent = who === 0 ? "Player 1's robot" : "Player 2's robot";
    };
    const renderCats = () => {
      cats.innerHTML = '';
      for (const c of [...BR.CATEGORIES, { id: 'ach', name: 'Achievements' }]) {
        const b = h('button', c.id === cat ? 'on' : '', c.name);
        b.onclick = () => { cat = c.id; sfx('ui_click'); renderCats(); renderGrid(); };
        cats.appendChild(b);
      }
    };
    const itemPreview = (canvas, it) => {
      const ctx = canvas.getContext('2d');
      const lo = Object.assign({}, save.equipped[who]);
      if (it.cat === 'head' || it.cat === 'body' || it.cat === 'paint' || it.cat === 'eye') lo[it.cat] = it.id;
      if (it.cat === 'trail') {
        const col = { trail_smoke: '#8a8f9e', trail_spark: '#ffd25a', trail_neon: BR.TEAM_COLORS[who], trail_stars: '#f5c542', trail_fire: '#ff7a1f', trail_bolts: '#b8c2d4' }[it.id];
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 18; i++) { ctx.globalAlpha = 1 - i / 18; const g = BR.Fx.glowSprite(col, 16); ctx.drawImage(g, 150 - i * 7 - 12, 92 + Math.sin(i * 0.6) * 18 - 12, 24, 24); }
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      }
      const s = it.cat === 'head' || it.cat === 'eye' ? 3.6 : 2.1;
      const pr = previewRobot(lo, { x: 96, y: it.cat === 'head' || it.cat === 'eye' ? 250 : 130, color: BR.TEAM_COLORS[who], scale: s });
      if (it.cat === 'dance') { pr.robot.danceId = it.id; settle(pr.robot, 50); }
      if (it.cat === 'head' || it.cat === 'eye') { ctx.save(); ctx.translate(0, 0); pr.robot.draw(ctx, 1); ctx.restore(); }
      else pr.robot.draw(ctx, 1);
    };
    const renderGrid = () => {
      grid.innerHTML = '';
      grid.className = cat === 'ach' ? 'ach-list' : 'grid';
      if (cat === 'ach') {
        for (const a of BR.ACHIEVEMENTS) {
          const done = save.ach.includes(a.id);
          const [v, mx] = a.prog(save, save.stats);
          const reward = BR.CATALOG.find((i) => i.ach === a.id);
          const row = h('div', 'ach cut' + (done ? ' done' : ''));
          row.innerHTML = `<div class="ai">${done ? '🏆' : '🔒'}</div><div><div class="an">${a.name}</div><div class="ad">${a.desc} — Reward: <b style="color:#f5c542">${reward ? reward.name : ''}</b></div></div><div class="bar"><i style="width:${Math.min(100, v / mx * 100)}%"></i></div><div class="val" style="font:20px var(--title);color:${done ? '#f5c542' : '#8a97b4'}">${F(Math.min(v, mx))}/${F(mx)}</div>`;
          grid.appendChild(row);
        }
        return;
      }
      const items = BR.CATALOG.filter((i) => i.cat === cat);
      if (cat === 'head' || cat === 'body' || cat === 'trail') items.unshift({ id: null, cat, name: 'None', rarity: 'common', price: 0, none: true });
      items.forEach((it, idx) => {
        const owned = it.none || save.owned.includes(it.id);
        const eq = save.equipped[who][cat] === it.id;
        const locked = it.ach && !owned;
        const card = h('div', `item cut ${it.rarity}${eq ? ' equipped' : ''}${!owned && !locked && save.coins < it.price ? ' cant' : ''}`);
        card.style.animationDelay = idx * 0.025 + 's';
        card.appendChild(h('div', 'rar', BR.RARITY[it.rarity].name));
        const pc = h('canvas'); pc.width = 192; pc.height = 184; card.appendChild(pc);
        card.appendChild(h('div', 'nm', it.name));
        const pr = h('div', 'pr');
        if (eq) pr.innerHTML = '<span class="badge eq">EQUIPPED</span>';
        else if (owned) pr.innerHTML = '<span class="badge own">OWNED</span>';
        else if (locked) pr.innerHTML = '<span class="badge lock">🔒 ACHIEVEMENT</span>';
        else pr.innerHTML = coinHtml(it.price);
        card.appendChild(pr);
        card.addEventListener('mouseenter', () => sfx('ui_hover'));
        card.onclick = () => {
          if (it.none) { BR.unequip(save, who, cat); BR.writeSave(save); sfx('ui_click'); afterChange(); return; }
          if (owned) { BR.equip(save, who, it.id); BR.writeSave(save); sfx('ui_click'); afterChange(); if (cat === 'dance') { garagePv.robot.danceId = it.id; setTimeout(() => garagePv && (garagePv.robot.danceId = null), 2500); } return; }
          if (locked) { const a = BR.ACHIEVEMENTS.find((x) => x.id === it.ach); UI.toast('Unlocked by achievement: ' + a.name + ' — ' + a.desc); sfx('ui_back'); return; }
          const res = BR.buy(save, it.id);
          if (!res.ok) { UI.toast(res.reason === 'coins' ? 'Not enough bolts — play and earn more!' : "Can't do that"); sfx('ui_back'); return; }
          BR.equip(save, who, it.id); BR.writeSave(save);
          refreshCoins(true); sfx('buy'); sfx('coin');
          if (it.rarity === 'legend') revealLegend(it); else UI.toast('Purchased: ' + it.name);
          afterChange();
        };
        grid.appendChild(card);
        itemPreview(pc, it);
      });
    };
    const afterChange = () => {
      garagePv.robot.loadout = save.equipped[who];
      renderGrid();
      BR.P.impulse(garagePv.robot.pts[0], 0, -300);
    };
    const revealLegend = (it) => {
      const ov = h('div', 'reveal');
      ov.appendChild(h('div', 'burst'));
      const card = h('div', 'card cut');
      const c2 = h('canvas'); c2.width = 440; c2.height = 440;
      card.appendChild(c2);
      card.appendChild(h('h2', '', it.name));
      card.appendChild(h('div', 'kind', 'New legendary item! Click to continue'));
      ov.appendChild(card);
      ov.onclick = () => ov.remove();
      el.appendChild(ov);
      const lo = Object.assign({}, save.equipped[who]);
      const pr = previewRobot(lo, { x: 220, y: 330, color: BR.TEAM_COLORS[who], scale: 4.4 });
      pr.robot.draw(c2.getContext('2d'), 1);
      BR.Fx.flash('#f5c542', 0.35);
    };
    renderWho(); renderCats(); renderGrid();
    const back = btn('Back', '↩', 'small', () => show(titleScreen, { wipe: true }));
    back.classList.add('back'); back.style.left = '40px'; back.style.bottom = '18px';
    el.appendChild(back);
    // live preview loop hook
    const ctx = cv.getContext('2d');
    UI.garageTick = (dt) => {
      if (!garagePv) return;
      const W = garagePv.world, r = garagePv.robot;
      const steps = Math.min(8, Math.round(dt * 120));
      const it = BR.emptyIntent();
      for (let i = 0; i < steps; i++) { r.update(1 / 120, it, W); W.time += 1 / 120; }
      r.aim = r.aimVis = Math.sin(W.time * 0.7) * 0.3 + (r.facing > 0 ? 0 : Math.PI);
      ctx.setTransform(2, 0, 0, 2, 0, 0);
      const g = ctx.createRadialGradient(198, 300, 20, 198, 300, 300);
      g.addColorStop(0, 'rgba(245,197,66,.09)'); g.addColorStop(0.6, 'rgba(16,20,34,1)'); g.addColorStop(1, 'rgba(8,11,20,1)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 396, 516);
      // pedestal
      ctx.fillStyle = '#05070c'; ctx.beginPath(); ctx.ellipse(198, 452, 150, 24, 0, 0, 6.283); ctx.fill();
      ctx.fillStyle = '#1c2438'; ctx.beginPath(); ctx.ellipse(198, 450, 146, 20, 0, 0, 6.283); ctx.fill();
      ctx.strokeStyle = BR.TEAM_COLORS[who]; ctx.lineWidth = 2; ctx.globalAlpha = 0.6 + Math.sin(W.time * 3) * 0.3; ctx.beginPath(); ctx.ellipse(198, 450, 140, 17, 0, 0, 6.283); ctx.stroke(); ctx.globalAlpha = 1;
      for (let i = 0; i < 3; i++) { const y = (W.time * 60 + i * 150) % 450; ctx.fillStyle = 'rgba(34,229,255,.06)'; ctx.fillRect(0, y, 396, 2); }
      if (BR.drawTrail && r.loadout.trail === 'trail_neon') BR.drawTrail(ctx, r);
      r.draw(ctx, 1);
    };
    return { el, cleanup() { garagePv = null; UI.garageTick = null; } };
  }

  // =====================================================================
  // MATCH FLOW + HUD
  // =====================================================================
  let match = null, hud = null, lastCfg = null;
  UI.debugStart = (cfg) => startMatch(cfg); // console / test hook
  function startMatch(cfg) {
    if (BR.Net && BR.Net.connected) { cfg = BR.Net.prepareStart(cfg); if (!cfg) { UI.toast && UI.toast(BR.t ? BR.t('The host starts the next match') : 'The host starts the next match'); return; } }
    closeDraft();
    lastCfg = cfg;
    wipe();
    later(() => {
      if (current && current.cleanup) current.cleanup();
      root.innerHTML = '';
      if (BR.Net) BR.Net.beginMatch(cfg);
      match = BR.Match.create(Object.assign({ liveDraft: true }, cfg));
      match.onEvent = cfg._net && BR.Net ? BR.Net.realRng(onMatchEvent) : onMatchEvent;
      hud = buildHud();
      root.appendChild(hud.el);
      current = { el: hud.el };
      match.startRound();
      G.world = match.world;
      G.bindPlayers();
      if (BR.Net) BR.Net.matchBuilt(match);
      BR.Camera.reset(640, 360, 1); BR.Camera.focus = null;
      G.paused = false;
      G.setScene({
        live: true,
        update(dt) { if (match) match.step(dt); },
        frame() {
          if (!match || !hud) return;
          const gp = BR.readPad ? BR.readPad(0) : null;
          if (gp && gp.pause && !this.padPause && !draftEl) togglePause();
          this.padPause = gp && gp.pause;
          const pe = BR.padEdges(this.padPrev, gp); this.padPrev = gp;
          // ignore skip input for the first 0.3 s so a held fire click doesn't skip the replay
          if (match.state === 'replay' && BR.replaySkippable(match) && (BR.Input.pressed('Space') || BR.Input.pressed('Enter') || BR.Input.mouse.lp || pe.pick)) match.skipReplay();
          if (draftEl && match.state !== 'draft') closeDraft();
          if (draftEl && !G.paused) {
            if (pe.right && !draftBot) setHover(Math.min(draftEl.querySelectorAll('.dcard.sel').length - 1, draftHover + 1));
            if (pe.left && !draftBot) setHover(Math.max(0, draftHover < 0 ? 0 : draftHover - 1));
            if (pe.pick) { if (draftHover >= 0) pickCard(draftHover); else setHover(0); }
            for (let i = 1; i <= 7; i++) if (BR.Input.pressed('Digit' + i) || BR.Input.pressed('Numpad' + i)) pickCard(i - 1);
            const nCards = draftEl.querySelectorAll('.dcard.sel').length;
            if (!draftBot && (BR.Input.pressed('ArrowRight') || BR.Input.pressed('KeyD'))) setHover(Math.min(nCards - 1, draftHover + 1));
            if (!draftBot && (BR.Input.pressed('ArrowLeft') || BR.Input.pressed('KeyA'))) setHover(Math.max(0, draftHover < 0 ? 0 : draftHover - 1));
            if ((BR.Input.pressed('Enter') || BR.Input.pressed('Space')) && draftHover >= 0) pickCard(draftHover);
          }
          if ((BR.Input.pressed('Escape') || BR.Input.pressed('KeyP')) && !document.querySelector('.settings-panel')) togglePause();
          hud.tick();
        },
        onBlur() { if (BR.Net && BR.Net.lockActive()) return; if (match && !G.paused && match.state !== 'matchEnd') togglePause(); },
      });
    });
  }
  G = null;
  function onMatchEvent(type, d) {
    if (!hud) return;
    if (type === 'roundStart') {
      G.world = match.world; BR.Fx.world = match.world;
      if (G.bindPlayers) G.bindPlayers();
      BR.Camera.reset(640, 360, 1); BR.Camera.focus = null;
      hud.rebuildScores();
    } else if (type === 'kill') {
      hud.feed(d);
    } else if (type === 'duel') {
      hud.duel();
    } else if (type === 'ruleCard') {
      hud.rule(d);
    } else if (type === 'count') {
      hud.count(F(d)); sfx('count');
    } else if (type === 'go') {
      hud.count(match.mode === 'survival' ? 'SURVIVE!' : 'FIGHT!', true); sfx('go');
    } else if (type === 'roundEnd') {
      const col = d.winner === null || d.winner === undefined ? '#8a97b4' : match.keyColor(d.winner);
      hud.banner(d.winner === null || d.winner === undefined ? 'DRAW!' : d.name + ' WINS!', col, 'ROUND ' + F(match.round));
      for (const r of match.world.robots) if (r.alive) { r.danceId = r.loadout.dance || 'dance_wave'; }
      sfx('win');
      hud.rebuildScores();
    } else if (type === 'matchEnd') {
      if (match.weeklyDone) setTimeout(() => UI.toast('📅 ' + BR.t('Weekly challenge done!') + ' +' + F(BR.WEEKLY_REWARD) + ' 🔩'), 2200);
      if (match.mode === 'daily' && match.parts.some((p) => p.human && p.slot === d.champion)) { if (BR.claimDaily(save, match.impl.d.date)) { BR.writeSave(save); setTimeout(() => UI.toast('Daily challenge complete! +120 bolts'), 2700); } }
      for (const r of match.world.robots) if (r.alive) r.danceId = r.loadout.dance || 'dance_wave';
      hud.banner(d.name + ' WINS!', match.keyColor(d.champion), 'MATCH CHAMPION');
      BR.Fx.emit('confetti', BR.Camera.x, BR.Camera.y - 300, { n: 160 });
      sfx('win');
      setTimeout(() => showResults(), 2600);
    } else if (type === 'survivalEnd') {
      hud.banner('DESTROYED!', '#ff3b5c', 'You reached wave ' + F(d.wave));
      setTimeout(() => showResults(d), 2400);
    } else if (type === 'wave') {
      hud.banner(d.boss ? 'BOSS INCOMING!' : 'WAVE ' + F(d.wave), d.boss ? '#ff3b5c' : '#ff8a1f', d.boss ? 'Wave ' + F(d.wave) : 'Get ready…');
    } else if (type === 'waveClear') {
      BR.Fx.emit('text', BR.Camera.x, BR.Camera.y - 120, { text: '+' + F(15) + ' bolts', color: '#f5c542', size: 34 });
      sfx('coin');
    } else if (type === 'sudden') {
      hud.sudden();
    } else if (type === 'replay') {
      hud.replay();
    } else if (type === 'draft') {
      showDraft();
    } else if (type === 'drafted') {
      hud.rebuildScores();
      onDrafted(d);
    } else if (type === 'draftDone') {
      closeDraft();
    }
  }
  // ---------- Arsenal: shared card draft — one row of cards, everyone takes turns, taken cards get stamped ----------
  let draftEl = null, draftSlot = null, draftHover = -1, draftPv = null, draftBusy = false, draftBot = null;
  // drop every piece of draft state (called when a match starts or is left)
  function closeDraft() { if (draftEl) draftEl.remove(); draftEl = null; draftSlot = null; draftHover = -1; draftPv = null; draftBusy = false; draftBot = null; }
  // card family from what it changes: weapon (cyan), body (lime), defence (gold)
  const CAT_KEYS = { body: ['maxHp', 'speedMul', 'extraJumps', 'jumpMul', 'scale', 'regen', 'secondWind', 'lifesteal'], guard: ['blockDur', 'blockCd', 'mirror', 'shove', 'shoveCd'] };
  function cardCat(c) {
    if (c._cat) return c._cat;
    const a = BR.baseLoadoutStats(), b = BR.baseLoadoutStats(); c.apply(b);
    const ch = Object.keys(a).filter((k) => a[k] !== b[k]);
    const score = (keys) => ch.filter((k) => keys.includes(k)).length;
    const g = score(CAT_KEYS.guard), bo = score(CAT_KEYS.body), w = ch.length - g - bo;
    c._cat = g > 0 && g >= w ? 'guard' : bo > w ? 'body' : 'weapon';
    return c._cat;
  }
  const CAT_LABEL = { weapon: 'WEAPON', body: 'BODY', guard: 'DEFENCE' };
  function partName(slot) { const p = match.parts.find((q) => q.slot === slot); return p ? p.name : '?'; }
  function partColor(slot) { const p = match.parts.find((q) => q.slot === slot); return p ? match.keyColor(match.teams ? p.team : p.slot) : '#fff'; }
  function stampCard(card, slot, fresh) {
    card.classList.remove('hot', 'dim'); card.classList.add('taken');
    if (fresh) card.classList.add('fresh');
    const st = h('div', 'stamp'); st.textContent = partName(slot);
    st.style.setProperty('--c', partColor(slot)); card.style.setProperty('--pc', partColor(slot));
    card.appendChild(st);
  }
  function showDraft() {
    if (draftEl) draftEl.remove();
    draftEl = null; draftBusy = false; draftBot = null;
    const imp = match && match.impl;
    if (!imp || !imp.offers) return;
    const slots = Object.keys(imp.offers).map(Number).sort((x, y) => x - y);
    let botP = imp.botTurn || null;
    if (!slots.length && !botP) return;
    const isCards = match.mode === 'cards' && imp.board;
    draftSlot = slots.length ? slots[0] : null;
    // online: the friend's turn shows like a bot's turn here; their pick arrives with their keys
    if (draftSlot !== null && BR.Net && BR.Net.lockActive()) { const pp = match.parts.find((p) => p.slot === draftSlot); if (pp && pp.human && !BR.Net.isLocalPart(pp)) { botP = pp; draftSlot = null; } }
    const pickerSlot = draftSlot !== null ? draftSlot : botP.slot;
    const part = match.parts.find((p) => p.slot === pickerSlot);
    const offer = draftSlot !== null ? imp.offers[draftSlot] : [];
    const col = partColor(pickerSlot);
    const el = h('div', 'screen draft');
    el.style.setProperty('--pc', col);
    el.appendChild(h('div', 'screen-bg draft-bg'));
    el.appendChild(h('div', 'draft-rays'));
    const cv = h('canvas', 'draft-cv'); cv.width = 1280; cv.height = 720;
    el.appendChild(cv);
    const head = h('div', 'draft-head', '<div class="round"></div><h1></h1><p></p>');
    head.querySelector('.round').textContent = 'ROUND ' + F(match.round);
    head.querySelector('h1').textContent = draftSlot !== null ? part.name + ' — PICK A CARD' : part.name + ' is picking…';
    head.querySelector('h1').style.color = col;
    head.querySelector('p').textContent = draftSlot !== null ? 'Press 1–7 or click a card' : 'Cards someone takes are gone for everyone after';
    if (isCards) { const rules = h('div', 'draft-rules'); rules.textContent = BR.t('Kill +2 • Round win +5 • Every 10 s alive +1 • First to {n} points').replace('{n}', F(match.winsTarget)); head.appendChild(rules); }
    // board = the shared row; offer = the cards you may take now
    const board = isCards ? imp.board : offer;
    if (isCards) {
      const ord = h('div', 'draft-order');
      ord.appendChild(h('span', 'lbl', match.round <= 1 ? 'Random order' : 'Lowest score picks first'));
      const doneSet = new Set(Object.values(imp.takenBy));
      for (const q of imp.order) {
        const chip = h('span', 'chip' + (q.slot === pickerSlot ? ' now' : doneSet.has(q.slot) && !imp.queue.includes(q) ? ' done' : ''));
        chip.textContent = q.name + ' ' + F(match.scores[imp.key(q)] || 0);
        chip.style.setProperty('--c', match.keyColor(imp.key(q)));
        ord.appendChild(chip);
      }
      if (imp.sitOut !== null && imp.sitOut !== undefined) {
        const lead = match.parts.filter((p) => imp.key(p) === imp.sitOut);
        for (const q of lead) { const chip = h('span', 'chip out'); chip.textContent = '👑 ' + q.name + ' ' + F(match.scores[imp.key(q)] || 0); chip.style.setProperty('--c', match.keyColor(imp.key(q))); chip.title = 'Leader sits out'; ord.appendChild(chip); }
        ord.appendChild(h('span', 'lbl', 'Leader sits out'));
        ord.title = BR.t('The leader skips this draft so the others can catch up');
      }
      head.appendChild(ord);
    }
    el.appendChild(head);
    const faces = !!(BR.CardArt && BR.CardArt.face);
    const n = board.length;
    let W = n > 6 ? 134 : n > 5 ? 158 : 178, H = n > 6 ? 240 : n > 5 ? 250 : 272, gap = n > 6 ? 6 : 14, tilt = n > 6 ? 1.6 : 2.6, sag = n > 6 ? 5 : 7;
    // sticker cards keep their own proportions; the row shrinks to fit, hover blows one up to read
    if (faces) { W = Math.min(196, Math.floor((1240 - (n - 1) * 6) / n)); H = Math.round(W * BR.CardArt.CH / BR.CardArt.CW); gap = n > 6 ? 6 : 12; tilt = n > 6 ? 2 : 3; sag = n > 6 ? 4 : 6; }
    let pick = 0;
    board.forEach((c, i) => {
      const k = i - (n - 1) / 2;
      const can = offer.some((o) => o.id === c.id);
      const takenBy = isCards ? imp.takenBy[c.id] : undefined;
      const card = h('div', 'dcard' + (faces ? ' face' : '') + (can ? ' sel' : ' nosel') + (faces ? '' : ' cut') + ' cat-' + cardCat(c) + (n > 5 ? ' small' : '') + (!can && takenBy === undefined && draftSlot !== null ? ' locked' : ''));
      const x = 640 + k * (W + gap) - W / 2, y = (faces ? 178 : 150) + k * k * sag;
      card.style.cssText = 'left:' + x + 'px;top:' + y + 'px;width:' + W + 'px;height:' + H + 'px;--rot:' + (k * tilt) + 'deg;animation-delay:' + (i * 0.05) + 's';
      card.dataset.id = c.id;
      const owned = draftSlot !== null ? part.cards.filter((x) => x === c.id).length : 0;
      if (faces) {
        card.innerHTML = '<img class="fimg" draggable="false">' + (can ? '<div class="dk">' + (++pick) + '</div>' : '') + (owned ? '<div class="owned">×' + (owned + 1) + '</div>' : '') + '<div class="shine"></div>';
        const im = card.querySelector('.fimg'); im.src = BR.CardArt.face(c, cardCat(c));
        im.alt = BR.t(c.name) + ': ' + c.pros.concat(c.cons).map((t) => BR.t(t)).join(', ');
        BR.CardArt.fontsReady.then(() => { if (im.isConnected) im.src = BR.CardArt.face(c, cardCat(c)); });
      } else {
      card.innerHTML = '<div class="band"></div>' + (can ? '<div class="dk">' + (++pick) + '</div>' : '') + (BR.CardArt && BR.CardArt.has(c.id) ? '<div class="art"><img alt="" draggable="false"><span class="ico">' + c.icon + '</span></div>' : '<div class="medal"><div class="ring"></div><div class="di">' + c.icon + '</div></div>') + '<h2></h2><ul></ul>' + (owned ? '<div class="owned">×' + (owned + 1) + '</div>' : '') + '<div class="shine"></div>';
      card.querySelector('.band').textContent = CAT_LABEL[cardCat(c)];
      const img = card.querySelector('.art img'); if (img) img.src = BR.CardArt.url(c.id, cardCat(c));
      card.querySelector('h2').textContent = c.name;
      const ul = card.querySelector('ul');
      for (const t of c.pros) { const li = h('li', 'pro'); li.textContent = t; ul.appendChild(li); }
      for (const t of c.cons) { const li = h('li', 'con'); li.textContent = t; ul.appendChild(li); }
      }
      if (takenBy !== undefined) stampCard(card, takenBy, false);
      if (can) {
        const idx = pick - 1;
        card.addEventListener('mouseenter', () => setHover(idx));
        card.addEventListener('mouseleave', () => { if (draftHover === idx) setHover(-1); });
        card.addEventListener('click', () => pickCard(idx));
      }
      el.appendChild(card);
    });
    if (part.cards.length) {
      const own = h('div', 'draft-own');
      own.appendChild(h('span', '', draftSlot !== null ? 'Your cards' : part.name));
      for (const id of part.cards) { const c = BR.CARD_BY_ID[id]; const chip = h('span', 'chip cat-' + cardCat(c)); chip.textContent = c.icon + ' ' + c.name; own.appendChild(chip); }
      { const s = BR.statsFromCards(part.cards), sm = h('span', 'chip build'); sm.setAttribute('data-no-i18n', ''); sm.textContent = '❤ ' + F(Math.round(s.maxHp)) + '   💥 ' + F(Math.round(s.dmg * s.pellets)) + '   ⚡ ' + F(Math.round(s.rate * 10) / 10) + '/s   🔫 ' + F(s.ammo); own.appendChild(sm); }
      el.appendChild(own);
    }
    if (botP && !(BR.Net && BR.Net.lockActive()) && imp.skipBots) {
      const sk = btn(imp.skip ? 'Skipping…' : 'Skip', '⏭', 'small', () => { imp.skipBots(); sk.classList.add('on'); }); sk.classList.add('draft-skip'); sk.title = 'Space'; el.appendChild(sk);
    }
    root.appendChild(el);
    draftEl = el;
    // the picker's robot stands under the row and reaches for the card it is looking at
    const world = BR.makeWorld([{ x: -400, y: 700, w: 2080, h: 80 }]);
    const r = new BR.Robot({ id: 77, slot: part.slot, x: 640, y: 560, loadout: part.loadout, color: col, scale: 3.6 });
    r.cardStats = null;
    world.robots.push(r);
    for (let i = 0; i < 90; i++) { r.update(1 / 120, BR.emptyIntent(), world); world.time += 1 / 120; }
    draftPv = { world, r, cv, ctx: cv.getContext('2d'), t: 0, grab: 0, col };
    if (botP) draftBot = { t: 0.5, next: 0.6 + Math.random() * 0.5, seen: 0 };
    setHover(-1);
    sfx('ui_open');
  }
  function cardEls() { return draftEl ? [...draftEl.querySelectorAll(draftBot ? '.dcard:not(.taken)' : '.dcard.sel')] : []; }
  function cardCenter(i) {
    const el = cardEls()[i];
    if (!el) return null;
    const x = parseFloat(el.style.left) + el.offsetWidth / 2, y = parseFloat(el.style.top) + el.offsetHeight * 0.85;
    return { x, y };
  }
  function setHover(i) {
    draftHover = i;
    if (!draftEl) return;
    cardEls().forEach((c, k) => { c.classList.toggle('hot', k === i); c.classList.toggle('dim', i >= 0 && k !== i && !draftBusy); });
    if (i >= 0) sfx('ui_hover', { vol: draftBot ? 0.4 : 0.8 });
  }
  // a card was taken: stamp it where it lies (bots' picks play out here)
  function onDrafted(d) {
    if (!draftEl) return;
    const card = draftEl.querySelector('[data-id="' + d.id + '"]');
    if (!card || card.classList.contains('taken')) return;
    stampCard(card, d.slot, true);
    draftBot = null;
    draftEl.querySelectorAll('.dim').forEach((c) => c.classList.remove('dim'));
    sfx('buy', { vol: 0.7 });
    if (BR.Fx) BR.Fx.flash(partColor(d.slot), 0.08);
  }
  UI.draftTick = (dt) => {
    if (!draftPv || !draftEl) return;
    if (draftBot && BR.Input.pressed && (BR.Input.pressed('Space') || BR.Input.pressed('Enter')) && match && match.impl && match.impl.skipBots && !(BR.Net && BR.Net.lockActive())) { match.impl.skipBots(); const b = draftEl.querySelector('.draft-skip'); if (b) b.classList.add('on'); }
    const P = draftPv, r = P.r, W = P.world;
    P.t += dt;
    // a bot "thinks": its pointer wanders over the free cards before it grabs one
    if (draftBot) {
      draftBot.t += dt;
      const n = cardEls().length;
      // like a person: rest on a card for a moment, glance at a neighbour, come back, then settle on the pick
      const imp = match && match.impl, els = cardEls();
      const left = imp && imp.wait ? imp.wait : 0;
      const want = imp && imp.botChoice ? els.findIndex((c) => c.dataset.id === imp.botChoice) : -1;
      if (n && want >= 0 && left < 0.5) { if (draftHover !== want) setHover(want); }
      else if (n && draftBot.t > draftBot.next) {
        draftBot.t = 0; draftBot.seen++;
        draftBot.next = 0.3 + Math.random() * 0.4;
        let k;
        if (draftHover < 0) k = Math.floor(Math.random() * n);
        else if (want >= 0 && Math.random() < 0.4) k = want; // keeps drifting back to the one it likes
        else k = Math.max(0, Math.min(n - 1, draftHover + (Math.random() < 0.5 ? -1 : 1) * (Math.random() < 0.8 ? 1 : 2)));
        if (k === draftHover) draftBot.next *= 0.6; else setHover(k);
      }
    }
    const it = BR.emptyIntent();
    const tgt = draftHover >= 0 ? cardCenter(draftHover) : null;
    it.hasAim = true;
    it.aimX = tgt ? tgt.x : 640 + Math.sin(P.t * 0.8) * 200; it.aimY = tgt ? tgt.y : 260;
    const steps = Math.min(6, Math.max(1, Math.round(dt * 120)));
    for (let k = 0; k < steps; k++) { r.update(1 / 120, it, W); W.time += 1 / 120; }
    // keep the presenter robot centre stage
    const dxc = 640 - r.pts[BR.PART.PELVIS].x;
    if (Math.abs(dxc) > 0.5) for (const p of r.pts) { p.x += dxc; p.px += dxc; p.ox += dxc; }
    const ctx = P.ctx;
    ctx.clearRect(0, 0, 1280, 720);
    // spotlight in the picker's colour
    const g = ctx.createRadialGradient(640, 700, 20, 640, 700, 440);
    g.addColorStop(0, P.col + '44'); g.addColorStop(1, P.col + '00');
    ctx.fillStyle = g; ctx.fillRect(0, 280, 1280, 440);
    r.draw(ctx, 1);
    // energy tether from the hand to the hovered card
    if (tgt) {
      P.grab = Math.min(1, P.grab + dt * 5);
      const hnd = r.pts[BR.PART.HAND_F];
      const mx = (hnd.x + tgt.x) / 2 + Math.sin(P.t * 6) * 18, my = Math.min(hnd.y, tgt.y) - 40;
      ctx.globalCompositeOperation = 'lighter';
      for (const [w, a] of [[14, 0.15], [6, 0.45], [2, 1]]) {
        ctx.strokeStyle = 'rgba(159,232,255,' + a * P.grab + ')'; ctx.lineWidth = w; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(hnd.x, hnd.y); ctx.quadraticCurveTo(mx, my, tgt.x, tgt.y); ctx.stroke();
      }
      const gl = BR.Fx.glowSprite('#9fe8ff', 30);
      ctx.globalAlpha = P.grab; ctx.drawImage(gl, hnd.x - 26, hnd.y - 26, 52, 52); ctx.drawImage(gl, tgt.x - 34, tgt.y - 34, 68, 68);
      for (let k = 0; k < 6; k++) { const q = ((P.t * 1.6 + k / 6) % 1); const x = (1 - q) * (1 - q) * hnd.x + 2 * (1 - q) * q * mx + q * q * tgt.x, y = (1 - q) * (1 - q) * hnd.y + 2 * (1 - q) * q * my + q * q * tgt.y; ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 1.5, y - 1.5, 3, 3); }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    } else P.grab = Math.max(0, P.grab - dt * 6);
  };
  function pickCard(i) {
    if (!draftEl || draftBusy || draftBot || !match || !match.impl || !match.impl.offers || !match.impl.offers[draftSlot]) return;
    const c = match.impl.offers[draftSlot][i];
    if (!c) return;
    draftBusy = true;
    setHover(i);
    const el = cardEls()[i];
    draftEl.querySelectorAll('.dcard').forEach((n) => { if (n !== el && !n.classList.contains('taken')) n.classList.add('dim'); });
    el.classList.add('picked');
    // the chosen card pops forward, then gets stamped with your name where it lies
    el.animate([
      { transform: 'translateY(0) rotate(var(--rot)) scale(1.05)' },
      { transform: 'translateY(-60px) rotate(0deg) scale(1.22)', offset: 0.5 },
      { transform: 'translateY(0) rotate(var(--rot)) scale(1)' },
    ], { duration: 700, easing: 'cubic-bezier(.3,.9,.3,1)' });
    sfx('buy');
    const slot = draftSlot;
    const online = BR.Net && BR.Net.lockActive();
    if (online) BR.Net.queuePick(c.id);
    setTimeout(() => {
      if (draftPv) { draftPv.r.danceId = 'dance_flex'; if (BR.Fx) BR.Fx.flash('#f5c542', 0.12); }
      sfx('parry', { vol: 0.6 });
      if (!match || !match.impl) return;
      el.classList.remove('picked');
      if (online) return; // applied on the same tick on both computers (UI.netChoose)
      match.impl.choose(slot, c.id);
      draftBusy = false; draftSlot = null;
      // without the live draft (tests / old saves) move straight on
      if (match && match.impl.offers && Object.keys(match.impl.offers).length && !match.impl.live) showDraft();
    }, 650);
  }
  UI.netStart = (cfg) => startMatch(Object.assign({}, cfg, { _remote: true }));
  UI.netMenu = () => quitToMenu(true);
  UI.netDropout = (kind) => {
    if (!match || match.finished || match.state === 'matchEnd') return false;
    const p = match.parts.find((q) => q.kind === kind); if (!p) return false;
    p.kind = 'bot'; p.human = false; p.diff = p.diff || 'med';
    for (const r of match.world.robots) if (r.part === p) { r.player = null; r.isBot = true; r.brain = new BR.Bot(r, p.diff); }
    if (G.bindPlayers) G.bindPlayers();
    UI.toast(BR.t('Your friend dropped out: a bot took over their robot'));
    return true;
  };
  UI.netChoose = (slot, id) => { if (!match || !match.impl || !match.impl.choose) return; match.impl.choose(slot, id); if (slot === draftSlot) { draftBusy = false; draftSlot = null; } };
  function togglePause() {
    if (!match || match.state === 'matchEnd') return;
    G.paused = !G.paused;
    if (G.paused) {
      sfx('ui_open');
      const layer = h('div', 'screen'); layer.id = 'pause';
      layer.appendChild(h('div', 'screen-bg'));
      const p = h('div', 'center-panel cut');
      p.appendChild(h('h1', '', 'Paused'));
      p.appendChild(btn('Resume', '▶', 'primary', () => togglePause()));
      if (!(BR.Net && BR.Net.connected) && lastCfg) p.appendChild(btn('Restart match', '↻', '', () => { G.paused = false; const l = document.getElementById('pause'); if (l) l.remove(); startMatch(lastCfg); }));
      p.appendChild(btn('Settings', '⚙️', '', () => openSettings()));
      if (Clip.supported()) p.appendChild(btn(Clip.rec ? 'Stop & save clip' : 'Record a clip (F8)', '🎥', '', () => { togglePause(); Clip.toggle(); }));
      if (lastCfg && lastCfg.slots) { const kh = keysHint(lastCfg.slots); kh.classList.add('pause-keys'); layer.appendChild(kh); }
      p.appendChild(btn('Quit to menu', '✖', 'danger', () => { G.paused = false; quitToMenu(); }));
      layer.appendChild(p);
      document.getElementById('ui').appendChild(layer);
    } else {
      const l = document.getElementById('pause'); if (l) l.remove();
      sfx('ui_back');
    }
  }
  // ---------- training: 8 short lessons in a safe room ----------
  function startTraining() {
    wipe();
    later(() => {
      if (current && current.cleanup) current.cleanup();
      root.innerHTML = '';
      match = null; hud = null;
      const world = BR.makeWorld([
        { x: 80, y: 600, w: 1120, h: 140, style: 'arena' }, { x: 40, y: 140, w: 40, h: 600, style: 'arena' }, { x: 1200, y: 120, w: 40, h: 620, style: 'arena' },
        { x: 480, y: 430, w: 300, h: 14, oneWay: true }, { x: 960, y: 470, w: 150, h: 130, style: 'arena' },
      ]);
      world.arena = BR.ARENA_BY_ID.classic; world.view = { x: 0, y: 0, w: 1280, h: 720 }; world.arenaT = 0; world.hazards = []; world.spawns = [{ x: 300, y: 540 }];
      world.noCrates = true; world.teams = true;
      BR.Fx.world = world; BR.Fx.clear(); BR.Crates.reset(world); world.noCrates = true;
      const me = new BR.Robot({ id: 1, slot: 0, team: 0, x: 300, y: 540, loadout: save.equipped[0] });
      world.robots.push(me);
      G.world = world;
      const pl = { robot: me, scheme: 'solo' };
      BR.Camera.reset(640, 360, 1); BR.Camera.focus = null;
      const el = h('div', 'screen passive');
      const box = h('div', 'lesson cut', '<div class="ln"></div><h2></h2><p></p><div class="dots"></div>');
      el.appendChild(box);
      const quit = btn('Back', '↩', 'small', () => { G.paused = false; startAttract(); show(titleScreen, { wipe: true }); });
      quit.classList.add('back'); quit.style.pointerEvents = 'auto';
      el.appendChild(quit);
      root.appendChild(el);
      current = { el, coins: false };
      let li = 0, st = null, okT = 0, shootT = 0;
      const dummy = () => world.dummy;
      const setup = (L) => {
        world.robots = world.robots.filter((r) => r === me);
        world.dummy = null; world.crates = [];
        if (L.setup === 'crate') BR.Crates.spawn(world, BR.trainingCrateX(me.center().x), 'spark');
        if (L.setup === 'dummy' || L.setup === 'shooter') {
          const dm = new BR.Robot({ id: 2, slot: 1, team: 1, x: L.setup === 'shooter' ? 1080 : 900, y: 540, loadout: BR.defaultLoadout(1), isBot: true, name: 'Target', hp: 9999 });
          dm.isTarget = true; world.robots.push(dm); world.dummy = dm;
          if (L.setup === 'shooter') BR.giveWeapon(dm, 'spark');
          if (!me.weapon) BR.giveWeapon(me, 'spark');
          me.weapon.ammo = 99;
        }
      };
      const show1 = () => {
        const L = BR.LESSONS[li];
        box.querySelector('.ln').textContent = 'LESSON ' + F(li + 1) + ' / ' + F(BR.LESSONS.length);
        box.querySelector('h2').textContent = L.title;
        box.querySelector('p').textContent = L.hint;
        box.querySelector('.dots').innerHTML = BR.LESSONS.map((_, k) => '<i class="' + (k < li ? 'on' : k === li ? 'cur' : '') + '"></i>').join('');
        box.classList.remove('ok'); void box.offsetWidth; box.classList.add('pop');
        setup(L);
        st = L.start(me, world);
      };
      show1();
      G.paused = false;
      G.setScene({
        live: true,
        update(dt) {
          BR.Arena.update(dt, world);
          me.update(dt, G.playerIntent(pl), world);
          if (!me.alive) { // no dying in training
            world.robots = world.robots.filter((r) => r !== me);
            const n = new BR.Robot({ id: 1, slot: 0, team: 0, x: 300, y: 540, loadout: save.equipped[0] });
            const w0 = me.weapon; world.robots.unshift(n); pl.robot = n; Object.assign(me, n); world.robots[0] = me; me.weapon = w0;
          }
          // a thrown weapon would soft-lock the shoot/block/shove lessons: hand a new one back
          if (li < BR.LESSONS.length && BR.lessonWantsWeapon(BR.LESSONS[li]) && me.alive && !me.weapon) { BR.giveWeapon(me, 'spark'); me.weapon.ammo = 99; }
          const dm = dummy();
          if (dm) {
            const it = BR.emptyIntent();
            if (BR.LESSONS[li] && BR.LESSONS[li].setup === 'shooter') {
              // slow, telegraphed shots so a human can learn the timing
              shootT -= dt; it.hasAim = true; const c = me.center(); it.aimX = c.x; it.aimY = c.y;
              if (shootT < 0.35 && shootT + dt >= 0.35) { const m0 = dm.muzzle(); BR.Fx.emit('ring', m0.x, m0.y, { size: 30, color: '#ff3b5c', life: 0.3 }); sfx('beep', { vol: 0.4 }); }
              if (shootT <= 0) { shootT = 1.6; const m0 = dm.muzzle(), ang = Math.atan2(c.y - m0.y, c.x - m0.x); BR.spawnProj(world, 'bullet', m0.x, m0.y, Math.cos(ang) * 620, Math.sin(ang) * 620, { owner: dm, dmg: 5, kick: 200 }); sfx('shot_pistol', { x: m0.x }); }
            }
            dm.update(dt, it, world); dm.hp = dm.maxHp = 9999; if (!dm.alive) { dm.alive = true; dm.ctrl = 1; }
          }
          BR.Combat.step(dt, world);
          if (me.alive) me.hp = Math.max(me.hp, 40);
          world.time += dt;
          if (okT > 0) { okT -= dt; if (okT <= 0) { li++; if (li < BR.LESSONS.length) show1(); else finish(); } return; }
          if (li < BR.LESSONS.length && BR.LESSONS[li].check(me, world, st)) {
            okT = 0.9; box.classList.add('ok');
            const c = me.center(); BR.Fx.emit('ring', c.x, c.y, { size: 90, color: '#7dff5a' }); BR.Fx.emit('text', c.x, c.y - 80, { text: 'NICE!', color: '#7dff5a', size: 34 }); sfx('win');
          }
        },
        frame() { if (BR.Input.pressed('Escape')) quit.click(); },
      });
      function finish() {
        box.querySelector('.ln').textContent = 'TRAINING COMPLETE';
        box.querySelector('h2').textContent = 'You are ready!';
        let msg = 'Now go win some rounds.';
        if (!save.trained) { save.trained = true; save.coins += BR.TRAINING_REWARD; BR.writeSave(save); msg = '+' + F(BR.TRAINING_REWARD) + ' bolts'; }
        box.querySelector('p').textContent = msg;
        box.querySelector('.dots').innerHTML = BR.LESSONS.map(() => '<i class="on"></i>').join('');
        BR.Fx.emit('confetti', 640, 200, { n: 120 });
        okT = 1e9;
      }
    });
  }
  // practice range: every weapon on a rack, an unkillable dummy, a damage readout
  function startPractice() {
    wipe();
    later(() => {
      if (current && current.cleanup) current.cleanup();
      root.innerHTML = '';
      match = null; hud = null;
      const world = BR.makeWorld([
        { x: 80, y: 600, w: 1120, h: 140, style: 'arena' }, { x: 40, y: 140, w: 40, h: 600, style: 'arena' }, { x: 1200, y: 120, w: 40, h: 620, style: 'arena' },
        { x: 480, y: 430, w: 300, h: 14, oneWay: true },
      ]);
      world.arena = BR.ARENA_BY_ID.classic; world.view = { x: 0, y: 0, w: 1280, h: 720 }; world.arenaT = 0; world.hazards = []; world.spawns = [{ x: 300, y: 540 }];
      world.noCrates = true; world.teams = true;
      BR.Fx.world = world; BR.Fx.clear(); BR.Crates.reset(world); world.noCrates = true;
      const me = new BR.Robot({ id: 1, slot: 0, team: 0, x: 300, y: 540, loadout: save.equipped[0] });
      world.robots.push(me);
      const dm = new BR.Robot({ id: 2, slot: 1, team: 1, x: 900, y: 540, loadout: BR.defaultLoadout(1), isBot: true, name: 'Target', hp: 9999 });
      dm.isTarget = true; world.robots.push(dm);
      G.world = world;
      const pl = { robot: me, scheme: 'solo' };
      BR.Camera.reset(640, 360, 1); BR.Camera.focus = null;
      const el = h('div', 'screen passive');
      const rack = h('div', 'rack cut'); rack.style.pointerEvents = 'auto'; rack.setAttribute('data-no-i18n', '');
      const meter = h('div', 'dmeter cut'); meter.setAttribute('data-no-i18n', '');
      el.appendChild(rack); el.appendChild(meter);
      let cur = null, dealt = 0, last = 0, moving = false;
      const mv = btn('Dummy: standing', '🎯', 'small', () => { moving = !moving; mv.children[1].textContent = BR.t(moving ? 'Dummy: moving' : 'Dummy: standing'); }); mv.classList.add('dummy-btn'); mv.style.pointerEvents = 'auto'; el.appendChild(mv);
      const pickW = (id) => { BR.giveWeapon(me, id); if (me.weapon) me.weapon.ammo = me.weapon.def.ammo; cur = id; dealt = 0; for (const b of rack.children) b.classList.toggle('on', b.dataset.id === id); if (BR.save) { const u = save.stats.weaponsUsed || (save.stats.weaponsUsed = []); if (!u.includes(id)) u.push(id); } sfx('ui_click'); };
      const CLS = ['pistol', 'auto', 'shotgun', 'precision', 'explosive', 'energy', 'weird', 'melee'];
      for (const w of BR.WEAPONS.slice().sort((a, b) => CLS.indexOf(a.cls) - CLS.indexOf(b.cls))) { const b = h('button', 'rk cls-' + w.cls); b.dataset.id = w.id; b.textContent = BR.t(w.name); b.onclick = () => pickW(w.id); rack.appendChild(b); }
      const quit = btn('Back', '↩', 'small', () => { G.paused = false; startAttract(); show(titleScreen, { wipe: true }); });
      quit.classList.add('back'); quit.style.pointerEvents = 'auto';
      el.appendChild(quit);
      root.appendChild(el);
      current = { el, coins: false };
      pickW(BR.WEAPONS[0].id);
      G.paused = false;
      G.setScene({
        live: true,
        update(dt) {
          BR.Arena.update(dt, world);
          me.update(dt, G.playerIntent(pl), world);
          if (!me.alive || me.center().y > 900) { const c = cur; world.robots = world.robots.filter((r) => r !== me); const n = new BR.Robot({ id: 1, slot: 0, team: 0, x: 300, y: 540, loadout: save.equipped[0] }); Object.assign(me, n); world.robots.unshift(me); pl.robot = me; pickW(c); }
          // endless ammo: the point is to feel each gun
          if (me.weapon && me.weapon.ammo <= 0 && !(me.weapon.reloadT > 0)) me.weapon.ammo = me.weapon.def.ammo;
          if (!me.weapon && cur) pickW(cur);
          const before = dm.hp;
          { const di = BR.emptyIntent(); if (moving) { di.move = Math.sin(world.time * 0.9) > 0 ? 1 : -1; di.jump = Math.sin(world.time * 2.3) > 0.97; } dm.update(dt, di, world); }
          BR.Combat.step(dt, world);
          if (dm.hp < before) { if (!dealt) meter._f = world.time; dealt += before - dm.hp; last = world.time; }
          dm.hp = dm.maxHp = 9999; if (!dm.alive) { dm.alive = true; dm.ctrl = 1; }
          if (dm.center().y > 900 || dm.center().x < 0 || dm.center().x > 1280) { const n = new BR.Robot({ id: 2, slot: 1, team: 1, x: 900, y: 540, loadout: BR.defaultLoadout(1), isBot: true, name: 'Target', hp: 9999 }); n.isTarget = true; Object.assign(dm, n); }
          if (me.alive) me.hp = Math.max(me.hp, 40);
          world.time += dt;
          if (world.time - last > 3) dealt = 0;
          const W = BR.WEAPON_BY_ID ? BR.WEAPON_BY_ID[cur] : BR.WEAPONS.find((x) => x.id === cur);
          const dps = dealt ? dealt / Math.max(0.5, last - (meter._f || 0) + (W && W.rate ? 1 / W.rate : 0.3)) : 0;
          const wkl = (save.stats.wKills && save.stats.wKills[cur]) || 0;
          meter.textContent = BR.t(W ? W.name : '') + '  •  ' + BR.t('Your kills') + ': ' + F(wkl) + '  •  ' + BR.t('Damage') + ': ' + F(Math.round(dealt)) + '  •  ' + BR.t('DPS') + ': ' + F(Math.round(dps)) + (W ? '   (' + F(W.dmg || 0) + ' × ' + F(W.pellets || 1) + ' • ' + F(W.rate || 0) + '/s • ' + F(W.ammo || 0) + ')' : '');
        },
        frame() { if (BR.Input.pressed('Escape')) quit.click(); },
      });
    });
  }
  function quitToMenu(fromNet) {
    if (!fromNet && BR.Net && BR.Net.connected) BR.Net.leftMatch();
    closeDraft();
    if (match && !match.finished) match.finish();
    match = null; hud = null;
    const l = document.getElementById('pause'); if (l) l.remove();
    wipe();
    later(() => { startAttract(); show(titleScreen); });
  }
  function showResults(surv) {
    if (!match || match.resultsShown) return;
    const m = match;
    m.resultsShown = true;
    const layer = h('div', 'screen');
    layer.appendChild(h('div', 'screen-bg'));
    const p = h('div', 'center-panel cut results');
    const col = surv ? '#ff8a1f' : m.keyColor(m.champion);
    p.style.setProperty('--c', col); p.style.setProperty('--edge', col);
    p.appendChild(h('div', 'tag', 'MATCH // RESULT'));
    if (surv) { p.appendChild(h('h1', '', 'WAVE ' + F(surv.wave))); p.appendChild(h('div', 'kind', surv.isBest ? '🔥 New record!' : 'Best: wave ' + F(surv.best))); }
    else p.appendChild(h('h1', '', m.keyName(m.champion)));
    if (!surv) {
      const tb = h('div', 'table');
      const keys = Object.keys(m.scores).sort((a, b) => m.scores[b] - m.scores[a]);
      for (const k of keys) { const tr = h('div', 'tr', `<span>${m.keyName(+k)}</span><span>${F(m.scores[k])} ${m.mode === 'cards' ? 'pts' : 'rounds'}</span>`); tr.style.setProperty('--c', m.keyColor(+k)); tb.appendChild(tr); }
      p.appendChild(tb);
      const parts = m.parts.filter((q) => q.kind !== 'empty' && q.st);
      if (parts.length) {
        const st = (q) => q.st;
        const nm = (q) => BR.t(q.name || '');
        const top = (f) => { let b = null, bv = 0; for (const q of parts) { const v = f(st(q)); if (v > bv) { bv = v; b = q; } } return b ? [b, bv] : null; };
        const aw = [];
        const mvp = top((s) => s.kills * 100 + s.dmg); if (mvp) aw.push(['🏆', 'MVP', nm(mvp[0]), F(st(mvp[0]).kills) + ' ' + BR.t('kills')]);
        const dm = top((s) => s.dmg); if (dm) aw.push(['💥', 'Most damage', nm(dm[0]), F(Math.round(dm[1]))]);
        const ro = top((s) => s.ringouts); if (ro) aw.push(['👋', 'Ring-out king', nm(ro[0]), F(ro[1])]);
        const sv = top((s) => s.shoves); if (sv) aw.push(['✊', 'Shove master', nm(sv[0]), F(sv[1])]);
        const cl = top((s) => s.selfs * 2 + s.firstOut); if (cl) aw.push(['🤡', 'Clown of the match', nm(cl[0]), F(st(cl[0]).selfs + st(cl[0]).firstOut) + ' ' + BR.t('clumsy moments')]);
        const awards = h('div', 'awards');
        for (const [ic, t, who, v] of aw) { const a = h('div', 'aw'); a.innerHTML = '<i></i><b></b><span></span><small></small>'; a.children[0].textContent = ic; a.children[1].textContent = BR.t(t); a.children[2].textContent = who; a.children[3].textContent = v; awards.appendChild(a); }
        awards.setAttribute('data-no-i18n', '');
        p.appendChild(awards);
        const g = h('div', 'statgrid'); g.setAttribute('data-no-i18n', '');
        const head = ['', BR.t('Kills'), BR.t('Knock-offs'), BR.t('Damage'), BR.t('Shoves'), BR.t('Deaths')];
        for (const x of head) { const c = h('b'); c.textContent = x; g.appendChild(c); }
        for (const q of parts.sort((a, b) => st(b).kills - st(a).kills || st(b).dmg - st(a).dmg)) {
          const s = st(q), c0 = h('span', 'n'); c0.textContent = nm(q); c0.style.color = m.keyColor(m.scoreKey({ slot: q.slot, team: q.team })); g.appendChild(c0);
          for (const v of [s.kills, s.ringouts, Math.round(s.dmg), s.shoves, s.deaths]) { const c = h('span'); c.textContent = F(v); g.appendChild(c); }
        }
        const more = h('button', 'det-btn'); more.setAttribute('data-no-i18n', ''); more.textContent = BR.t('Show details') + ' ▾';
        more.onclick = () => { const on = p.classList.toggle('show-det'); more.textContent = BR.t(on ? 'Hide details' : 'Show details') + (on ? ' ▴' : ' ▾'); sfx('ui_click'); };
        p.appendChild(more);
        g.classList.add('det'); p.appendChild(g);
        if (m.moments && m.moments.length) {
          const mm = h('div', 'moments det'); mm.setAttribute('data-no-i18n', '');
          const t = h('b'); t.textContent = BR.t('Moments of the match'); mm.appendChild(t);
          for (const x of m.moments.slice(-4)) { const d = h('div'); d.textContent = '• ' + BR.t(x.k).replace('{n}', BR.t(x.n)); mm.appendChild(d); }
          p.appendChild(mm);
        }
      }
    }
    if (!surv && m.parts.some((q) => q.human) && m.parts.filter((q) => q.kind === 'bot').length && m.parts.filter((q) => q.kind === 'bot').every((q) => q.diff !== 'hard')) {
      const me = m.parts.filter((q) => q.human), won = me.some((q) => (m.teams ? q.team : q.slot) === m.champion);
      const lost = Object.keys(m.scores).filter((k) => !me.some((q) => String(m.teams ? q.team : q.slot) === k)).reduce((a, k) => a + (m.mode === 'cards' ? 0 : m.scores[k] || 0), 0);
      if (won && lost <= 1) p.appendChild(h('div', 'tip', '💡 Too easy? Try Hard bots in the roster'));
    }
    const earn = h('div', 'earn', '<span class="coin-ico"></span><span>+0</span>');
    p.appendChild(earn);
    if (m.xpGain) {
      const xb = h('div', 'xpbar'); xb.setAttribute('data-no-i18n', '');
      const lab = h('span', 'lv'), fill = h('i'), tx = h('small');
      const bar = h('div', 'bar'); bar.appendChild(fill); xb.appendChild(lab); xb.appendChild(bar); xb.appendChild(tx); p.appendChild(xb);
      let lv = m.xpBefore.level, cur = m.xpBefore.xp, left = m.xpGain;
      const paint = () => { lab.textContent = BR.t('Level') + ' ' + F(lv); fill.style.width = Math.min(100, cur / BR.xpNeed(lv) * 100) + '%'; tx.textContent = '+' + F(m.xpGain) + ' XP'; };
      paint();
      const xi = setInterval(() => { if (!xb.isConnected || left <= 0) { clearInterval(xi); return; } const step = Math.max(1, Math.ceil(m.xpGain / 40)); const d = Math.min(step, left); cur += d; left -= d; if (cur >= BR.xpNeed(lv)) { cur -= BR.xpNeed(lv); lv++; const up = (m.levelUps || []).find((u) => u.level === lv); const b = h('div', 'lvup'); b.textContent = BR.t('LEVEL UP!') + ' ' + F(lv) + (up ? '  +' + F(up.pay) + ' 🔩' : '') + (lv > 30 && lv % 5 === 0 ? '  ⭐' : '') + (up && up.item && BR.ITEM[up.item] ? '  🎁 ' + BR.t(BR.ITEM[up.item].name) : ''); xb.appendChild(b); sfx('ui_slam', { vol: 0.5 }); if (BR.Fx) BR.Fx.burstUi && BR.Fx.burstUi(); refreshCoins(true); } paint(); }, 40);
    }
    if (m.newAch && m.newAch.length) p.appendChild(h('div', 'newach', '🏆 New achievement: ' + m.newAch.map((id) => BR.ACHIEVEMENTS.find((a) => a.id === id).name).join(', ')));
    const row = h('div'); row.style.display = 'flex'; row.style.gap = '12px';
    const again = btn('Play again', '↻', 'small', () => { layer.remove(); startMatch(lastCfg); });
    const menu = btn('Menu', '☰', 'small', () => { layer.remove(); quitToMenu(); });
    row.appendChild(again); row.appendChild(menu);
    p.appendChild(row);
    layer.appendChild(p);
    document.getElementById('ui').appendChild(layer);
    // count-up coins
    let shown = 0;
    const target = m.earned;
    const iv = setInterval(() => {
      shown = Math.min(target, shown + Math.max(1, Math.ceil(target / 30)));
      earn.lastChild.textContent = '+' + F(shown);
      sfx('coin', { vol: 0.4 });
      if (shown >= target) clearInterval(iv);
    }, 45);
  }

  function buildHud() {
    const el = h('div', 'screen passive hud');
    document.documentElement.style.setProperty('--hudz', save.settings.hudSize || 1);
    const top = h('div');
    el.appendChild(top);
    const bars = h('div', 'mgbars'); el.appendChild(bars);
    const api = {
      el,
      rebuildScores() {
        top.innerHTML = '';
        if (match.mode === 'survival') {
          const w = h('div', 'wavebar cut', '<div class="w"></div><div class="e"></div>');
          top.appendChild(w); api.wave = w;
          return;
        }
        const bar = h('div', 'scorebar');
        for (const k of Object.keys(match.scores)) {
          const col = match.keyColor(+k);
          const sc = h('div', 'sc cut');
          sc.style.setProperty('--edge', col); sc.style.setProperty('--c', col); sc.dataset.key = k;
          let pips = '';
          if (match.mode === 'cards') pips = `<b class="pts">${F(match.scores[k] || 0)}</b><small class="ptsof">/ ${F(match.winsTarget)}</small>`;
          else for (let i = 0; i < match.winsTarget; i++) pips += `<i class="${i < match.scores[k] ? 'on' : ''}"></i>`;
          sc.innerHTML = `<span class="dot" style="background:${col}">${BR.save.settings.colorblind && !match.teams ? '<b class="shape">' + BR.PLAYER_SHAPES[+k % 4] + '</b>' : ''}</span><span>${match.keyName(+k)}</span><span class="pips">${pips}</span>`;
          if (match.mode === 'cards') { const icons = match.parts.filter((p) => match.scoreKey({ slot: p.slot, team: p.team }) === +k).flatMap((p) => p.cards || []).map((id) => BR.CARD_BY_ID[id].icon).join(''); if (icons) { const ci = h('span', 'cardicons'); ci.textContent = icons; ci.title = ''; sc.appendChild(ci); } }
          bar.appendChild(sc);
        }
        if (match.mode !== 'cards') { const g = h('div', 'sc goal cut'); g.textContent = BR.t('First to {n}').replace('{n}', F(match.winsTarget)); bar.appendChild(g); }
        top.appendChild(bar);
      },
      tick() {
        if (!match) return;
        const w = match.world;
        if (match.mode === 'cards') for (const sc of top.querySelectorAll('.sc')) { const b = sc.querySelector('.pts'); const v = F(match.scores[+sc.dataset.key] || 0); if (b && b.textContent !== v) { b.textContent = v; b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); } }
        if (match.mode === 'survival' && api.wave) {
          const impl = match.impl;
          const left = w.robots.filter((r) => r.alive && r.team === 'enemy').length + (impl.queue || 0);
          // write only when it changes (each write re-runs the Arabic translator)
          const wt = impl.wave ? 'WAVE ' + F(impl.wave) : 'GET READY';
          const et = impl.wave ? F(left) + ' robots left • ' + F(match.earned) + ' bolts' : '';
          if (api.waveTxt !== wt) { api.waveTxt = wt; api.wave.querySelector('.w').textContent = wt; }
          if (api.waveSub !== et) { api.waveSub = et; api.wave.querySelector('.e').textContent = et; }
        } else {
          for (const sc of top.querySelectorAll('.sc')) {
            const k = +sc.dataset.key;
            const alive = w.robots.some((r) => r.alive && match.scoreKey(r) === k);
            sc.classList.toggle('dead', !alive);
          }
        }
        const mg = w.chaos && w.chaos.minigame;
        if (mg && mg.hud) {
          const vals = mg.hud(w, match);
          if (bars.children.length !== vals.length) { bars.innerHTML = ''; for (const v of vals) { const d = h('div', '', '<i></i>'); d.style.setProperty('--c', match.keyColor(v.key)); bars.appendChild(d); } }
          vals.forEach((v, i) => { bars.children[i].firstChild.style.width = Math.min(100, v.v * 100) + '%'; });
        } else if (bars.children.length) bars.innerHTML = '';
      },
      count(text, go) {
        const c = h('div', 'count', `<span class="${go ? 'go' : ''}">${text}</span>`);
        el.appendChild(c);
        setTimeout(() => c.remove(), go ? 900 : 800);
      },
      rule(d) {
        const c = h('div', 'rulecard cut', `<div class="k">${d.minigame ? '— MINIGAME —' : '— ROUND RULE —'}</div><h2></h2><p></p><div class="icons">${(d.icons || []).join(' ')}</div>`);
        el.appendChild(c);
        const h2 = c.querySelector('h2'), pp = c.querySelector('p');
        const title = BR.t(d.title), desc = BR.t(d.desc);
        let i = 0;
        const iv = setInterval(() => { i++; h2.textContent = title.slice(0, i); if (i % 2) sfx('beep', { vol: 0.15 }); if (i >= title.length) { clearInterval(iv); pp.textContent = desc; } }, 45);
        sfx('ui_slam', { vol: 0.5 });
        setTimeout(() => c.remove(), 3300);
      },
      banner(title, col, sub) {
        const b = h('div', 'banner', `<div style="text-align:center"><h2>${title}</h2><p>${sub || ''}</p></div>`);
        b.style.setProperty('--c', col);
        el.appendChild(b);
        setTimeout(() => b.remove(), 2850);
      },
      duel() { const b = h('div', 'duel-tag', 'FINAL DUEL!'); el.appendChild(b); sfx('ui_slam', { vol: 0.35 }); setTimeout(() => b.remove(), 1800); },
      feed(d) {
        let box = el.querySelector('.killfeed'); if (!box) { box = h('div', 'killfeed'); el.appendChild(box); }
        const row = h('div', 'kf');
        const nm = (n, c) => { const s = document.createElement('b'); s.textContent = BR.t(n || ''); s.style.color = c || '#fff'; return s; };
        const ic = document.createElement('i');
        ic.textContent = d.cause === 'lava' ? '🔥' : d.cause === 'fell' ? (d.killer ? '👋' : '🕳️') : d.cause === 'self' ? '💥' : '⚔️';
        if (d.killer && d.cause !== 'self') { row.appendChild(nm(d.killer, d.kcol)); }
        row.appendChild(ic);
        if (d.weapon && d.cause === 'hit') { const w = document.createElement('small'); w.textContent = BR.t(d.weapon); row.appendChild(w); }
        row.appendChild(nm(d.victim, d.vcol));
        box.appendChild(row);
        while (box.children.length > 5) box.firstChild.remove();
        setTimeout(() => row.remove(), 5000);
        if (d.vhuman && match && match.mode !== 'survival') {
          const by = d.killer && d.cause !== 'self' ? BR.t(d.killer) : null, w = d.weapon ? BR.t(d.weapon) : '';
          let msg = d.cause === 'lava' ? BR.t('You burned in the lava') : d.cause === 'self' ? BR.t('You blew yourself up') : d.cause === 'fell' ? (by ? BR.t('{k} knocked you off').replace('{k}', by) : BR.t('You fell off')) : by ? (w ? BR.t('{k} got you with {w}').replace('{k}', by).replace('{w}', w) : BR.t('{k} got you').replace('{k}', by)) : BR.t('You fell off');
          if (match.parts.filter((p) => p.human).length > 1) msg = BR.t(String(d.vkind || 'p1').toUpperCase()) + ' — ' + msg;
          const m = h('div', 'deathmsg'); m.textContent = msg; m.setAttribute('data-no-i18n', ''); el.appendChild(m); setTimeout(() => m.remove(), 2600);
        }
      },
      replay() { const b = h('div', 'replay-tag', '<span>●</span> REPLAY'); el.appendChild(b); const st = document.getElementById('stage'); st.classList.add('replaying'); const t = setInterval(() => { if (!match || match.state !== 'replay') { clearInterval(t); b.remove(); st.classList.remove('replaying'); } }, 100); },
      sudden() { const s = h('div', 'sudden', '⚠ SUDDEN DEATH — the lava is rising!'); el.appendChild(s); setTimeout(() => s.remove(), 4000); },
    };
    api.rebuildScores();
    return api;
  }

  // ---------- canvas HUD over robots ----------
  // timers float above the player only while something is recharging, then pop "ready" and fade away
  const TIMER_ICON = {
    shield(ctx) { ctx.beginPath(); ctx.moveTo(0, -5); ctx.lineTo(4.5, -3); ctx.quadraticCurveTo(4.5, 3, 0, 5.5); ctx.quadraticCurveTo(-4.5, 3, -4.5, -3); ctx.closePath(); ctx.fill(); },
    shove(ctx) { ctx.beginPath(); ctx.moveTo(-4, -4); ctx.lineTo(0, 0); ctx.lineTo(-4, 4); ctx.moveTo(1, -4); ctx.lineTo(5, 0); ctx.lineTo(1, 4); ctx.lineWidth = 2; ctx.stroke(); },
    reload(ctx) { ctx.beginPath(); ctx.arc(0, 0, 3.6, 0.4, 5.2); ctx.lineWidth = 1.8; ctx.stroke(); ctx.beginPath(); ctx.moveTo(3.4, -4.6); ctx.lineTo(4.6, -1); ctx.lineTo(1, -1.6); ctx.closePath(); ctx.fill(); },
  };
  function drawTimers(ctx, r, world, x, y) {
    const now = world.time, tNow = performance.now() / 1000;
    const S = r._timers || (r._timers = {});
    const w = r.weapon, rl = w && w.def && w.def.reload && w.reloadT > 0 ? 1 - w.reloadT / w.def.reload : null;
    const items = [['shield', r.blockCharge(now), '#22e5ff'], ['shove', r.shoveCharge(now), '#f4f7ff'], ['reload', rl === null ? 1 : rl, '#f5c542']];
    const show = [];
    for (const [id, v, col] of items) {
      const s = S[id] || (S[id] = { a: 0, done: -9, was: 1 });
      if (v < 1) { s.a = Math.min(1, s.a + 0.18); s.done = -9; } else if (s.was < 1) s.done = tNow;
      s.was = v;
      const since = tNow - s.done;
      if (v >= 1) s.a = since < 0.35 ? 1 : Math.max(0, s.a - 0.08);
      if (s.a > 0.01) show.push([id, v, col, s.a, since < 0.35 ? 1 - since / 0.35 : 0]);
    }
    if (!show.length) return;
    const gap = 30, x0 = x - ((show.length - 1) * gap) / 2;
    show.forEach(([id, v, col, a, pop], i) => {
      const cx = x0 + i * gap, R = 11 + pop * 3;
      ctx.save(); ctx.globalAlpha = a; ctx.translate(cx, y - 4 - (1 - a) * 6);
      ctx.fillStyle = 'rgba(8,10,18,.82)'; ctx.beginPath(); ctx.arc(0, 0, R + 2.5, 0, 6.283); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.16)'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.arc(0, 0, R, 0, 6.283); ctx.stroke();
      ctx.strokeStyle = col; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(0, 0, R, -Math.PI / 2, -Math.PI / 2 + Math.max(0.02, v) * 6.283); ctx.stroke();
      if (pop > 0) { ctx.globalAlpha = a * pop; ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, R + 4 + (1 - pop) * 8, 0, 6.283); ctx.stroke(); ctx.globalAlpha = a; }
      ctx.fillStyle = v >= 1 ? col : 'rgba(232,238,252,.75)'; ctx.strokeStyle = ctx.fillStyle;
      ctx.scale(1.35, 1.35); TIMER_ICON[id](ctx);
      ctx.restore();
    });
  }
  const PERS_ICON = { rusher: '🔥', sniper: '🎯', showoff: '😎', tactician: '🧠' };
  BR.HUD = {
    drawWorld(ctx, world) {
      if (!match || world !== match.world) return;
      for (const r of world.robots) {
        if (!r.alive) continue;
        const hd = r.pts[0];
        const x = hd.x, y = hd.y - 26 * r.scale * (r.headScale || 1) - (r.loadout.head ? 10 * r.scale : 0);
        const w = 46 * Math.max(1, r.scale * 0.8), k = BR.clamp(r.hp / r.maxHp, 0, 1);
        const col = r.isEnemy ? '#ff3b5c' : r.color;
        ctx.save(); { const hz = BR.save.settings.hudSize || 1; if (hz !== 1) { ctx.translate(x, y); ctx.scale(hz, hz); ctx.translate(-x, -y); } }
        if (r.chatUntil && performance.now() < r.chatUntil) { const tx = r.chatTxt || ''; ctx.font = "700 15px 'Chakra Petch', 'Cairo', sans-serif"; const tw = ctx.measureText(tx).width + 18; ctx.fillStyle = 'rgba(255,253,246,.95)'; ctx.strokeStyle = '#16223a'; ctx.lineWidth = 2.5; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x - tw / 2, y - 84, tw, 28, 10); else ctx.rect(x - tw / 2, y - 84, tw, 28); ctx.moveTo(x - 6, y - 56); ctx.lineTo(x, y - 48); ctx.lineTo(x + 6, y - 56); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#16223a'; ctx.textAlign = 'center'; ctx.fillText(tx, x, y - 64); }
        { const EW = G.emoteWheel; if (EW && EW.held && EW.robot === r && EW.t > 0.12) { const N = BR.EMOTES.length; ctx.save(); ctx.globalAlpha = Math.min(1, (EW.t - 0.12) * 8); ctx.fillStyle = 'rgba(10,14,26,.55)'; ctx.beginPath(); ctx.arc(x, y + 30, 62, 0, 6.283); ctx.fill(); ctx.font = '24px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; for (let i = 0; i < N; i++) { const a = -Math.PI / 2 + i * Math.PI * 2 / N, ex = x + Math.cos(a) * 44, ey = y + 30 + Math.sin(a) * 44; if (i === EW.sel) { ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.beginPath(); ctx.arc(ex, ey, 19, 0, 6.283); ctx.fill(); } ctx.fillText(BR.EMOTES[i], ex, ey + 1); } ctx.restore(); ctx.textBaseline = 'alphabetic'; } }
        if (r.emoteT > 0) { const e = r.emoteT, s = Math.min(1, (1.8 - e) * 8) * Math.min(1, e * 3); ctx.save(); ctx.globalAlpha = Math.min(1, e * 3); ctx.translate(x, y - 50 - (1.8 - e) * 10); ctx.scale(s, s); ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.beginPath(); ctx.arc(0, 0, 19, 0, 6.283); ctx.fill(); ctx.beginPath(); ctx.moveTo(-5, 16); ctx.lineTo(0, 26); ctx.lineTo(5, 16); ctx.fill(); ctx.font = '22px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(BR.EMOTES[r.emoteI || 0], 0, 1); ctx.restore(); ctx.textBaseline = 'alphabetic'; }
        if (BR.save.settings.colorblind && !r.isEnemy) { ctx.fillStyle = col; ctx.font = '16px Tahoma, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(BR.PLAYER_SHAPES[r.slot % 4], x - w / 2 - 10, y + 6); }
        ctx.fillStyle = 'rgba(5,7,12,.85)'; ctx.fillRect(x - w / 2 - 1.5, y - 1.5, w + 3, 7);
        ctx.fillStyle = k > 0.35 ? col : '#ff3b5c'; ctx.fillRect(x - w / 2, y, w * k, 4);
        if (r.weapon && r.weapon.def.ammo < 100) { const a = r.weapon.ammo / r.weapon.def.ammo; ctx.fillStyle = '#f5c542'; ctx.fillRect(x - w / 2, y + 5, w * a, 1.5); }
        if (r.invuln > 0 && match.mode !== 'survival' && !match.replay) {
          const c = r.center(), a = Math.min(1, r.invuln / 0.4);
          ctx.save(); ctx.globalAlpha = 0.5 * a; ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.setLineDash([8, 6]); ctx.lineDashOffset = -world.time * 40;
          ctx.beginPath(); ctx.arc(c.x, c.y - 4, 44 * r.scale, 0, 6.283); ctx.stroke(); ctx.restore();
        }
        if (r.part && r.part.human && !match.replay) {
          const ft = match.state === 'countdown' ? 0 : (world.fightT || 0);
          if ((match.state === 'countdown' || ft < 2.2) && match.mode !== 'survival') {
            const bob = Math.sin(performance.now() / 120) * 5, a = match.state === 'countdown' ? 1 : Math.max(0, 1 - (ft - 1.6) / 0.6);
            const lbl = r.part.custom ? r.part.name : match.parts.filter((p) => p.human).length > 1 ? BR.t(String(r.part.kind).toUpperCase()) : BR.t('YOU');
            ctx.save(); ctx.globalAlpha = a; ctx.textAlign = 'center';
            ctx.font = "26px 'Russo One', 'Lalezar'"; ctx.lineWidth = 5; ctx.strokeStyle = '#05070c';
            ctx.strokeText(lbl, x, y - 52 + bob); ctx.fillStyle = col; ctx.fillText(lbl, x, y - 52 + bob);
            ctx.beginPath(); ctx.moveTo(x - 12, y - 44 + bob); ctx.lineTo(x + 12, y - 44 + bob); ctx.lineTo(x, y - 28 + bob); ctx.closePath(); ctx.stroke(); ctx.fill();
            const c = r.center(), feet = Math.max(r.pts[9].y, r.pts[11].y);
            ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.globalAlpha = a * (0.6 + 0.4 * Math.sin(performance.now() / 90));
            ctx.beginPath(); ctx.ellipse(c.x, feet + 2, 34, 9, 0, 0, 6.283); ctx.stroke();
            ctx.restore();
          }
          ctx.fillStyle = col; ctx.font = "16px 'Russo One', 'Lalezar'"; ctx.textAlign = 'center';
          const tag = r.part.custom ? r.part.name : BR.t(String(r.part.kind).toUpperCase());
          ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(5,7,12,.9)'; ctx.strokeText(tag, x, y - 6);
          ctx.fillText(tag, x, y - 6);
          ctx.beginPath(); ctx.moveTo(x - 5, y - 4); ctx.lineTo(x + 5, y - 4); ctx.lineTo(x, y - 1); ctx.fill();
          // ammo left, right next to your health bar
          const wp = r.weapon;
          if (wp && wp.def.ammo < 100) {
            const left = Math.max(0, Math.ceil(wp.ammo)), low = left <= Math.max(1, wp.def.ammo * 0.25);
            const txt = wp.reloadT > 0 ? '…' : String(left);
            ctx.font = "700 13px 'Chakra Petch', 'Cairo'"; ctx.textAlign = 'left';
            ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(5,7,12,.9)'; ctx.strokeText(txt, x + w / 2 + 6, y + 6);
            ctx.fillStyle = left === 0 ? '#ff3b5c' : low ? '#ff8a1f' : '#f5c542'; ctx.fillText(txt, x + w / 2 + 6, y + 6);
            ctx.textAlign = 'center';
          }
          drawTimers(ctx, r, world, x, y - 30);
        } else if (r.name && !r.isEnemy) {
          ctx.fillStyle = 'rgba(232,238,252,.6)'; ctx.font = (BR.Touch && BR.Touch.on ? '700 15px' : '600 11px') + " 'Chakra Petch', 'Cairo'"; ctx.textAlign = 'center'; ctx.fillText((r.brain && PERS_ICON[r.brain.pers] ? PERS_ICON[r.brain.pers] + ' ' : '') + BR.t(r.name) + (r.brain && r.brain.diff ? ' ' + ({ easy: '★', med: '★★', hard: '★★★' }[r.brain.diff] || '') : ''), x, y - 5);
        } else if (r.isBoss) {
          ctx.fillStyle = '#ff3b5c'; ctx.font = "15px 'Russo One', 'Lalezar'"; ctx.textAlign = 'center'; ctx.fillText(BR.t('BOSS'), x, y - 6);
        }
        ctx.restore();
      }
    },
    drawScreen(ctx, world) {
      if (!match || world !== match.world) return;
      // off-screen arrows for players
      for (const r of world.robots) {
        if (!r.alive || !(r.part && r.part.human)) continue;
        const s = BR.Camera.toScreen(r.center().x, r.center().y);
        if (s.x > 20 && s.x < 1260 && s.y > 20 && s.y < 700) continue;
        const x = BR.clamp(s.x, 30, 1250), y = BR.clamp(s.y, 30, 690);
        const a = Math.atan2(s.y - y, s.x - x);
        ctx.save(); ctx.translate(x, y); ctx.rotate(a);
        ctx.fillStyle = r.color; ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-8, -10); ctx.lineTo(-8, 10); ctx.fill();
        ctx.restore();
      }
      // boss bar
      const boss = world.robots.find((r) => r.isBoss && r.alive);
      if (boss) {
        const k = boss.hp / boss.maxHp;
        ctx.fillStyle = 'rgba(5,7,12,.85)'; ctx.fillRect(390, 676, 500, 16);
        ctx.fillStyle = '#ff3b5c'; ctx.fillRect(393, 679, 494 * k, 10);
        ctx.fillStyle = '#fff'; ctx.font = "16px 'Russo One', 'Lalezar'"; ctx.textAlign = 'center'; ctx.fillText(BR.t(boss.name || 'THE BOSS'), 640, 670);
      }
    },
  };

  // =====================================================================
  // INIT
  // =====================================================================
  UI.init = (game) => {
    G = game;
    save = BR.save;
    root = document.getElementById('ui');
    BR.setLang(BR.save.settings.lang);
    document.documentElement.lang = BR.lang;
    document.documentElement.dir = BR.lang === 'ar' ? 'rtl' : 'ltr';
    document.title = BR.t('BOLTS');
    new MutationObserver((list) => { for (const m of list) { if (m.type === 'characterData') translateNode(m.target); else m.addedNodes.forEach(translateTree); } })
      .observe(document.getElementById('stage'), { childList: true, subtree: true, characterData: true });
    const unlock = () => { if (BR.Audio) { BR.Audio.init(); BR.Audio.resume(); } };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    G.bindPlayers = () => {
      if (!match) return;
      const humans = match.parts.filter((p) => p.human);
      for (const r of match.world.robots) {
        if (!r.part || !r.part.human) continue;
        r.player = { robot: r, scheme: humans.length === 1 && !(BR.Touch && BR.Touch.on) ? 'solo' : r.part.kind };
      }
    };
    if (G.debug) { G.startSandbox(); return; }
    startAttract();
    show(titleScreen);
    setTimeout(accountOnStart, 1200);
    if (BR.Net && BR.Net.autoJoin) setTimeout(() => BR.Net.autoJoin(), 400);
  };
  UI.frame = (dt) => { if (UI.garageTick) UI.garageTick(dt); if (UI.draftTick) UI.draftTick(dt); };
})(globalThis.BR = globalThis.BR || {});


