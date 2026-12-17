// ---------- input.js ----------
// ===== input: keyboard/mouse state, bindings, intents =====
(function (BR) {
  BR.DEFAULT_BINDS = {
    solo: { left: 'KeyA', right: 'KeyD', jump: ['KeyW', 'Space'], down: 'KeyS', shove: 'ShiftLeft', throw: 'KeyQ' },
    p1: { left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS', fire: 'KeyF', block: 'KeyG', shove: 'KeyH', throw: 'KeyR' },
    p2: { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown', fire: 'Period', block: 'Slash', shove: 'Comma', throw: 'Enter' },
  };
  BR.ACTION_NAMES = { left: 'Left', right: 'Right', up: 'Jump / Up', down: 'Drop / Down', fire: 'Fire', block: 'Block', shove: 'Shove', throw: 'Throw weapon', jump: 'Jump' };

  const down = new Set();
  const pressedSet = new Set();
  const mouse = { x: 640, y: 360, l: false, r: false, lp: false, rp: false, moved: false };
  let captureCb = null;

  const Input = (BR.Input = {
    mouse,
    _keyDown(code) { if (!down.has(code)) pressedSet.add(code); down.add(code); },
    _keyUp(code) { down.delete(code); },
    isDown: (code) => down.has(code),
    pressed: (code) => pressedSet.has(code),
    anyDown: (codes) => (Array.isArray(codes) ? codes.some((c) => down.has(c)) : down.has(codes)),
    clearOnBlur() { down.clear(); pressedSet.clear(); mouse.l = mouse.r = false; },
    endFrame() { pressedSet.clear(); mouse.lp = mouse.rp = false; },
    captureNext(cb) { captureCb = cb; },
    attach(win, toLogical) {
      const typing = (e) => { const t = e.target; return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable); };
      win.addEventListener('keydown', (e) => {
        if (typing(e)) return;
        if (captureCb) { e.preventDefault(); const cb = captureCb; captureCb = null; cb(e.code); return; }
        if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Slash', 'Tab'].includes(e.code)) e.preventDefault();
        Input._keyDown(e.code);
        if (Input.onKey) Input.onKey(e.code);
      });
      win.addEventListener('keyup', (e) => Input._keyUp(e.code));
      win.addEventListener('blur', () => { Input.clearOnBlur(); if (Input.onBlur) Input.onBlur(); });
      document.addEventListener('visibilitychange', () => { if (document.hidden) { Input.clearOnBlur(); if (Input.onBlur) Input.onBlur(); } });
      win.addEventListener('mousemove', (e) => { const p = toLogical(e.clientX, e.clientY); mouse.x = p.x; mouse.y = p.y; mouse.moved = true; });
      win.addEventListener('mousedown', (e) => {
        if (e.button === 0) { mouse.l = true; mouse.lp = true; }
        if (e.button === 2) { mouse.r = true; mouse.rp = true; }
      });
      win.addEventListener('mouseup', (e) => { if (e.button === 0) mouse.l = false; if (e.button === 2) mouse.r = false; });
      win.addEventListener('contextmenu', (e) => e.preventDefault());
    },
  });

  // raw held state for a player
  BR.readRaw = (who, binds) => {
    const B = binds || BR.DEFAULT_BINDS;
    if (who === 'solo') {
      // solo = P1 movement keys + mouse for aim/fire/block; Shift/Q are extra shove/throw keys
      const b = B.p1;
      return {
        left: Input.isDown(b.left), right: Input.isDown(b.right), up: Input.isDown(b.up), down: Input.isDown(b.down), space: Input.isDown('Space'),
        fire: mouse.l || Input.isDown(b.fire), block: mouse.r || Input.isDown(b.block),
        shove: Input.isDown('ShiftLeft') || Input.isDown('ShiftRight') || Input.isDown(b.shove), throw: Input.isDown('KeyQ') || Input.isDown(b.throw),
        emote: Input.isDown(b.emote || 'KeyT'),
      };
    }
    const b = B[who];
    const p1 = who === 'p1'; // player 1 also jumps with Space and fires / blocks with the mouse buttons
    return {
      left: Input.isDown(b.left), right: Input.isDown(b.right), up: Input.isDown(b.up), down: Input.isDown(b.down), space: p1 && Input.isDown('Space'),
      fire: Input.isDown(b.fire) || (p1 && mouse.l), block: Input.isDown(b.block) || (p1 && mouse.r), shove: Input.isDown(b.shove), throw: Input.isDown(b.throw),
      emote: Input.isDown(b.emote || (who === 'p2' ? 'Quote' : 'KeyT')),
    };
  };

  // held-state intent; robots do their own edge detection
  BR.mapIntent = (raw, scheme) => {
    const move = (raw.right ? 1 : 0) - (raw.left ? 1 : 0);
    const fire = !!raw.fire;
    const i = { move, jump: !!(raw.up || raw.space), drop: !!raw.down, fire, block: !!raw.block, shove: !!raw.shove, throw: !!raw.throw, emote: !!raw.emote, aimTilt: 0, aimX: 0, aimY: 0, hasAim: false };
    if (scheme === 'kb' && fire) {
      i.aimTilt = raw.up ? -1 : raw.down ? 1 : 0;
      i.jump = !!raw.space;
      i.drop = false;
    }
    return i;
  };
  BR.emptyIntent = () => BR.mapIntent({}, 'kb');

  BR.findBindingConflicts = (binds) => {
    // any key used twice (across or within players), plus keys reserved for pause
    const seen = new Set(), out = [];
    for (const c of [...Object.values(binds.p1).flat(), ...Object.values(binds.p2).flat()]) {
      if ((seen.has(c) || c === 'KeyP' || c === 'Escape') && !out.includes(c)) out.push(c);
      seen.add(c);
    }
    return out;
  };

  BR.keyLabel = (code) => {
    if (!code) return '—';
    const map = { Space: 'Space', ShiftLeft: 'Shift', ShiftRight: 'Shift', Enter: 'Enter', Period: '.', Comma: ',', Slash: '/', Semicolon: ';', ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', ControlLeft: 'Ctrl', ControlRight: 'Ctrl', AltLeft: 'Alt', Backspace: '⌫', Tab: 'Tab' };
    if (map[code]) return map[code];
    if (code.startsWith('Key')) return code.slice(3);
    if (code.startsWith('Digit')) return code.slice(5);
    if (code.startsWith('Numpad')) return 'Num' + code.slice(6);
    return code;
  };
})(globalThis.BR = globalThis.BR || {});

// ===== gamepads (standard mapping) + colorblind symbols =====
(function (BR) {
  BR.PLAYER_SHAPES = ['◆', '●', '▲', '■'];
  const DZ = 0.35;
  BR.padToRaw = (pad) => {
    if (!pad || !pad.connected) return null;
    const ax = pad.axes || [], b = pad.buttons || [];
    const on = (i, th = 0.3) => !!(b[i] && (b[i].pressed || b[i].value > th));
    const lx = ax[0] || 0, ly = ax[1] || 0, rx = ax[2] || 0, ry = ax[3] || 0;
    const aimMag = Math.hypot(rx, ry);
    return {
      left: lx < -DZ || on(14), right: lx > DZ || on(15), up: on(0) || on(12), down: ly > 0.6 || on(13),
      fire: on(7) || on(5), block: on(6) || on(4), shove: on(1) || on(2), throw: on(3),
      pause: on(9), emote: on(8),
      aim: aimMag > DZ ? { x: rx / aimMag, y: ry / aimMag } : null,
    };
  };
  BR.readPad = (i) => {
    try { const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : []; return BR.padToRaw(pads && pads[i]); } catch (e) { return null; }
  };
})(globalThis.BR = globalThis.BR || {});


