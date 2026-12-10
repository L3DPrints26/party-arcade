/* Dodge Field: drag to weave through hand-tuned bullet patterns. 30 stages, a boss every fifth. Bullets only fly in straight lines. */
(function(){
  'use strict';
  const FW = 360, FH = 520, READY = 50, PR = 3, MAXV = 11, KEYV = 4.2, MARGIN = 7, GRAZE = 13, INV = 100, LIVES = 3, SHOCK = 80, MAXB = 520;
  const INK = '#1a1a1a', PAPER = '#faf8f3';
  const C = { ring: '#c4503e', spiral: '#3b6ea8', aim: '#d67d2c', rain: '#2f8c88', wall: '#76589e', sweep: '#c4503e', side: '#d67d2c' };
  function rng(seed){ let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const lerp = (a, b, d) => a + (b - a) * d;

  /* ---------- patterns: every one is a layer that fires on a fixed beat ---------- */
  // src = [x, y, swing x, swing y, period in ticks]. A layer has t0..t1 (ticks) and fires every e ticks.
  const TOP = [180, 70, 0, 0, 360];
  const PRIM = {
    ring: (d, v) => ({ k: 'ring', e: Math.round(lerp(84, 54, d)), n: Math.round(lerp(9, 16, d)) + (v % 2 ? 1 : 0), sp: lerp(1.2, 1.95, d), rot: v % 2 ? -.21 : .17, src: v % 3 === 2 ? [180, 80, 100, 0, 420] : TOP }),
    spiral: (d, v) => ({ k: 'spiral', e: Math.round(lerp(7, 4.5, d)), arms: 2 + (d > .55 ? 1 : 0), sp: lerp(1.45, 2, d), da: (v % 2 ? -1 : 1) * lerp(.17, .22, d), src: TOP }),
    spiral2: (d, v) => ({ k: 'spiral', e: Math.round(lerp(9, 6, d)), arms: 2, sp: lerp(1.45, 1.95, d), da: (v % 2 ? -1 : 1) * lerp(.15, .2, d), src: [90, 70, 0, 0, 360], twin: true }),
    aim: (d) => ({ k: 'aim', e: Math.round(lerp(70, 40, d)), n: 3 + 2 * Math.round(d * 1.2), spread: .24, sp: lerp(1.7, 2.6, d), src: [180, 50, 120, 0, 380] }),
    rain: (d) => ({ k: 'rain', e: Math.round(lerp(11, 5, d)), sp: lerp(1.7, 3.1, d) }),
    wall: (d, v) => ({ k: 'wall', e: Math.round(lerp(96, 66, d)), gap: lerp(96, 70, d), sp: lerp(1.45, 2.3, d), amp: 105, per: v % 2 ? 360 : 440 }),
    sweep: (d) => ({ k: 'sweep', e: Math.round(lerp(15, 10, d)), n: 3 + Math.round(d * 2), sp: lerp(1.7, 2.4, d), src: [180, 36, 140, 0, 320] }),
    side: (d) => ({ k: 'side', e: Math.round(lerp(36, 20, d)), sp: lerp(1.9, 3.1, d) })
  };
  const SCALE = [1, .74, .64, .56];
  function layersOf(list, d, t0, t1, boss){
    const used = {}, out = [];
    const f = SCALE[Math.min(3, list.length - 1)];
    for (const name of list) {
      const v = used[name] = (used[name] || 0) + 1;
      const L = PRIM[name](Math.max(0, Math.min(1, d * f)), v + out.length);
      L.t0 = t0; L.t1 = t1; L.boss = !!boss && !!L.src; if (L.boss) L.src = 'boss';
      out.push(L);
      if (L.twin) { const M = Object.assign({}, L); M.src = L.boss ? 'boss' : [270, 70, 0, 0, 360]; M.da = -L.da; M.twin = false; out.push(M); }
    }
    return out;
  }
  const NORMAL = ['rain', 'ring', 'side', 'wall', 0, 'spiral', 'aim', 'sweep', 'rain+side', 1, 'ring+rain', 'wall+side', 'spiral2', 'aim+sweep', 2, 'rain+ring', 'wall+aim', 'spiral+ring', 'side+aim', 3, 'sweep+wall', 'rain+side+ring', 'spiral2+ring', 'wall+side+aim', 4, 'spiral+aim+rain', 'ring+sweep+side', 'wall+rain+spiral', 'ring+aim+rain+side', 5];
  const BOSS = [[['ring'], ['aim'], ['ring', 'rain']], [['spiral'], ['wall'], ['aim', 'sweep']], [['ring', 'aim'], ['spiral2'], ['wall', 'side']], [['sweep', 'rain'], ['spiral', 'ring'], ['aim', 'wall']], [['spiral2', 'ring'], ['wall', 'aim'], ['rain', 'side', 'sweep']], [['ring', 'spiral'], ['wall', 'sweep', 'aim'], ['spiral2', 'rain', 'ring']]];
  const NAMES = ['Drizzle', 'Slow rings', 'Crosswind', 'First wall', 'Boss: Square', 'Spiral', 'Sights', 'Sweep', 'Rain and wind', 'Boss: Gate', 'Rings in rain', 'Gates', 'Twin spiral', 'Hunters', 'Boss: Clock', 'Downpour', 'Corridor', 'Whirl', 'Crossfire', 'Boss: Press', 'Curtain', 'Storm', 'Windmill', 'Lanes', 'Boss: Maze', 'Tangle', 'Net', 'Gauntlet', 'Everything', 'Boss: Last square'];
  const COUNT = 30;
  const isBoss = n => n % 5 === 0;
  const diffOf = n => (n - 1) / (COUNT - 1);
  function build(n){
    const d = diffOf(n);
    if (isBoss(n)) {
      const ph = BOSS[n / 5 - 1], T = 2700, k = [.82, .92, 1];
      let layers = [];
      ph.forEach((list, i) => { layers = layers.concat(layersOf(list, Math.min(1, d * k[i] + .02), i * 900, (i + 1) * 900, true)); });
      return { n, name: NAMES[n - 1], T, boss: [180, 90, 100, 22, 420], phases: [0, 900, 1800], layers };
    }
    const T = 1500 + n * 10;
    return { n, name: NAMES[n - 1], T, boss: null, phases: [0], layers: layersOf(NORMAL[n - 1].split('+'), d, 0, T, false) };
  }
  const SPECS = {}; const specOf = n => SPECS[n] || (SPECS[n] = build(n));

  /* ---------- rules ---------- */
  function create(n){
    const sp = specOf(n);
    return { n, spec: sp, t: -READY, tick: 0, px: FW / 2, py: FH - 70, lives: LIVES, inv: 0, bullets: [], hits: 0, graze: 0, over: false, win: false, r: rng(n * 7919 + 13), ev: [], phase: 0, shocks: [], seq: sp.layers.map(() => 0) };
  }
  const swing = (src, t) => [src[0] + src[2] * Math.sin(t * 6.2832 / src[4]), src[1] + src[3] * Math.sin(t * 6.2832 / (src[4] * .7))];
  const bossAt = (s, t) => s.spec.boss ? swing(s.spec.boss, t) : null;
  function srcOf(s, L, t){ return L.src === 'boss' ? swing(s.spec.boss, t) : swing(L.src, t); }
  function add(s, x, y, a, sp, r, c){ if (s.bullets.length < MAXB) s.bullets.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r, c, g: false }); }
  function emit(s, L, n, t){
    const rand = s.r, c = C[L.k === 'spiral' ? 'spiral' : L.k];
    if (L.k === 'ring') { const [x, y] = srcOf(s, L, t); for (let i = 0; i < L.n; i++) add(s, x, y, L.rot * n + i * 6.2832 / L.n, L.sp, 5, c); }
    else if (L.k === 'spiral') { const [x, y] = srcOf(s, L, t); for (let i = 0; i < L.arms; i++) add(s, x, y, L.da * n + i * 6.2832 / L.arms, L.sp, 4.5, c); }
    else if (L.k === 'aim') { const [x, y] = srcOf(s, L, t), a = Math.atan2(s.py - y, s.px - x); for (let i = 0; i < L.n; i++) add(s, x, y, a + (i - (L.n - 1) / 2) * L.spread, L.sp, 5, c); }
    else if (L.k === 'rain') add(s, 8 + rand() * (FW - 16), -8, 1.5708, L.sp, 4, c);
    else if (L.k === 'wall') { const mid = FW / 2 + L.amp * Math.sin(t * 6.2832 / L.per); for (let x = 9; x < FW; x += 18) if (Math.abs(x - mid) > L.gap / 2) add(s, x, -8, 1.5708, L.sp, 5, c); }
    else if (L.k === 'sweep') { const [x, y] = srcOf(s, L, t); for (let i = 0; i < L.n; i++) add(s, x, y, 1.5708 + (i - (L.n - 1) / 2) * .3, L.sp, 5, c); }
    else if (L.k === 'side') { const left = n % 2 === 0, y = 50 + rand() * (FH - 190); for (let i = -1; i <= 1; i += 2) add(s, left ? -8 : FW + 8, y + i * 13, left ? 0 : Math.PI, L.sp, 5, c); }
  }
  // inp = { tx, ty (target or null), kx, ky (keys -1..1), slow }
  function step(s, inp){
    if (s.over) return;
    s.ev.length = 0;
    const o = inp || {};
    if (o.kx || o.ky) {
      const v = KEYV * (o.slow ? .45 : 1), m = Math.hypot(o.kx || 0, o.ky || 0) || 1;
      s.px += (o.kx || 0) / m * v; s.py += (o.ky || 0) / m * v;
    } else if (o.tx != null) {
      const dx = o.tx - s.px, dy = o.ty - s.py, d = Math.hypot(dx, dy);
      if (d > .01) { const mv = Math.min(MAXV, d * .55 + .4, d); s.px += dx / d * mv; s.py += dy / d * mv; }
    }
    s.px = Math.max(MARGIN, Math.min(FW - MARGIN, s.px)); s.py = Math.max(MARGIN, Math.min(FH - MARGIN, s.py));
    if (s.t < 0) { s.t++; return; }
    s.tick++;
    const t = s.t, sp = s.spec;
    for (let i = 0; i < sp.phases.length; i++) if (t === sp.phases[i] && t > 0) { s.phase = i; s.bullets = []; s.ev.push({ t: 'phase', n: i + 1 }); }
    sp.layers.forEach((L, i) => { if (t >= L.t0 && t < L.t1 && (t - L.t0) % L.e === 0) emit(s, L, s.seq[i]++, t); });
    if (s.inv > 0) s.inv--;
    for (const q of s.shocks) q.t++; s.shocks = s.shocks.filter(q => q.t < 24);
    const hitR = PR, gr = GRAZE;
    let keep = 0;
    for (let i = 0; i < s.bullets.length; i++) {
      const b = s.bullets[i];
      b.x += b.vx; b.y += b.vy;
      if (b.x < -20 || b.x > FW + 20 || b.y < -20 || b.y > FH + 20) continue;
      const dx = b.x - s.px, dy = b.y - s.py, d2 = dx * dx + dy * dy, hr = b.r * .8 + hitR;
      if (!s.inv && d2 < hr * hr) {
        s.lives--; s.hits++; s.inv = s.invLen || INV; s.ev.push({ t: 'hit' }); s.shocks.push({ x: s.px, y: s.py, t: 0 });
        s.bullets[i] = null; s.shockAt = [s.px, s.py];
        if (s.lives <= 0) { s.over = true; s.win = false; }
        continue;
      }
      if (!b.g && d2 < (b.r + gr) * (b.r + gr)) { b.g = true; if (!s.inv) { s.graze++; s.ev.push({ t: 'graze' }); } }
      s.bullets[keep++] = b;
    }
    s.bullets.length = keep;
    // an array with holes can only come from a hit: clear the ring around the player
    if (s.shockAt) { const [hx, hy] = s.shockAt; s.shockAt = null; s.bullets = s.bullets.filter(b => b && Math.hypot(b.x - hx, b.y - hy) > SHOCK); }
    s.t++;
    if (!s.over && s.t >= sp.T) { s.over = true; s.win = true; s.bullets = []; s.ev.push({ t: 'clear' }); }
  }
  const starsOf = s => s.win ? (s.hits === 0 ? 3 : s.hits === 1 ? 2 : 1) : 0;
  const scoreOf = s => s.win ? Math.max(0, 1000 + s.graze * 10 - s.hits * 250) : 0;

  /* ---------- game ---------- */
  const CSS = `.g-dodge-field{touch-action:none}
.g-dodge-field .kit-stage{padding:0}
.g-dodge-field .kit-note{padding-top:4px}`;

  function mount(el, ctx){
    const A = window.Arcade, K = A.kit;
    let map = null, view = null;
    const O = ctx.opts || {};
    if (O.sound === false) ctx = Object.assign({}, ctx, { sfx(){} });
    const invLen = { short: 50, long: 160 }[O.protect] || INV, startLives = [3, 5, 7].includes(+O.lives) ? +O.lives : 3, mkS = n => { const x = create(n); x.lives = startLives; x.invLen = invLen; return x; };
    const openMap = () => {
      if (view) { view.destroy(); view = null; }
      if (!map) map = A.ui.levelSelect(el, { count: COUNT, save: ctx.save, cols: 5, pack: 10, packs: ['Warm up', 'Weave', 'Storm'], title: 'Dodge Field', stars: l => (ctx.save.get('lv.stars', {}) || {})[l] || 0, onPick: play });
      else { map.el.style.display = ''; map.refresh(); }
    };
    function play(n){
      if (view) { view.destroy(); view = null; }
      map.el.style.display = 'none';
      const k = K.frame(el); k.root.classList.add('g-dodge-field');
      let s = mkS(n), raf = 0, last = performance.now(), acc = 0, rep = null, drag = null, target = null, keys = {}, shake = 0, word = null, how = null;
      const bests = () => ctx.save.get('best', {}) || {};
      const hud = () => k.stats([['Stage', n], ['Lives', s.lives], ['Graze', s.graze]]);
      const note = () => k.note(s.spec.name + (s.spec.boss ? '  -  phase ' + (s.phase + 1) + ' of 3' : '') + (s.t < 0 ? '  -  drag anywhere to move' : ''));
      function restart(m){ if (rep) { rep.close(); rep = null; } s = mkS(m || n); n = s.n; word = null; target = null; drag = null; hud(); note(); k.buttons([{ label: 'Stages', onClick: back }, { label: 'Restart', onClick: () => restart() }]); }
      function back(){ view.destroy(); view = null; map.el.style.display = ''; map.refresh(); }
      function finish(){
        const stars = starsOf(s), sc = scoreOf(s), b = bests(), prev = b[n] || 0;
        if (s.win) { map.complete(n, stars); if (sc > prev) { b[n] = sc; ctx.save.set('best', b); } if (ctx.best) { const tot = Object.values(b).reduce((x, y) => x + y, 0); if (tot > (ctx.best.get() || 0)) ctx.best.set(tot); } ctx.sfx('win'); }
        else ctx.sfx('lose');
        const btn = [];
        if (s.win && n < COUNT) btn.push({ label: 'Next stage', primary: true, onClick: () => { map.refresh(); restart(n + 1); } });
        btn.push({ label: s.win ? 'Replay' : 'Try again', primary: !(s.win && n < COUNT), onClick: () => restart() }, { label: 'Stages', onClick: back });
        rep = A.ui.report(el, { title: s.win ? 'Stage ' + n + ' cleared' : 'Out of lives', sub: s.win ? 'Score ' + sc + (sc > prev && prev ? '  -  new best' : '') : 'Survived ' + Math.round(Math.max(0, s.t) / 60) + ' of ' + Math.round(s.spec.T / 60) + ' seconds', stats: [['Stars', stars], ['Hits', s.hits], ['Graze', s.graze], ['Best score', Math.max(sc, prev)]], buttons: btn });
        hud();
      }
      const cv = K.canvas(k.stage, (g, w, h) => {
        const S = w / FW; g.save(); g.scale(S, S);
        const sx = shake && O.shake !== false ? Math.sin(shake * 3) * shake * .5 : 0; g.translate(sx, 0);
        g.fillStyle = PAPER; g.fillRect(-10, 0, FW + 20, FH);
        g.strokeStyle = '#e4dfd2'; g.lineWidth = 1;
        for (let x = 60; x < FW; x += 60) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, FH); g.stroke(); }
        const al = s.over || s.t < 0 ? 0 : acc * 60, sp = s.spec;
        // timer, boss bar with phase marks
        const frac = Math.max(0, Math.min(1, s.t / sp.T));
        g.fillStyle = '#e4dfd2'; g.fillRect(0, 0, FW, 5); g.fillStyle = INK; g.fillRect(0, 0, FW * frac, 5);
        for (const p of sp.phases) if (p) { g.fillStyle = PAPER; g.fillRect(FW * p / sp.T - 1, 0, 2, 5); }
        // boss body
        if (sp.boss) {
          const [bx, by] = swing(sp.boss, Math.max(0, s.t) + al); g.save(); g.translate(bx, by); g.rotate(s.tick * .012);
          g.fillStyle = INK; g.fillRect(-20, -20, 40, 40); g.fillStyle = PAPER; g.fillRect(-11, -11, 22, 22); g.fillStyle = INK; g.fillRect(-5, -5, 10, 10); g.restore();
        }
        for (const q of s.shocks) { g.globalAlpha = 1 - q.t / 24; g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.arc(q.x, q.y, 10 + q.t / 24 * SHOCK, 0, 6.2832); g.stroke(); g.globalAlpha = 1; }
        g.lineWidth = 1.6; g.strokeStyle = INK;
        for (const b of s.bullets) { g.fillStyle = b.c; g.beginPath(); g.arc(b.x + b.vx * al, b.y + b.vy * al, b.r, 0, 6.2832); g.fill(); g.stroke(); }
        // player: ink disc with a small paper centre, blinking while protected
        if (!(s.inv > 0 && Math.floor(s.inv / 5) % 2)) {
          g.fillStyle = INK; g.beginPath(); g.arc(s.px, s.py, 6.5, 0, 6.2832); g.fill();
          g.fillStyle = PAPER; g.beginPath(); g.arc(s.px, s.py, 2.6, 0, 6.2832); g.fill();
          if (O.hitbox === true) { g.strokeStyle = '#c4503e'; g.lineWidth = 1.5; g.beginPath(); g.arc(s.px, s.py, PR + 2, 0, 6.2832); g.stroke(); }
        }
        g.textAlign = 'center'; g.textBaseline = 'middle';
        if (s.t < 0) { g.fillStyle = INK; g.font = '700 26px Georgia, serif'; g.fillText(sp.name, FW / 2, FH / 2 - 70); g.fillStyle = '#6f6b63'; g.font = '14px system-ui, sans-serif'; g.fillText('Stage ' + n + (sp.boss ? '  -  boss' : ''), FW / 2, FH / 2 - 42); }
        if (word) { g.globalAlpha = Math.max(0, 1 - word.t / 70); g.fillStyle = INK; g.font = '700 22px Georgia, serif'; g.fillText(word.text, FW / 2, FH / 2 - word.t * .3); g.globalAlpha = 1; }
        if (s.over && s.win) { g.fillStyle = INK; g.font = '700 30px Georgia, serif'; g.fillText('Cleared', FW / 2, FH / 2 - 40); }
        g.restore();
      }, FW / FH);
      const pt = e => { const p = cv.point(e); return [p.x * FW / cv.w, p.y * FH / cv.h]; };
      cv.el.addEventListener('pointerdown', e => { e.preventDefault(); cv.el.setPointerCapture(e.pointerId); const [x, y] = pt(e); drag = { x, y, bx: s.px, by: s.py }; target = [s.px, s.py]; });
      cv.el.addEventListener('pointermove', e => { if (!drag) return; const [x, y] = pt(e); target = [drag.bx + x - drag.x, drag.by + y - drag.y]; });
      const up = () => { drag = null; target = null; };
      cv.el.addEventListener('pointerup', up); cv.el.addEventListener('pointercancel', up);
      const unkeys = K.keys((key, down) => {
        keys[key] = down;
        if (down && key === 'Enter' && s.over) { if (s.win && n < COUNT) { map.refresh(); restart(n + 1); } else restart(); }
        if (down && key === 'Escape') back();
      });
      const inputs = () => ({ tx: target && target[0], ty: target && target[1], kx: (keys.ArrowRight || keys.d ? 1 : 0) - (keys.ArrowLeft || keys.a ? 1 : 0), ky: (keys.ArrowDown || keys.s ? 1 : 0) - (keys.ArrowUp || keys.w ? 1 : 0), slow: !!keys.Shift });
      let grazeT = 0;
      function frame(now){
        raf = requestAnimationFrame(frame);
        acc += Math.min(.1, (now - last) / 1000); last = now;
        while (acc >= 1 / 60) {
          acc -= 1 / 60;
          const was = s.over, ph = s.phase;
          step(s, inputs());
          for (const e of s.ev) {
            if (e.t === 'hit') { ctx.sfx('bad'); shake = 12; hud(); }
            else if (e.t === 'graze') { if (grazeT <= 0) { ctx.sfx('tick'); grazeT = 4; } hud(); }
            else if (e.t === 'phase') { word = { text: 'Phase ' + e.n, t: 0 }; ctx.sfx('whoosh'); note(); }
          }
          if (s.t === 0) { note(); }
          if (grazeT > 0) grazeT--;
          if (word) { word.t++; if (word.t > 70) word = null; }
          if (shake > 0) shake--;
          if (s.over && !was) finish();
          if (s.tick % 30 === 1) hud();
        }
        cv.redraw();
      }
      hud(); note(); k.buttons([{ label: 'Stages', onClick: back }, { label: 'Restart', onClick: () => restart() }]);
      how = A.ui.howTo(el, { title: 'Dodge Field', key: 'dodge-field', steps: ['Drag anywhere to move the dot. It follows your finger without covering it. On a keyboard use arrows or WASD, and hold Shift to move slowly.', 'Only the small centre of the dot can be hit. Bullets fly in straight lines, so read the pattern and stay calm.', 'Survive until the bar at the top fills. Close passes count as graze. Three lives, and a hit clears the bullets around you.'] });
      raf = requestAnimationFrame(frame);
      view = { destroy(){ cancelAnimationFrame(raf); unkeys(); if (rep) rep.close(); if (how) how.close(); cv.destroy(); k.destroy(); } };
    }
    openMap();
    return { destroy(){ if (view) view.destroy(); if (map) map.destroy(); } };
  }

  function cover(){
    let r = '<rect width="512" height="512" fill="#faf8f3"/>';
    const dots = (cx, cy, n, rad, col, a0) => { for (let i = 0; i < n; i++) { const a = a0 + i * 6.2832 / n; r += `<circle cx="${(cx + Math.cos(a) * rad).toFixed(0)}" cy="${(cy + Math.sin(a) * rad).toFixed(0)}" r="13" fill="${col}" stroke="#1a1a1a" stroke-width="5"/>`; } };
    dots(256, 150, 14, 110, '#c4503e', .1); dots(256, 150, 10, 190, '#3b6ea8', .3); dots(256, 150, 7, 60, '#d67d2c', .5);
    r += '<rect x="226" y="120" width="60" height="60" fill="#1a1a1a"/><rect x="241" y="135" width="30" height="30" fill="#faf8f3"/><rect x="250" y="144" width="12" height="12" fill="#1a1a1a"/>';
    r += '<circle cx="256" cy="420" r="26" fill="#1a1a1a"/><circle cx="256" cy="420" r="9" fill="#faf8f3"/>';
    return '<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">' + r + '</svg>';
  }

  if (typeof window !== 'undefined' && window.Arcade) { if (window.Arcade.css) window.Arcade.css(CSS); if (window.Arcade.kit) window.Arcade.kit.paper.add('dodge-field'); }
  Arcade.register({
    id: 'dodge-field', title: 'Dodge Field', tagline: 'Thread the pattern. 30 stages.', cat: 'arcade',
    how: 'Drag to move the dot and slip through the bullet patterns. Only the tiny centre is a hitbox. Survive each stage to clear it, with a boss every fifth stage. Fewer hits earn more stars.',
    colors: ['#c4503e', '#1a1a1a'], kind: 'solo', modes: [],
    options: [
      { id: 'lives', label: 'Lives', hint: 'Hits you can take in a stage. Stars still count hits', type: 'select', choices: [{ v: 3, label: '3' }, { v: 5, label: '5' }, { v: 7, label: '7' }], default: 3 },
      { id: 'protect', label: 'Safe time after a hit', hint: 'How long you cannot be hit again. Long is more forgiving.', type: 'select', choices: [{ v: 'short', label: 'Short' }, { v: 'normal', label: 'Normal' }, { v: 'long', label: 'Long' }], default: 'normal' },
      { id: 'hitbox', label: 'Show the hitbox', hint: 'Draws a red ring around the spot that can be hit.', type: 'toggle', default: false },
      { id: 'sound', label: 'Sound effects', hint: 'Turn the sounds off or on.', type: 'toggle', default: true },
      { id: 'shake', label: 'Screen shake', hint: 'Small shake when you are hit', type: 'toggle', default: true }
    ],
    cover, mount,
    sim: { FW, FH, READY, PR, MAXV, COUNT, INV, LIVES, specOf, create, step, starsOf, scoreOf, isBoss, bossAt }
  });
})();
