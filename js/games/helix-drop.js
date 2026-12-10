/* Spiral Drop: a ball bounces down a tower. Turn the tower so the ball lands in a gap and never on a dark segment.
   50 levels plus an endless tower. The simulation is pure and fixed at 60 Hz (G.sim); the tests play every level. */
(function(){
  'use strict';
  const VW = 360, VH = 640, DT = 1 / 60;
  const N = 12, SEC = Math.PI * 2 / N;        // sectors per ring
  const SP = 92, TH = 14, RAD = 112, CX = 180; // ring spacing, thickness, tower radius, centre x
  const BR = 11, GRAV = 2300, BOUNCE = 520, VMAX = 620;   // bounce apex = 58 units, always the same
  const EPS = .07;                             // the ball covers this much angle on each side of its centre
  const KEYROT = 3.1;                          // rad/s while a key is held
  const LEVELS = 50, RY0 = 150;
  const PALETTE = ['#4d8a5c', '#3b6ea8', '#d67d2c', '#76589e', '#2f8c88', '#c4503e', '#e3b23c'];
  const TAU = Math.PI * 2;

  function rng(seed){ let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  /* ---------- tower generation ---------- */
  // difficulty d runs 1..60 (levels use their number; the endless tower climbs toward 60)
  function params(d){
    return { gw: d < 6 ? 4 : d < 16 ? 3 : 2, one: d >= 52, dark: d < 4 ? 0 : Math.min(5, 1 + Math.floor((d - 4) / 9)), shift: Math.min(6, 2 + Math.floor(d / 10)) };
  }
  const levelRings = n => Math.min(32, 8 + Math.round(n * .48));
  // cells: 0 solid, 1 gap, 2 dark
  function genRing(r, prev, p, prevGw){
    let sh = 1 + Math.floor(r() * p.shift); if (r() < .5) sh = -sh;
    const start = ((prev + sh) % N + N) % N, gw = p.one && r() < .3 ? 1 : p.gw, cells = new Array(N).fill(0);
    for (let k = 0; k < gw; k++) cells[(start + k) % N] = 1;
    let tries = 0;
    for (let placed = 0; placed < p.dark && tries < 60; tries++) {
      const i = Math.floor(r() * N);
      if (cells[i]) continue;
      const dq = (i - prev + N) % N; if (dq <= (prevGw || 2) || dq === N - 1) continue;   // no dark right below the last gap: a falling ball cannot steer away in time
      cells[i] = 2;
      let run = 0, j = i; while (cells[(j + N - 1) % N] === 2 && run < N) { j = (j + N - 1) % N; run++; }
      j = i; while (cells[(j + 1) % N] === 2 && run < N) { j = (j + 1) % N; run++; }
      if (run >= 2) { cells[i] = 0; continue; }            // never a wall of three
      placed++;
    }
    return { cells, start };
  }
  function build(mode, n, seed){
    const endless = mode === 'endless';
    const s = { mode, n: n || 0, seed: seed >>> 0, rings: [], count: endless ? Infinity : levelRings(n), r: rng(endless ? seed : n * 7919 + 13), prev: 5,
      y: 40, vy: 0, rot: 0, next: 0, passed: 0, streak: 0, heavy: false, rb: false, bounces: 0, clean: 0, smashes: 0, over: false, won: false, t: 0, why: '', squash: 0, color: PALETTE[(n || seed) % PALETTE.length] };
    // the first ring is solid under the ball so a level never begins with a surprise
    s.rings.push({ cells: new Array(N).fill(0).map((_, i) => i === 8 || i === 9 ? 1 : 0), start: 8 }); s.prev = 8;
    s.rings[0].cells[0] = 0;
    return s;
  }
  const create = (n) => build('level', n, 0);
  const createEndless = seed => build('endless', 0, seed || 1);
  const diffAt = (s, i) => s.mode === 'endless' ? Math.min(60, 2 + i * .8) : s.n;
  function ring(s, i){
    if (i >= s.count) return { pad: true, cells: new Array(N).fill(3) };
    while (s.rings.length <= i) { const k = s.rings.length, g = genRing(s.r, s.prev, params(Math.round(diffAt(s, k)))); s.rings.push(g); s.prev = g.start; }
    return s.rings[i];
  }
  const ringY = i => RY0 + i * SP;
  const wrap = a => { a %= TAU; return a < 0 ? a + TAU : a; };
  const cellAt = (cells, phi) => cells[Math.floor(wrap(phi) / SEC) % N];
  // what the ball would land on right now: 'gap', 'solid', 'dark' or 'pad'
  function under(s, i){
    const c = ring(s, i).cells, phi = -s.rot, a = cellAt(c, phi - EPS), b = cellAt(c, phi + EPS), m = cellAt(c, phi);
    if (a === 3) return 'pad';
    if (a === 2 || b === 2 || m === 2) return 'dark';
    if (a === 1 && b === 1 && m === 1) return 'gap';
    return 'solid';
  }
  const turn = (s, rad) => { if (!s.over) s.rot = wrap(s.rot + rad); };

  // one step; dir is -1, 0 or 1 for a held key. Returns the events of this frame.
  function step(s, dir){
    const ev = [];
    if (s.over) return ev;
    s.t++;
    if (dir) s.rot = wrap(s.rot + dir * KEYROT * DT);
    if (s.squash > 0) s.squash--;
    const y0 = s.y;
    s.vy = Math.min(VMAX, s.vy + GRAV * DT); s.y += s.vy * DT;
    const top = ringY(s.next), b0 = y0 + BR, b1 = s.y + BR;
    if (s.vy > 0 && b0 <= top && b1 > top) {
      const k = under(s, s.next);
      if (k === 'pad') { s.won = s.over = true; s.y = top - BR; s.vy = 0; ev.push('win'); }
      else if (k === 'dark' && !s.heavy) { s.over = true; s.why = 'Landed on a dark segment'; s.y = top - BR; s.vy = 0; ev.push('die'); }
      else if (k === 'gap' || s.heavy) {
        const smash = k !== 'gap';
        s.next++; s.passed++; s.streak = smash ? 0 : s.streak + 1; if (smash) { s.heavy = false; s.smashes++; if (!s.rb) s.clean++; ev.push('smash'); } else { if (!s.rb) s.clean++; ev.push('pass'); }
        s.rb = false;
        if (!smash && s.streak >= 3) { s.heavy = true; ev.push('heavy'); }
      } else { s.y = top - BR; s.vy = -BOUNCE; s.bounces++; s.rb = true; s.streak = 0; s.squash = 5; ev.push('bounce'); }
    }
    return ev;
  }
  const stars = s => { const q = s.clean / Math.max(1, s.passed); return q >= .75 ? 3 : q >= .45 ? 2 : 1; };

  /* ---------- pilots for the tests ---------- */
  // keys pilot: looks ahead to the landing frame and picks left, none or right so the ball lands on a gap, else on solid
  function landIn(s){   // frames until the ball reaches the top of ring `next`
    let y = s.y, v = s.vy, f = 0; const top = ringY(s.next);
    while (f < 200) { f++; v = Math.min(VMAX, v + GRAV * DT); const y1 = y + v * DT; if (v > 0 && y + BR <= top && y1 + BR > top) return f; y = y1; }
    return 200;
  }
  function keyPilot(s){
    const f = landIn(s), c = ring(s, s.next).cells;
    let best = 0, bs = -1e9;
    for (let m = 0; m <= f; m++) for (const d of m ? [-1, 1] : [0]) {     // turn for m frames, then hold still
      const q = { rot: wrap(s.rot + d * KEYROT * DT * m), next: s.next, rings: s.rings, mode: s.mode, n: s.n, count: s.count, r: s.r, prev: s.prev };
      const k = under(q, s.next);
      let sc = k === 'gap' || k === 'pad' ? 100 : k === 'solid' ? 20 : -1000;
      let dist = 6;
      for (let i = 0; i < N; i++) if (c[i] === 1) { let e = Math.abs(wrap(-q.rot) - (i + .5) * SEC); e = Math.min(e, TAU - e); dist = Math.min(dist, e); }
      sc -= dist * 8 + m * .01;
      if (s.heavy && k !== 'pad') sc = 90 - dist;
      if (sc > bs) { bs = sc; best = d; }
    }
    return best;
  }
  // a quick finger: turns the tower the moment the ball is in the air
  function fingerPilot(s){
    const c = ring(s, s.next).cells;
    let tgt = -1; for (let i = 0; i < N; i++) if (c[i] === 1 && c[(i + 1) % N] === 1) { tgt = i + 1; break; }
    if (tgt < 0) { const i = c.findIndex(v => v === 1); tgt = i + .5; }
    if (c[0] === 3) return;
    s.rot = wrap(-(tgt * SEC) + 0);
  }

  /* ---------- drawing ---------- */
  const INK = '#1a1a1a', PAPER = '#faf8f3';
  const tone = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = v => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k); return 'rgb(' + f(n >> 16) + ',' + f(n >> 8 & 255) + ',' + f(n & 255) + ')'; };
  function drawRing(g, s, i, y, rot, broken){
    const r = ring(s, i), top = y;
    for (let j = 0; j < N; j++) {
      const t = r.cells[j];
      if (t === 1 || broken) continue;
      let a0 = wrap(j * SEC + rot + Math.PI) - Math.PI, a1 = a0 + SEC;
      const lo = Math.max(a0, -Math.PI / 2), hi = Math.min(a1, Math.PI / 2);
      if (hi <= lo + .001) { // the sector may wrap around the back edge
        continue;
      }
      const x0 = CX + RAD * Math.sin(lo), x1 = CX + RAD * Math.sin(hi), mid = (lo + hi) / 2, edge = Math.abs(mid) > 1.0;
      g.fillStyle = t === 2 ? INK : t === 3 ? '#8b867b' : edge ? tone(s.color, -.18) : s.color;
      g.fillRect(x0, top, x1 - x0, TH); g.strokeStyle = INK; g.lineWidth = 1.6; g.strokeRect(x0, top, x1 - x0, TH);
      if (t === 0) { g.fillStyle = 'rgba(255,255,255,.34)'; g.fillRect(x0 + 1, top + 1, x1 - x0 - 2, 3); }
      if (t === 2) { g.strokeStyle = '#faf8f3'; g.lineWidth = 1.4; g.beginPath(); for (let q = x0 + 4; q < x1 - 2; q += 9) { g.moveTo(q, top + TH - 2); g.lineTo(Math.min(x1 - 1, q + 7), top + 2); } g.stroke(); }
    }
  }
  function draw(g, s, v){
    const guide = v.guide !== false;
    g.fillStyle = PAPER; g.fillRect(0, 0, VW, VH);
    // the pole
    g.fillStyle = '#ece7da'; g.fillRect(CX - 38, 0, 76, VH); g.strokeStyle = '#d9d4c8'; g.lineWidth = 1.5; g.strokeRect(CX - 38, -4, 76, VH + 8);
    const camY = v.cam;
    const first = Math.max(0, Math.floor((camY - 40 - RY0) / SP)), last = Math.min(s.count === Infinity ? 1e9 : s.count, Math.ceil((camY + VH + 40 - RY0) / SP));
    for (let i = first; i <= last; i++) {
      const y = ringY(i) - camY;
      if (i < s.next) continue;
      drawRing(g, s, i, y, s.rot, false);
    }
    for (const q of v.shards) { g.save(); g.translate(q.x, q.y - camY); g.rotate(q.a); g.fillStyle = q.c; g.globalAlpha = Math.max(0, 1 - q.t / .7); g.fillRect(-6, -4, 12, 8); g.strokeStyle = INK; g.lineWidth = 1.2; g.strokeRect(-6, -4, 12, 8); g.restore(); }
    g.globalAlpha = 1;
    // the ball
    const by = s.y - camY, sq = s.squash ? .78 : 1;
    g.save(); g.translate(CX, by + BR * (1 - sq)); g.scale(1 / sq, sq);
    g.fillStyle = s.heavy ? '#c4503e' : '#fff'; g.strokeStyle = INK; g.lineWidth = 2.5;
    g.beginPath(); g.arc(0, 0, BR, 0, 7); g.fill(); g.stroke();
    g.fillStyle = s.heavy ? '#faf8f3' : INK; g.beginPath(); g.arc(-3, -3, 2.2, 0, 7); g.fill();
    g.restore();
    // a little tick under the ball marks the landing line
    if (!s.over && guide) { g.strokeStyle = 'rgba(26,26,26,.28)'; g.lineWidth = 1; g.setLineDash([3, 4]); g.beginPath(); g.moveTo(CX, by + BR + 2); g.lineTo(CX, ringY(s.next) - camY); g.stroke(); g.setLineDash([]); }
    // header: progress along the tower
    g.textAlign = 'center'; g.textBaseline = 'middle';
    if (s.mode === 'level') {
      g.fillStyle = '#e4dfd2'; g.fillRect(40, 22, VW - 80, 6); g.fillStyle = INK; g.fillRect(40, 22, (VW - 80) * s.passed / s.count, 6);
      g.fillStyle = INK; g.font = '700 15px system-ui, sans-serif'; g.fillText(s.passed + ' of ' + s.count, VW / 2, 46);
    } else { g.fillStyle = INK; g.font = '700 54px Georgia, serif'; g.fillText(String(s.passed), VW / 2, 50); }
    if (v.word) { g.globalAlpha = Math.max(0, 1 - v.word.t / .8); g.fillStyle = INK; g.font = '700 18px system-ui, sans-serif'; g.fillText(v.word.text, VW / 2, 92 - v.word.t * 14); g.globalAlpha = 1; }
    if (!s.t || s.t < 90 && !s.passed && !s.bounces) { g.fillStyle = '#6f6b63'; g.font = '14px system-ui, sans-serif'; g.fillText('Drag left and right, or use the arrow keys', VW / 2, VH - 28); }
  }

  const CSS = `.g-helix-drop{touch-action:none}.g-helix-drop .kit-stage{padding:0}
.g-helix-drop-menu{position:absolute;inset:0}.hd-endless{margin:6px 12px 0;min-height:40px}`;

  /* ---------- the game ---------- */
  function mount(el, ctx){
    const A = window.Arcade, kit = A.kit;
    const o = ctx.opts || {};
    const sens = { low: .65, normal: 1, high: 1.4 }[o.sens] || 1;
    if (o.sound === false) ctx = Object.assign({}, ctx, { sfx(){} });
    const k = kit.frame(el); k.root.classList.add('g-helix-drop'); k.root.style.display = 'none';
    let s = create(1), endT = 0, raf = 0, last = performance.now(), acc = 0, rep = null, held = 0, reported = false, sel = 1, menu = null, camT = 0;
    const v = { cam: 0, shards: [], word: null, guide: o.guide !== false };
    if (typeof window !== 'undefined') { window.__pl = window.__pl || {}; window.__pl['helix-drop'] = () => s; }   // read-only hook for the visual checks
    const how = A.ui.howTo(el, { title: 'Spiral Drop', key: 'helix-drop', steps: ['Drag left or right (or use the arrow keys) to turn the tower.', 'The ball bounces. Line a gap up under it and it drops to the next ring.', 'Never land on a dark segment. Fall through three rings in a row and the ball smashes the next one, even a dark one.'] });
    const best = () => ctx.save.get('endless', 0) || 0;
    function hud(){
      if (s.mode === 'level') k.stats([['Level', s.n], ['Stars', '' + (menu ? menu.starsOf(s.n) : 0) + ' of 3'], ['Bounces', s.bounces]]);
      else k.stats([['Rings', s.passed], ['Best', Math.max(best(), s.passed)]]);
    }
    function start(mode, n){
      if (rep) rep.close(); rep = null; reported = false; endT = 0;
      s = mode === 'endless' ? createEndless((Math.random() * 4e9) >>> 0) : create(n);
      v.shards = []; v.word = null; held = 0; camT = 0; v.cam = 0; sel = n || 1;
      if (menu) menu.el.style.display = 'none';
      k.root.style.display = ''; hud();
      cv.redraw();
    }
    function toMenu(){
      if (rep) rep.close(); rep = null;
      k.root.style.display = 'none'; menu.el.style.display = ''; menu.refresh();
    }
    const cv = kit.canvas(k.stage, (g, w, h) => { g.save(); g.scale(w / VW, h / VH); draw(g, s, v); g.restore(); }, VW / VH);
    // drag to turn: one pointer, 1 px of drag turns the tower by a fixed amount
    let drag = null;
    const RPP = .0135 * sens;
    cv.el.addEventListener('pointerdown', e => {
      e.preventDefault(); try { cv.el.setPointerCapture(e.pointerId); } catch (x) {}
      if (s.over && s.t > 30 && !s.won) { start(s.mode, s.n); return; }
      drag = { x: e.clientX };
    });
    cv.el.addEventListener('pointermove', e => {
      if (!drag) return;
      const r = cv.el.getBoundingClientRect(), sc = VW / r.width;
      turn(s, (e.clientX - drag.x) * sc * RPP); drag.x = e.clientX;
    });
    const up = () => { drag = null; };
    cv.el.addEventListener('pointerup', up); cv.el.addEventListener('pointercancel', up);
    const unkeys = kit.keys((key, down) => {
      if (key === 'ArrowLeft' || key === 'a') held = down ? -1 : held === -1 ? 0 : held;
      else if (key === 'ArrowRight' || key === 'd') held = down ? 1 : held === 1 ? 0 : held;
      else if (down && (key === ' ' || key === 'Enter') && s.over && !s.won && s.t > 30) start(s.mode, s.n);
    });
    k.buttons([{ label: 'Levels', onClick: toMenu }, { label: 'Restart', onClick: () => start(s.mode, s.n) }, { label: 'Help', onClick: () => how.show() }]);
    menu = A.ui.levelSelect(el, { count: LEVELS, save: ctx.save, cols: 5, title: 'Spiral Drop', onPick: n => start('level', n) });
    const hd = menu.el.querySelector('.ls-head');
    const eb = document.createElement('button'); eb.type = 'button'; eb.className = 'btn sm hd-endless'; eb.textContent = 'Endless tower, best ' + best();
    eb.onclick = () => { A.sfx('tap'); start('endless'); };
    menu.el.insertBefore(eb, menu.el.querySelector('.ls-tabs'));
    function finish(){
      reported = true;
      if (s.mode === 'level') {
        const st = s.won ? stars(s) : 0;
        if (s.won) { menu.complete(s.n, st); hud(); }
        rep = A.ui.report(el, s.won
          ? { title: 'Level ' + s.n + ' done, ' + st + (st === 1 ? ' star' : ' stars'), sub: s.clean + ' of ' + s.passed + ' rings passed without a bounce', stats: [['Stars', st], ['Bounces', s.bounces], ['Smashes', s.smashes]], buttons: [s.n < LEVELS ? { label: 'Next level', primary: true, onClick: () => start('level', s.n + 1) } : { label: 'Levels', primary: true, onClick: toMenu }, { label: 'Retry', onClick: () => start('level', s.n) }, { label: 'Levels', onClick: toMenu }] }
          : { title: 'Level ' + s.n + ': ' + s.passed + ' of ' + s.count, sub: s.why, stats: [['Bounces', s.bounces]], buttons: [{ label: 'Retry', primary: true, onClick: () => start('level', s.n) }, { label: 'Levels', onClick: toMenu }] });
      } else {
        const isBest = s.passed > best();
        if (isBest) { ctx.save.set('endless', s.passed); if (ctx.best) ctx.best.set(s.passed); eb.textContent = 'Endless tower, best ' + s.passed; }
        rep = A.ui.report(el, { title: isBest && s.passed ? 'New best: ' + s.passed : s.passed + ' rings', sub: s.why, stats: [['Best', Math.max(best(), s.passed)], ['Bounces', s.bounces], ['Smashes', s.smashes]], buttons: [{ label: 'Drop again', primary: true, onClick: () => start('endless') }, { label: 'Levels', onClick: toMenu }] });
        hud();
      }
    }
    function frame(now){
      raf = requestAnimationFrame(frame);
      const dt = Math.min(.1, (now - last) / 1000); last = now;
      if (k.root.style.display === 'none') return;
      acc += dt; let n = 0;
      while (acc >= DT && n++ < 6) {
        acc -= DT;
        const was = s.passed, ev = step(s, held * sens);
        for (const e of ev) {
          if (e === 'bounce') ctx.sfx('tap'); else if (e === 'pass') ctx.sfx('pop'); else if (e === 'heavy') { ctx.sfx('good'); v.word = { text: 'Smash ready', t: 0 }; }
          else if (e === 'smash') { ctx.sfx('place'); v.word = { text: 'Smashed', t: 0 }; for (let q = 0; q < 14; q++) v.shards.push({ x: CX + (q - 7) * 14, y: ringY(s.next - 1), vx: (q - 7) * 14, vy: -160 - (q % 3) * 70, a: q, t: 0, c: q % 2 ? s.color : INK }); }
          else if (e === 'die') ctx.sfx('bad'); else if (e === 'win') ctx.sfx('win');
        }
        if (s.passed !== was) hud();
        if (v.word) { v.word.t += DT; if (v.word.t > .8) v.word = null; }
        for (const q of v.shards) { q.t += DT; q.vy += 900 * DT; q.x += q.vx * DT; q.y += q.vy * DT; q.a += DT * 6; }
        v.shards = v.shards.filter(q => q.t < .7);
        if (s.over && !reported && ++endT === 24) { if (!s.won) ctx.sfx('lose'); finish(); }
      }
      if (acc > DT) acc = 0;
      const target = ringY(Math.max(0, s.next)) - 300; v.cam += (target - v.cam) * Math.min(1, dt * 9);
      cv.redraw();
    }
    raf = requestAnimationFrame(frame);
    return { destroy(){ cancelAnimationFrame(raf); unkeys(); how.close(); if (rep) rep.close(); menu.destroy(); cv.destroy(); k.destroy(); } };
  }

  function cover(){
    let r = '<rect width="512" height="512" fill="#faf8f3"/><rect x="206" y="0" width="100" height="512" fill="#ece7da" stroke="#d9d4c8" stroke-width="4"/>';
    const row = (y, cells, col) => { let x = 96; for (const c of cells) { if (c !== 1) r += `<rect x="${x}" y="${y}" width="${c === 3 ? 160 : 40}" height="34" fill="${c === 2 ? '#1a1a1a' : col}" stroke="#1a1a1a" stroke-width="4"/>`; x += 40; } };
    row(110, [0, 0, 1, 1, 2, 0, 0, 0], '#4d8a5c'); row(250, [0, 2, 0, 0, 1, 1, 0, 0], '#4d8a5c'); row(390, [0, 0, 0, 1, 1, 0, 2, 0], '#4d8a5c');
    r += '<circle cx="256" cy="196" r="26" fill="#fff" stroke="#1a1a1a" stroke-width="6"/><circle cx="248" cy="188" r="5" fill="#1a1a1a"/>';
    return '<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">' + r + '</svg>';
  }

  if (typeof window !== 'undefined' && window.Arcade && window.Arcade.css) window.Arcade.css(CSS);
  Arcade.register({
    id: 'helix-drop', title: 'Spiral Drop', tagline: 'Turn the tower. Drop through the gaps.', cat: 'arcade', look: 'paper',
    how: 'Drag left and right to turn the tower. The ball bounces down: line a gap up under it and never land on a dark segment. Fifty levels, then an endless tower.',
    colors: ['#3b6ea8', '#1d3a5c'], kind: 'solo', modes: [],
    options: [
      { id: 'guide', label: 'Landing guide', hint: 'A dotted line shows where the ball will land', type: 'toggle', default: true },
      { id: 'sens', label: 'Turn speed', hint: 'How far the tower turns when you drag or hold a key', type: 'select', choices: [{ v: 'low', label: 'Slow' }, { v: 'normal', label: 'Normal' }, { v: 'high', label: 'Fast' }], default: 'normal' },
      { id: 'sound', label: 'Sound', hint: 'Bounce and smash sounds', type: 'toggle', default: true }
    ],
    cover, mount,
    sim: { N, SEC, LEVELS, create, createEndless, step, turn, under, ring, ringY, params, levelRings, keyPilot, fingerPilot, stars, wrap, DT, KEYROT, BOUNCE, GRAV, SP, BR }
  });
})();
