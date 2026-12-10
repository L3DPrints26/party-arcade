/* Gravity Flip: a square runs on its own. Tap while it stands on a surface to flip gravity. 40 hand-built levels and an endless run. */
(function(){
  'use strict';
  const H = 7, SZ = .8, G = 58, VT = 22, BUF = 7, COY = 3, EPS = .07, TS = 48, PSY = 470, X0 = 6;
  const INK = '#1a1a1a', PAPER = '#faf8f3';
  function rng(seed){ let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  /* ---------- level pieces, drawn with a few calls: F floor spikes, C ceiling spikes, HF floor hole, HC ceiling hole, K block (cols, rows) ---------- */
  function piece(w, ops){
    const rows = Array.from({ length: H }, () => Array(w).fill('.'));
    for (let c = 0; c < w; c++) { rows[0][c] = '#'; rows[H - 1][c] = '#'; }
    for (const [t, a, b, c, d] of ops) {
      if (t === 'F') [].concat(a).forEach(x => { rows[1][x] = '^'; });
      else if (t === 'C') [].concat(a).forEach(x => { rows[H - 2][x] = 'v'; });
      else if (t === 'HF') for (let x = a; x <= b; x++) rows[0][x] = '.';
      else if (t === 'HC') for (let x = a; x <= b; x++) rows[H - 1][x] = '.';
      else if (t === 'K') for (let x = a; x <= b; x++) for (let r = c; r <= d; r++) rows[r][x] = '#';
    }
    return rows.map(r => r.join(''));
  }
  const P = {
    a: piece(9, [['F', 5]]),
    b: piece(9, [['C', 5]]),
    c: piece(13, [['F', 4], ['C', 10]]),
    d: piece(12, [['HF', 5, 6]]),
    e: piece(12, [['HC', 5, 6]]),
    f: piece(10, [['F', [4, 5]]]),
    g: piece(10, [['C', [4, 5]]]),
    h: piece(10, [['K', 5, 5, 1, 1]]),
    i: piece(17, [['F', 3], ['C', 8], ['F', 13]]),
    j: piece(17, [['K', 5, 6, 1, 3], ['K', 12, 13, 3, 5]]),
    k: piece(15, [['HF', 4, 6], ['C', 11]]),
    l: piece(18, [['K', 5, 11, 1, 1], ['K', 5, 11, 5, 5]]),
    m: piece(18, [['K', 5, 11, 3, 3], ['F', [5, 6, 7, 8, 9, 10, 11]], ['C', [5, 6, 7, 8, 9, 10, 11]]]),
    n: piece(19, [['F', 3], ['C', 7], ['F', 11], ['C', 15]]),
    o: piece(14, [['HF', 4, 7]]),
    p: piece(14, [['HC', 4, 7]]),
    q: piece(24, [['HF', 4, 5], ['HC', 10, 11], ['HF', 16, 17]]),
    r: piece(13, [['K', 5, 5, 1, 4]]),
    s: piece(13, [['K', 5, 5, 2, 5]]),
    t: piece(20, [['K', 4, 4, 1, 1], ['K', 5, 5, 1, 2], ['K', 6, 6, 1, 3], ['K', 7, 7, 1, 4], ['K', 11, 11, 1, 4], ['K', 12, 12, 1, 2], ['C', 17]]),
    u: piece(22, [['C', 3], ['F', 7], ['C', 11], ['F', 15], ['C', 19]]),
    v: piece(22, [['HF', 3, 4], ['HC', 9, 10], ['HF', 15, 16], ['C', 20]]),
    w: piece(18, [['K', 3, 3, 1, 1], ['K', 7, 7, 5, 5], ['K', 11, 11, 1, 1], ['K', 15, 15, 5, 5]]),
    x: piece(20, [['K', 4, 12, 3, 3], ['F', [4, 5, 6, 7, 8, 9, 10, 11, 12]], ['C', [4, 5, 6, 7, 8, 9, 10, 11, 12]], ['F', 17]])
  };
  const ALL = Object.keys(P);
  const SPEEDS = [7.2, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7, 7.8];
  // [name, speed, pieces]
  const LV = [
    ['First step', 7.2, 'abab'], ['Both walls', 7.2, 'abaabab'], ['Switch', 7.3, 'cabcb'], ['Gaps', 7.3, 'dedabe'], ['Pair', 7.4, 'fgfabg'],
    ['Pillar', 7.4, 'hahbhc'], ['Three hops', 7.5, 'icibdi'], ['Long gaps', 7.5, 'opdoep'], ['Slalom', 7.6, 'jjajb'], ['Warm up', 7.6, 'cdfegbi'],
    ['Back and forth', 7.7, 'nabnc'], ['Pits', 7.7, 'qdeq'], ['Towers', 7.8, 'rsrsjr'], ['Pillar field', 7.8, 'wahwb'], ['Corridor', 7.8, 'lalbl'],
    ['Mixed row', 7.9, 'cfgdeil'], ['Steps', 8, 'ttabt'], ['Zig zag', 8, 'nunbn'], ['Pit rhythm', 8, 'vqdv'], ['Spiked hall', 8.1, 'mabm'],
    ['Crossing', 8.2, 'jwrsjw'], ['Fast pairs', 8.3, 'fgfgfgfg'], ['Weave', 8.4, 'nunujn'], ['Gates', 8.4, 'lmlwl'], ['Staircase', 8.5, 'ttjtb'],
    ['Rapid', 8.6, 'cicicnc'], ['Deep pits', 8.6, 'oqpqvo'], ['Hallways', 8.7, 'mlmxl'], ['Tangle', 8.8, 'tnwuj'], ['Pace car', 8.9, 'nunununu'],
    ['Long haul', 9, 'abcdefgh'], ['Sharp', 9, 'ixixix'], ['Pillar maze', 9.1, 'rswrsw'], ['Pit run', 9.2, 'vqvqvq'], ['Tight halls', 9.3, 'mxmxlm'],
    ['Reflexes', 9.4, 'nuvnuv'], ['Everything', 9.5, 'ijklmnopqrstuvwx'], ['Clockwork', 9.7, 'uvuvwxuv'], ['Final stretch', 9.9, 'tqxnvmuj'], ['Last flip', 10.1, 'xvutnmqjlwxuvm']
  ];
  const COUNT = LV.length;
  const NEUTRAL = 4;
  function build(name, speed, seq){
    const cols = [], blank = () => '#.....#'; const add = rows => { for (let c = 0; c < rows[0].length; c++) cols.push(rows.map(r => r[c]).join('')); };
    for (let i = 0; i < X0; i++) cols.push(blank());
    for (const ch of seq) { for (let i = 0; i < NEUTRAL; i++) cols.push(blank()); add(P[ch]); }
    for (let i = 0; i < 6; i++) cols.push(blank());
    return { name, speed, cols, end: cols.length - 3, seq };
  }
  const levelCache = {};
  // each level plays its pieces forward, then backward, so every level lasts about half a minute
const level = n => levelCache[n] || (levelCache[n] = build(LV[n - 1][0], LV[n - 1][1], LV[n - 1][2].length < 12 ? LV[n - 1][2] + [...LV[n - 1][2]].reverse().join('') : LV[n - 1][2]));
  // endless: pieces drawn from a seeded bag that widens as you go
  const BAGS = ['abcdef', 'abcdefghi', 'abcdefghijkno', 'abcdefghijklmnopqrs', ALL.join('')];
  function endless(seed, count){
    const r = rng(seed * 101 + 5), seq = []; let last = '';
    for (let i = 0; i < count; i++) {
      const bag = BAGS[Math.min(BAGS.length - 1, Math.floor(i / 5))];
      let ch = bag[Math.floor(r() * bag.length)]; if (ch === last && r() < .6) ch = bag[Math.floor(r() * bag.length)];
      seq.push(ch); last = ch;
    }
    return build('Endless', 7.2, seq.join(''));
  }
  const endlessSpeed = i => Math.min(10.2, 7.2 + i * .035);

  /* ---------- rules ---------- */
  const cell = (L, c, r) => c < 0 ? '#' : c >= L.cols.length ? (r === 0 || r === H - 1 ? '#' : '.') : L.cols[c][r];
  function create(L, speed){
    return { L, vx: (speed || L.speed) / 60 * 1, dx: (speed || L.speed) / 60, px: 1.5, x0: 1.5, tick: 0, y: 1, v: 0, g: -1, grounded: true, coy: COY, buf: 0, over: false, win: false, why: '', flips: 0, ev: [] };
  }
  function overlapSolid(L, x0, x1, y0, y1){
    for (let c = Math.floor(x0); c <= Math.floor(x1 - 1e-9); c++) for (let r = Math.max(0, Math.floor(y0)); r <= Math.min(H - 1, Math.floor(y1 - 1e-9)); r++) if (cell(L, c, r) === '#') return true;
    return false;
  }
  function flip(s){ s.g = -s.g; s.v = 0; s.grounded = false; s.coy = 0; s.buf = 0; s.flips++; s.ev.push({ t: 'flip' }); }
  function tap(s){ if (s.over) return; if (s.grounded || s.coy > 0) flip(s); else s.buf = BUF; }
  function step(s){
    if (s.over) return;
    s.ev.length = 0; s.tick++;
    const L = s.L;
    // forward: running into the side of a block is a crash
    s.px = s.x0 + s.tick * s.dx;
    if (overlapSolid(L, s.px, s.px + SZ, s.y + EPS, s.y + SZ - EPS)) { s.over = true; s.why = 'block'; s.ev.push({ t: 'crash' }); return; }
    // vertical
    s.v += G * s.g / 60; if (s.v > VT) s.v = VT; if (s.v < -VT) s.v = -VT;
    s.y += s.v / 60;
    let landed = false;
    const xa = s.px + EPS, xb = s.px + SZ - EPS;
    for (let c = Math.floor(xa); c <= Math.floor(xb - 1e-9); c++) for (let r = 0; r < H; r++) {
      if (cell(L, c, r) !== '#') continue;
      if (s.y < r + 1 && s.y + SZ > r) {
        if (s.g < 0) { s.y = r + 1; s.v = 0; landed = true; } else { s.y = r - SZ; s.v = 0; landed = true; }
      }
    }
    if (landed) { if (!s.grounded) s.ev.push({ t: 'land' }); s.grounded = true; s.coy = COY; } else { s.grounded = false; if (s.coy > 0) s.coy--; }
    if (s.buf > 0) { if (s.grounded) flip(s); else s.buf--; }
    // spikes
    const bx0 = s.px + .14, bx1 = s.px + SZ - .14, by0 = s.y + .14, by1 = s.y + SZ - .14;
    for (let c = Math.floor(s.px); c <= Math.floor(s.px + SZ); c++) for (let r = 1; r < H - 1; r++) {
      const ch = cell(L, c, r);
      if (ch === '^') { if (bx1 > c + .22 && bx0 < c + .78 && by0 < r + .55 && by1 > r) { s.over = true; s.why = 'spike'; } }
      else if (ch === 'v') { if (bx1 > c + .22 && bx0 < c + .78 && by1 > r + .45 && by0 < r + 1) { s.over = true; s.why = 'spike'; } }
    }
    if (s.y < -1.2 || s.y > H + .4) { s.over = true; s.why = 'fell'; }
    if (s.over) { s.ev.push({ t: 'crash' }); return; }
    if (s.px >= L.end) { s.over = true; s.win = true; s.ev.push({ t: 'win' }); }
  }
  const progress = s => Math.max(0, Math.min(1, (s.px - s.x0) / (s.L.end - s.x0)));
  const starsFor = attempts => attempts <= 3 ? 3 : attempts <= 10 ? 2 : 1;

  /* ---------- solver: finds a flip sequence (tests use it to prove every level can be finished) ---------- */
  function solve(L, speed, maxTicks){
    const key = s => s.y.toFixed(4) + '|' + s.v.toFixed(3) + '|' + s.g + '|' + (s.grounded ? 1 : 0) + '|' + s.coy;
    const clone = s => ({ L: s.L, vx: s.vx, dx: s.dx, px: s.px, x0: s.x0, tick: s.tick, y: s.y, v: s.v, g: s.g, grounded: s.grounded, coy: s.coy, buf: 0, over: false, win: false, why: '', flips: 0, ev: [] });
    let cur = new Map([[key(create(L, speed)), { s: create(L, speed), flips: [] }]]);
    const need = Math.ceil((L.end - 1.5) / (speed || L.speed) * 60) + 2, lim = maxTicks || need + 10;
    let minGap = 1e9, hist = [];
    for (let t = 0; t < lim && cur.size; t++) {
      const next = new Map();
      for (const [, node] of cur) {
        const opts = [false]; if (node.s.grounded || node.s.coy > 0) opts.push(true);
        for (const f of opts) {
          const q = clone(node.s); if (f) flip(q);
          step(q);
          if (q.over && q.win) return { ok: true, flips: node.flips.concat(f ? [t] : []), ticks: t };
          if (q.over) continue;
          const k = key(q);
          if (!next.has(k)) next.set(k, { s: q, flips: f ? node.flips.concat([t]) : node.flips });
        }
      }
      cur = next; hist.push(cur.size);
    }
    return { ok: false, ticks: lim, alive: cur.size };
  }

  /* ---------- game ---------- */
  const CSS = `.g-gravity-flip{touch-action:none}
.g-gravity-flip .kit-stage{padding:0}`;

  function mount(el, ctx){
    const A = window.Arcade, K = A.kit;
    let map = null, view = null;
    const openMap = () => {
      if (view) { view.destroy(); view = null; }
      if (!map) {
        map = A.ui.levelSelect(el, { count: COUNT, save: ctx.save, cols: 5, pack: 10, packs: ['Warm up', 'Rhythm', 'Hard', 'Expert'], title: 'Gravity Flip', onPick: l => play(l, false) });
        const bar = map.el.querySelector('.ls-head'); const b = document.createElement('button'); b.className = 'btn sm'; b.textContent = 'Endless'; b.style.marginLeft = '8px'; b.onclick = () => { A.sfx('tap'); play(0, true); };
        const play0 = map.el.querySelector('.ls-head .btn'); if (play0 && play0.parentNode) play0.parentNode.insertBefore(b, play0);
      } else { map.el.style.display = ''; map.refresh(); }
    };
    const O = ctx.opts || {};
    if (O.sound === false) ctx = Object.assign({}, ctx, { sfx(){} });
    const pace = ctx.opts && ctx.opts.pace === 'slow' ? .8 : ctx.opts && ctx.opts.pace === 'fast' ? 1.2 : 1;
    function play(n, endlessMode){
      if (view) { view.destroy(); view = null; }
      map.el.style.display = 'none';
      const k = K.frame(el); k.root.classList.add('g-gravity-flip');
      let seed = (Date.now() & 0xfff) + 1, L = endlessMode ? endless(seed, 60) : level(n), s = create(L, endlessMode ? endlessSpeed(0) : null), raf = 0, last = performance.now(), acc = 0, rep = null, attempts = ctx.save.get('att.' + (endlessMode ? 'e' : n), 0) | 0, shake = 0, rot = 0, trail = [], bits = [], deadT = 0, how = null, run = 0;
      const bestPct = () => ctx.save.get('pct.' + (endlessMode ? 'e' : n), 0);
      const hud = () => k.stats(endlessMode ? [['Distance', Math.floor(Math.max(0, s.px - s.x0))], ['Best', ctx.best.get() || 0], ['Attempt', run + 1]] : [['Level', n], ['Progress', Math.floor(progress(s) * 100) + '%'], ['Best', bestPct() + '%']]);
      const seqSpeed = () => endlessMode ? endlessSpeed(Math.floor(Math.max(0, s.px - s.x0) / 14)) : L.speed;
      function restart(){
        if (rep) { rep.close(); rep = null; }
        if (endlessMode) { seed++; L = endless(seed, 60); }
        s = create(L, endlessMode ? endlessSpeed(0) : null); trail = []; bits = []; shake = 0; rot = 0; deadT = 0; run++; acc = 0; hud();
      }
      function back(){ view.destroy(); view = null; map.el.style.display = ''; map.refresh(); }
      function finish(){
        const pct = Math.floor(progress(s) * 100);
        attempts++; ctx.save.set('att.' + (endlessMode ? 'e' : n), attempts);
        if (s.win) {
          ctx.sfx('win');
          const st = starsFor(attempts); map.complete(n, st);
          ctx.save.set('pct.' + n, 100); ctx.save.set('att.' + n, 0);
          const btn = []; if (n < COUNT) btn.push({ label: 'Next level', primary: true, onClick: () => { map.refresh(); play(n + 1, false); } });
          btn.push({ label: 'Replay', primary: n >= COUNT, onClick: restart }, { label: 'Levels', onClick: back });
          rep = A.ui.report(el, { title: 'Level ' + n + ' done', sub: attempts + (attempts === 1 ? ' attempt' : ' attempts'), stats: [['Stars', st], ['Attempts', attempts], ['Flips', s.flips]], buttons: btn });
        } else {
          ctx.sfx('lose'); shake = 12;
          if (endlessMode) { const d = Math.floor(Math.max(0, s.px - s.x0)); if (d > (ctx.best.get() || 0)) ctx.best.set(d); }
          else if (pct > bestPct()) ctx.save.set('pct.' + n, pct);
          rep = A.ui.report(el, { title: endlessMode ? Math.floor(s.px - s.x0) + ' tiles' : pct + '% of the level', sub: s.why === 'spike' ? 'Hit a spike' : s.why === 'fell' ? 'Fell into a gap' : 'Hit a block', stats: endlessMode ? [['Best', ctx.best.get() || 0], ['Flips', s.flips]] : [['Best', Math.max(pct, bestPct()) + '%'], ['Attempts', attempts], ['Flips', s.flips]], buttons: [{ label: 'Try again', primary: true, onClick: restart }, { label: endlessMode ? 'Menu' : 'Levels', onClick: back }] });
        }
        hud();
      }
      const sx = (wy) => 12 + wy * TS, sy = (wx, px) => PSY - (wx - px) * TS;
      const cv = K.canvas(k.stage, (g, w, h) => {
        const Sc = w / 360; g.save(); g.scale(Sc, Sc);
        const al = s.over ? 0 : acc * 60, px = s.px + s.dx * al, py = s.y + s.v / 60 * al * (s.grounded ? 0 : 1);
        const shx = shake && O.shake !== false ? Math.sin(shake * 2.8) * shake * .5 : 0; g.translate(shx, 0);
        g.fillStyle = PAPER; g.fillRect(-10, 0, 380, 640);
        g.strokeStyle = '#e8e3d6'; g.lineWidth = 1;
        for (let r = 1; r < H; r++) { g.beginPath(); g.moveTo(sx(r), 0); g.lineTo(sx(r), 640); g.stroke(); }
        const c0 = Math.floor(px - (640 - PSY) / TS) - 1, c1 = Math.floor(px + PSY / TS) + 1;
        for (let y = Math.floor(c0 / 4) * 4; y <= c1; y += 4) { const yy = sy(y, px); g.beginPath(); g.moveTo(sx(1), yy); g.lineTo(sx(6), yy); g.stroke(); }
        for (let c = c0; c <= c1; c++) {
          const y1 = sy(c + 1, px), y0 = sy(c, px);
          for (let r = 0; r < H; r++) {
            const ch = cell(L, c, r), x0 = sx(r);
            if (ch === '#') { g.fillStyle = INK; g.fillRect(r === 0 ? -10 : x0, y1 - .5, r === 0 ? TS + 22 : r === H - 1 ? TS + 22 : TS, TS + 1); }
            else if (ch === '^' || ch === 'v') {
              g.fillStyle = '#c4503e'; g.strokeStyle = INK; g.lineWidth = 2.4; g.lineJoin = 'round'; g.beginPath();
              if (ch === '^') { g.moveTo(x0, y1 + 3); g.lineTo(x0, y0 - 3); g.lineTo(x0 + TS * .6, (y0 + y1) / 2); } else { g.moveTo(x0 + TS, y1 + 3); g.lineTo(x0 + TS, y0 - 3); g.lineTo(x0 + TS * .4, (y0 + y1) / 2); }
              g.closePath(); g.fill(); g.stroke();
            }
          }
        }
        // finish line
        const fy = sy(L.end, px); if (fy > -20 && fy < 660) { g.fillStyle = INK; for (let i = 0; i < 12; i++) for (let j = 0; j < 2; j++) if ((i + j) % 2 === 0) g.fillRect(sx(0) + i * 26, fy - j * 13 - 13, 26, 13); }
        // trail and runner
        if (O.trail !== false) for (const q of trail) { g.globalAlpha = Math.max(0, .2 * (1 - q.t / 10)); g.fillStyle = INK; g.fillRect(sx(q.y) - 0, sy(q.x, px) - SZ * TS * .5, SZ * TS, SZ * TS); }
        g.globalAlpha = 1;
        if (!(s.over && !s.win)) {
          const cx = sx(py) + SZ * TS / 2, cy = sy(px, px) - SZ * TS / 2 + 0;
          g.save(); g.translate(cx, cy + 0); g.rotate(rot);
          const q = SZ * TS; g.fillStyle = '#e3b23c'; g.fillRect(-q / 2, -q / 2, q, q); g.strokeStyle = INK; g.lineWidth = 3; g.strokeRect(-q / 2, -q / 2, q, q);
          g.fillStyle = INK; g.fillRect(-q / 2 + 6, -q / 2 + 6, q - 12, 5); g.fillRect(-q / 2 + 6, q / 2 - 11, q - 12, 5);
          g.restore();
        }
        for (const b of bits) { g.globalAlpha = Math.max(0, 1 - b.t / 26); g.fillStyle = b.c; g.fillRect(b.x, b.y, b.s, b.s); } g.globalAlpha = 1;
        // progress bar
        g.fillStyle = '#e4dfd2'; g.fillRect(0, 0, 360, 5); g.fillStyle = '#4d8a5c'; g.fillRect(0, 0, 360 * progress(s), 5);
        g.textAlign = 'center'; g.textBaseline = 'middle';
        if (s.tick < 50 && run === 0 && !s.flips) { g.fillStyle = INK; g.globalAlpha = .9; g.font = '700 22px Georgia, serif'; g.fillStyle = PAPER; g.fillRect(40, 250, 280, 64); g.fillStyle = INK; g.fillText(endlessMode ? 'Endless' : L.name, 180, 272); g.font = '14px system-ui, sans-serif'; g.fillStyle = '#6f6b63'; g.fillText('Tap to flip gravity when you stand on a wall', 180, 298); g.globalAlpha = 1; }
        g.restore();
      }, 360 / 640);
      function press(){ if (s.over) { if (deadT > 18 && !s.win) restart(); return; } tap(s); }
      cv.el.addEventListener('pointerdown', e => { e.preventDefault(); press(); });
      const unkeys = K.keys((key, down) => { if (!down) return; if (key === ' ' || key === 'ArrowUp' || key === 'ArrowDown' || key === 'Enter' || key === 'w') press(); if (key === 'Escape') back(); });
      function frame(now){
        raf = requestAnimationFrame(frame);
        acc += Math.min(.1, (now - last) / 1000) * pace; last = now;
        while (acc >= 1 / 60) {
          acc -= 1 / 60;
          const was = s.over;
          if (endlessMode && !s.over) s.dx = endlessSpeed(Math.floor(Math.max(0, s.px - s.x0) / 14)) / 60;
          step(s);
          for (const e of s.ev) { if (e.t === 'flip') ctx.sfx('flip'); else if (e.t === 'land') ctx.sfx('tick'); else if (e.t === 'crash') { for (let i = 0; i < 16; i++) bits.push({ x: 12 + s.y * TS + 15, y: PSY - 15, vx: (Math.random() - .5) * 8, vy: (Math.random() - .5) * 8, s: 5 + Math.random() * 6, t: 0, c: i % 2 ? '#e3b23c' : INK }); } }
          const target = s.g > 0 ? Math.PI : 0, spin = target - rot; rot += Math.abs(spin) < .02 ? spin : spin * .32;
          trail.push({ x: s.px, y: s.y, t: 0 }); for (const q of trail) q.t++; trail = trail.filter(q => q.t < 14);
          for (const b of bits) { b.x += b.vx; b.y += b.vy; b.vx *= .94; b.vy *= .94; b.t++; } bits = bits.filter(b => b.t < 26);
          if (shake > 0) shake--;
          if (s.over) deadT++;
          if (s.over && !was) finish();
          if (s.tick % 6 === 0) hud();
        }
        cv.redraw();
      }
      hud(); k.note(''); k.buttons([{ label: endlessMode ? 'Menu' : 'Levels', onClick: back }, { label: 'Restart', onClick: restart }]);
      how = A.ui.howTo(el, { title: 'Gravity Flip', key: 'gravity-flip', steps: ['The square runs by itself. Tap anywhere to flip gravity, but only while it stands on a wall or a block.', 'Spikes and the sides of blocks end the run. Gaps in a wall swallow you if you are standing on it.', 'A tap a little early still counts when you land. Reach the checkered line. Fewer attempts earn more stars.'] });
      raf = requestAnimationFrame(frame);
      view = { destroy(){ cancelAnimationFrame(raf); unkeys(); if (rep) rep.close(); if (how) how.close(); cv.destroy(); k.destroy(); } };
    }
    openMap();
    return { destroy(){ if (view) view.destroy(); if (map) map.destroy(); } };
  }

  function cover(){
    let r = '<rect width="512" height="512" fill="#faf8f3"/>';
    r += '<rect x="0" y="0" width="96" height="512" fill="#1a1a1a"/><rect x="416" y="0" width="96" height="512" fill="#1a1a1a"/>';
    const sp = (x, y, dir) => `<path d="M${x} ${y - 36} L${x} ${y + 36} L${x + dir * 62} ${y}Z" fill="#c4503e" stroke="#1a1a1a" stroke-width="7" stroke-linejoin="round"/>`;
    r += sp(96, 110, 1) + sp(96, 330, 1) + sp(416, 210, -1) + sp(416, 430, -1);
    r += '<g transform="rotate(25 256 250)"><rect x="216" y="210" width="80" height="80" fill="#e3b23c" stroke="#1a1a1a" stroke-width="8"/><rect x="230" y="224" width="52" height="10" fill="#1a1a1a"/><rect x="230" y="266" width="52" height="10" fill="#1a1a1a"/></g>';
    r += '<path d="M170 460 Q256 330 342 440" fill="none" stroke="#1a1a1a" stroke-width="6" stroke-dasharray="4 16" stroke-linecap="round"/>';
    return '<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">' + r + '</svg>';
  }

  if (typeof window !== 'undefined' && window.Arcade) { if (window.Arcade.css) window.Arcade.css(CSS); if (window.Arcade.kit) window.Arcade.kit.paper.add('gravity-flip'); }
  Arcade.register({
    id: 'gravity-flip', title: 'Gravity Flip', tagline: 'Tap to flip. 40 levels.', cat: 'arcade',
    how: 'The square runs on its own. Tap to flip gravity while it stands on a wall or a block. Spikes, gaps and the sides of blocks end the run. Clear 40 levels, then try the endless run.',
    colors: ['#e3b23c', '#1a1a1a'], kind: 'solo', modes: [],
    options: [{ id: 'pace', label: 'Speed', hint: 'Slower is easier to time. The levels stay the same.', type: 'select', choices: [{ v: 'slow', label: 'Slow' }, { v: 'normal', label: 'Normal' }, { v: 'fast', label: 'Fast' }], default: 'normal' },
      { id: 'trail', label: 'Show the runner trail', hint: 'A faint trail behind the square helps you see your path.', type: 'toggle', default: true },
      { id: 'shake', label: 'Screen shake', hint: 'A small shake when you crash.', type: 'toggle', default: true },
      { id: 'sound', label: 'Sound effects', hint: 'Turn the sounds off or on.', type: 'toggle', default: true }],
    cover, mount,
    sim: { H, SZ, G, BUF, COY, COUNT, LV, P, ALL, level, build, endless, endlessSpeed, create, step, tap, flip, solve, progress, starsFor, cell }
  });
})();
