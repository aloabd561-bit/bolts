// ---------- touch.js ----------
// ===== touch: on-screen controls for phones and tablets =====
// Shown only on touch screens and only during a fight. A thumb pad on the left moves and jumps,
// big buttons on the right fire, block, shove and throw. Touch players use the keyboard-style
// scheme (aim follows your facing, tilt with up/down, with the usual aim assist).
(function (BR) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const KEYS = ['left', 'right', 'up', 'down', 'fire', 'block', 'shove', 'throw', 'emote'];
  const T = (BR.Touch = { on: false, state: {}, aim: null });
  for (const k of KEYS) T.state[k] = false;
  const coarse = () => (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) || 'ontouchstart' in window;

  // touch adds to player 1's keys (works for solo, local and online play)
  const baseRead = BR.readRaw;
  BR.readRaw = (who, binds) => {
    const r = baseRead(who, binds);
    if (T.on && (who === 'p1' || who === 'solo')) for (const k of KEYS) if (T.state[k]) r[k] = true;
    return r;
  };

  let el = null;
  function build() {
    el = document.createElement('div'); el.className = 'touch-ui';
    el.innerHTML = `
      <div class="t-pad"><div class="t-knob"></div><span class="t-l">◀</span><span class="t-r">▶</span></div>
      <button class="t-btn t-jump" data-k="up">▲</button>
      <button class="t-btn t-down" data-k="down">▼</button>
      <button class="t-btn t-fire" data-k="fire">FIRE</button>
      <button class="t-btn t-block" data-k="block">🛡</button>
      <button class="t-btn t-shove" data-k="shove">✊</button>
      <button class="t-btn t-throw" data-k="throw">↗</button>
      <button class="t-btn t-emote" data-k="emote">😂</button>
      <div class="t-aim"><div class="t-aknob"></div></div>
      <button class="t-pause">❚❚</button>`;
    document.body.appendChild(el);
    const label = el.querySelector('.t-fire'); label.textContent = BR.t ? BR.t('FIRE') : 'FIRE';
    // buttons: held while a finger is on them
    for (const b of el.querySelectorAll('.t-btn')) {
      const k = b.dataset.k;
      const on = (e) => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (x) { /* old browser */ } T.state[k] = true; b.classList.add('on'); };
      const off = (e) => { e.preventDefault(); T.state[k] = false; b.classList.remove('on'); };
      b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('lostpointercapture', off);
    }
    // move pad: slide your thumb, left or right of the centre
    const pad = el.querySelector('.t-pad'), knob = el.querySelector('.t-knob');
    let pid = null;
    const read = (e) => {
      const R = pad.getBoundingClientRect(); const dx = (e.clientX - (R.left + R.width / 2)) / (R.width / 2);
      const x = Math.max(-1, Math.min(1, dx));
      T.state.left = x < -0.22; T.state.right = x > 0.22;
      knob.style.transform = `translateX(${x * R.width * 0.32}px)`;
    };
    pad.addEventListener('pointerdown', (e) => { e.preventDefault(); pid = e.pointerId; try { pad.setPointerCapture(pid); } catch (x) { /* */ } read(e); });
    pad.addEventListener('pointermove', (e) => { if (e.pointerId === pid) read(e); });
    const end = (e) => { if (e.pointerId !== pid) return; pid = null; T.state.left = T.state.right = false; knob.style.transform = ''; };
    pad.addEventListener('pointerup', end); pad.addEventListener('pointercancel', end); pad.addEventListener('lostpointercapture', end);
    // aim stick: drag in any direction to aim there; pushing it to the edge also fires
    const as = el.querySelector('.t-aim'), ak = el.querySelector('.t-aknob'); let aid = null;
    const aread = (e) => { const R = as.getBoundingClientRect(); let dx = (e.clientX - (R.left + R.width / 2)) / (R.width / 2), dy = (e.clientY - (R.top + R.height / 2)) / (R.height / 2); const m = Math.hypot(dx, dy); if (m > 1) { dx /= m; dy /= m; } T.aim = m > 0.2 ? { x: dx, y: dy, m: Math.min(1, m) } : null; T.state.fire = m > 0.85; ak.style.transform = `translate(${dx * R.width * 0.32}px, ${dy * R.height * 0.32}px)`; };
    as.addEventListener('pointerdown', (e) => { e.preventDefault(); aid = e.pointerId; try { as.setPointerCapture(aid); } catch (x) { /* */ } aread(e); });
    as.addEventListener('pointermove', (e) => { if (e.pointerId === aid) aread(e); });
    const aend = (e) => { if (e.pointerId !== aid) return; aid = null; T.aim = null; T.state.fire = false; ak.style.transform = ''; };
    as.addEventListener('pointerup', aend); as.addEventListener('pointercancel', aend); as.addEventListener('lostpointercapture', aend);
    el.querySelector('.t-pause').addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (BR.Input) { BR.Input._keyDown('Escape'); setTimeout(() => BR.Input._keyUp('Escape'), 60); }
    });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  function fighting() {
    const G = BR.Game;
    if (!G || !G.scene || !G.scene.live || !G.world) return false;
    if (document.querySelector('.screen.draft') || document.getElementById('pause') || document.querySelector('.results')) return false;
    return true;
  }
  // phones held upright: ask to turn sideways (the arena is wide)
  let rot = null;
  function rotateHint() {
    const portrait = window.innerHeight > window.innerWidth * 1.1;
    if (portrait && !rot) {
      rot = document.createElement('div'); rot.className = 'rotate-hint';
      rot.innerHTML = '<div class="rh-phone"></div><div class="rh-txt"></div>';
      document.body.appendChild(rot);
    } else if (!portrait && rot) { rot.remove(); rot = null; }
    if (rot) { const t = rot.lastChild, s = BR.t ? BR.t('Turn your phone sideways to play') : 'Turn your phone sideways to play'; if (t.textContent !== s) t.textContent = s; }
  }
  function tick() {
    if (T.on) rotateHint();
    if (T.on) {
      if (!el) build();
      const show = fighting();
      if (el.classList.contains('show') !== show) {
        el.classList.toggle('show', show);
        if (!show) { for (const k of KEYS) T.state[k] = false; T.aim = null; }
      }
    }
    requestAnimationFrame(tick);
  }
  // switch on with the first real touch (or straight away on a touch-only device)
  const enable = () => { if (T.on) return; T.on = true; document.body.classList.add('touch'); if (BR.Game && BR.Game.bindPlayers) try { BR.Game.bindPlayers(); } catch (e) { /* not in a match */ } };
  window.addEventListener('touchstart', enable, { passive: true, once: true });
  if (coarse() && !(window.matchMedia && window.matchMedia('(pointer: fine)').matches)) enable();
  requestAnimationFrame(tick);
})(globalThis.BR = globalThis.BR || {});


